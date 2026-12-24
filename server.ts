import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Load Firebase web API key from applet config strictly to verify Bearer ID tokens via Identity Toolkit
let firebaseApiKey = '';
try {
  const cfgRaw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(cfgRaw) as { apiKey?: string };
  firebaseApiKey = cfg.apiKey ?? '';
} catch {
  firebaseApiKey = '';
}

interface CallbackRecord {
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  mpesaReceipt: string;
  updatedAt: string;
}

// Bounded in-memory cache of asynchronous Daraja webhook callback statuses
const callbackStore = new Map<string, CallbackRecord>();
const MAX_CALLBACK_ENTRIES = 500;

function recordCallback(entry: CallbackRecord) {
  if (callbackStore.size >= MAX_CALLBACK_ENTRIES) {
    const oldestKey = callbackStore.keys().next().value;
    if (oldestKey) callbackStore.delete(oldestKey);
  }
  callbackStore.set(entry.checkoutRequestId, entry);
}

function getMpesaConfig() {
  const env = process.env.MPESA_ENV === 'production' ? 'production' : 'sandbox';
  const consumerKey = (process.env.MPESA_CONSUMER_KEY || '').trim();
  const consumerSecret = (process.env.MPESA_CONSUMER_SECRET || '').trim();
  const shortcode = (process.env.MPESA_SHORTCODE || '').trim();
  const passkey = (process.env.MPESA_PASSKEY || '').trim();
  const callbackUrl =
    (process.env.MPESA_CALLBACK_URL || '').trim() ||
    (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/mpesa/callback` : '');

  const configured = Boolean(consumerKey && consumerSecret && shortcode && passkey && callbackUrl);
  const baseUrl =
    env === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

  return { env, consumerKey, consumerSecret, shortcode, passkey, callbackUrl, configured, baseUrl };
}

function buildDarajaTimestamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function normalizeKenyanPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

async function verifyFirebaseBearer(req: express.Request): Promise<{ uid: string; email?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096 || !firebaseApiKey) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || user.emailVerified !== true) return null;
    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  // Check whether live Safaricom Daraja credentials are present (never exposes secrets)
  app.get('/api/mpesa/config-status', async (req, res) => {
    const verified = await verifyFirebaseBearer(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const cfg = getMpesaConfig();
    res.json({
      liveConfigured: cfg.configured,
      environment: cfg.env,
      shortcodeSet: Boolean(cfg.shortcode),
    });
  });

  // Initiate M-Pesa STK Push (live Safaricom Daraja when configured, labeled sandbox test flow otherwise)
  app.post('/api/mpesa/stk-push', async (req, res) => {
    const verified = await verifyFirebaseBearer(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const body = req.body as {
      phoneNumber?: unknown;
      amountKes?: unknown;
      patientMrn?: unknown;
      serviceType?: unknown;
    };

    const rawPhone = typeof body.phoneNumber === 'string' ? body.phoneNumber : '';
    const normalizedPhone = normalizeKenyanPhone(rawPhone);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678).' });
      return;
    }

    const amount = Number(body.amountKes);
    if (!Number.isFinite(amount) || amount < 1 || amount > 500000 || !Number.isInteger(amount)) {
      res.status(400).json({ error: 'Amount must be a whole number between KES 1 and KES 500,000.' });
      return;
    }

    const patientMrn = typeof body.patientMrn === 'string' ? body.patientMrn.trim().toUpperCase().slice(0, 32) : '';
    if (!/^[A-Z0-9-]+$/.test(patientMrn)) {
      res.status(400).json({ error: 'Valid patient MRN is required.' });
      return;
    }

    const serviceType =
      typeof body.serviceType === 'string' && body.serviceType.trim()
        ? body.serviceType.trim().slice(0, 80)
        : 'Hospital Care';

    const cfg = getMpesaConfig();

    // Live Safaricom Daraja STK Push
    if (cfg.configured) {
      try {
        const basicAuth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString('base64');
        const tokenResp = await fetch(`${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
          method: 'GET',
          headers: { Authorization: `Basic ${basicAuth}` },
        });
        if (!tokenResp.ok) {
          res.status(502).json({ error: 'Unable to authenticate with Safaricom Daraja API.' });
          return;
        }
        const tokenJson = (await tokenResp.json()) as { access_token?: string };
        if (!tokenJson.access_token) {
          res.status(502).json({ error: 'Safaricom Daraja did not return an access token.' });
          return;
        }

        const timestamp = buildDarajaTimestamp();
        const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString('base64');

        const stkResp = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokenJson.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            BusinessShortCode: cfg.shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: amount,
            PartyA: normalizedPhone,
            PartyB: cfg.shortcode,
            PhoneNumber: normalizedPhone,
            CallBackURL: cfg.callbackUrl,
            AccountReference: patientMrn.slice(0, 12),
            TransactionDesc: serviceType.slice(0, 13),
          }),
        });

        const stkJson = (await stkResp.json()) as {
          CheckoutRequestID?: string;
          ResponseCode?: string;
          CustomerMessage?: string;
          errorMessage?: string;
        };

        if (!stkResp.ok || stkJson.ResponseCode !== '0' || !stkJson.CheckoutRequestID) {
          res.status(502).json({
            error: stkJson.errorMessage || stkJson.CustomerMessage || 'M-Pesa STK Push request rejected.',
          });
          return;
        }

        res.json({
          mode: 'live',
          phoneNumber: normalizedPhone,
          amountKes: amount,
          checkoutRequestId: stkJson.CheckoutRequestID,
          message: stkJson.CustomerMessage || 'STK Push sent to patient phone.',
        });
        return;
      } catch {
        res.status(502).json({ error: 'Network error contacting Safaricom Daraja API.' });
        return;
      }
    }

    // Sandbox Preview Mode when Daraja credentials are not yet configured in environment secrets
    const checkoutRequestId = `ws_CO_${buildDarajaTimestamp()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    res.json({
      mode: 'sandbox_preview',
      phoneNumber: normalizedPhone,
      amountKes: amount,
      checkoutRequestId,
      message: `Sandbox STK Push initiated for ${normalizedPhone}. Confirm payment below to generate receipt.`,
    });
  });

  // Safaricom Daraja asynchronous webhook callback
  app.post('/api/mpesa/callback', (req, res) => {
    try {
      const payload = req.body as {
        Body?: {
          stkCallback?: {
            CheckoutRequestID?: string;
            ResultCode?: number;
            ResultDesc?: string;
            CallbackMetadata?: {
              Item?: Array<{ Name?: string; Value?: string | number }>;
            };
          };
        };
      };

      const stk = payload.Body?.stkCallback;
      if (stk?.CheckoutRequestID) {
        const receiptItem = stk.CallbackMetadata?.Item?.find(
          (item) => item.Name === 'MpesaReceiptNumber',
        );
        recordCallback({
          checkoutRequestId: stk.CheckoutRequestID,
          resultCode: Number(stk.ResultCode ?? -1),
          resultDesc: String(stk.ResultDesc ?? ''),
          mpesaReceipt: receiptItem?.Value ? String(receiptItem.Value) : '',
          updatedAt: new Date().toISOString(),
        });
      }
    } catch {
      // always acknowledge callback to Daraja
    }
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  });

  // Poll callback status for live STK Push transactions
  app.get('/api/mpesa/status/:checkoutRequestId', async (req, res) => {
    const verified = await verifyFirebaseBearer(req);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const id = req.params.checkoutRequestId;
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(id)) {
      res.status(400).json({ error: 'Invalid checkoutRequestId.' });
      return;
    }
    const record = callbackStore.get(id);
    if (!record) {
      res.json({ found: false });
      return;
    }
    res.json({ found: true, ...record });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WardSync server listening on http://localhost:${PORT}`);
  });
}

void startServer();
