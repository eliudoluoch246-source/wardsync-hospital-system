import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Printer, RefreshCw, Smartphone, X } from 'lucide-react';
import {
  formatKes,
  formatTimestamp,
  MpesaPayment,
  PatientRecord,
} from '../types/hospital';
import { getDepartmentById, HOSPITAL_DEPARTMENTS } from '../data/departments';
import {
  checkLiveMpesaStatus,
  fetchMpesaConfigStatus,
} from '../lib/hospitalService';
import { MpesaStatusText } from './StatusText';

interface MpesaBillingViewProps {
  payments: MpesaPayment[];
  patients: PatientRecord[];
  preselectedPatient?: PatientRecord | null;
  onClearPreselected?: () => void;
  onInitiatePayment: (data: {
    patientMrn: string;
    patientName: string;
    departmentId: string;
    serviceType: string;
    phoneNumber: string;
    amountKes: number;
  }) => Promise<{ id: string; message: string; mode: string }>;
  onConfirmPayment: (
    payment: MpesaPayment,
    status: 'confirmed' | 'cancelled' | 'failed',
    receipt: string,
  ) => Promise<void>;
}

export function MpesaBillingView({
  payments,
  patients,
  preselectedPatient,
  onClearPreselected,
  onInitiatePayment,
  onConfirmPayment,
}: MpesaBillingViewProps) {
  const [config, setConfig] = useState<{ liveConfigured: boolean; environment: string }>({
    liveConfigured: false,
    environment: 'sandbox',
  });
  const [patientMrn, setPatientMrn] = useState(
    preselectedPatient?.mrnCode ?? patients[0]?.mrnCode ?? '',
  );
  const [patientName, setPatientName] = useState(
    preselectedPatient?.displayLabel ?? patients[0]?.displayLabel ?? '',
  );
  const [departmentId, setDepartmentId] = useState(
    preselectedPatient?.departmentId ?? 'general_outpatient',
  );
  const [serviceType, setServiceType] = useState('Bedside consultation & lab panel');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [amountKes, setAmountKes] = useState('1500');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<MpesaPayment | null>(null);

  useEffect(() => {
    void fetchMpesaConfigStatus().then(setConfig);
  }, []);

  const totals = useMemo(() => {
    const confirmed = payments.filter((p) => p.status === 'confirmed');
    const pending = payments.filter((p) => p.status === 'pending');
    return {
      confirmedKes: confirmed.reduce((sum, p) => sum + p.amountKes, 0),
      confirmedCount: confirmed.length,
      pendingKes: pending.reduce((sum, p) => sum + p.amountKes, 0),
      pendingCount: pending.length,
    };
  }, [payments]);

  const deptChartData = useMemo(() => {
    const map = new Map<string, number>();
    payments
      .filter((p) => p.status === 'confirmed')
      .forEach((p) => {
        const name = getDepartmentById(p.departmentId).shortName;
        map.set(name, (map.get(name) ?? 0) + p.amountKes);
      });
    return Array.from(map.entries()).map(([department, amount]) => ({
      department,
      amount,
    }));
  }, [payments]);

  const handleSelectPatient = (mrn: string) => {
    setPatientMrn(mrn);
    const match = patients.find((p) => p.mrnCode === mrn);
    if (match) {
      setPatientName(match.displayLabel);
      setDepartmentId(match.departmentId ?? 'general_outpatient');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const amountNum = Math.round(Number(amountKes));
    if (!Number.isFinite(amountNum) || amountNum < 1 || amountNum > 500000) {
      setError('Enter a valid amount between KES 1 and KES 500,000.');
      return;
    }
    setBusy(true);
    try {
      const res = await onInitiatePayment({
        patientMrn: patientMrn.trim().toUpperCase(),
        patientName: patientName.trim(),
        departmentId,
        serviceType: serviceType.trim(),
        phoneNumber: phoneNumber.trim(),
        amountKes: amountNum,
      });
      setNotice(res.message);
      setPhoneNumber('');
      onClearPreselected?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send M-Pesa STK Push.');
    } finally {
      setBusy(false);
    }
  };

  const handlePollLive = async (p: MpesaPayment) => {
    setBusy(true);
    try {
      const res = await checkLiveMpesaStatus(p.checkoutRequestId);
      if (!res.found) {
        setNotice(`Waiting for Safaricom callback on ${p.checkoutRequestId}…`);
      } else if (res.resultCode === 0 && res.mpesaReceipt) {
        await onConfirmPayment(p, 'confirmed', res.mpesaReceipt);
        setNotice(`Confirmed receipt ${res.mpesaReceipt}.`);
      } else {
        await onConfirmPayment(p, 'failed', '');
        setNotice('Transaction was not completed on the handset.');
      }
    } finally {
      setBusy(false);
    }
  };

  const makeSandboxReceipt = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'SGL';
    for (let i = 0; i < 7; i += 1) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            M-Pesa bedside billing
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Collect hospital payments directly at the patient bedside via Safaricom M-Pesa STK Push so patients do not queue at the cashier window.
          </p>
        </div>
        <span className="text-xs font-medium text-[#52606D] whitespace-nowrap">
          {config.liveConfigured
            ? `Daraja ${config.environment} connected`
            : 'Sandbox preview mode (set Daraja keys in Secrets for live STK)'}
        </span>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E2E8EC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8EC]">
        <div className="p-5">
          <p className="text-xs text-[#52606D] mb-1">Confirmed collections</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#1E754E]">
            {formatKes(totals.confirmedKes)}
          </p>
          <p className="text-xs text-[#52606D] mt-1 tabular-nums">
            {totals.confirmedCount} completed receipt{totals.confirmedCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#52606D] mb-1">Pending STK prompts</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#A16207]">
            {formatKes(totals.pendingKes)}
          </p>
          <p className="text-xs text-[#52606D] mt-1 tabular-nums">
            {totals.pendingCount} awaiting PIN confirmation
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#52606D] mb-1">Cashier queues bypassed</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F6A6E]">
            {totals.confirmedCount}
          </p>
          <p className="text-xs text-[#52606D] mt-1">Paid digitally from ward/bedside</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* STK Push Initiation Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 bg-white border border-[#E2E8EC] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8EC]">
            <Smartphone className="w-4 h-4 text-[#1E754E]" />
            <h2 className="text-base font-semibold text-[#14212B]">Initiate M-Pesa STK Push</h2>
          </div>

          {patients.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#52606D] mb-1">Patient</label>
              <select
                value={patientMrn}
                onChange={(e) => handleSelectPatient(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.mrnCode}>
                    {p.displayLabel} ({p.mrnCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52606D] mb-1">MRN code</label>
              <input
                required
                value={patientMrn}
                onChange={(e) => setPatientMrn(e.target.value.toUpperCase())}
                placeholder="SJ-2041"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52606D] mb-1">Patient name</label>
              <input
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52606D] mb-1">Department</label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white"
            >
              {HOSPITAL_DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#52606D] mb-1">Service description</label>
            <input
              required
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              placeholder="e.g. Lab panel, Medication pack, Consultation"
              className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52606D] mb-1">
                M-Pesa phone (Kenya)
              </label>
              <input
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0712345678"
                className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52606D] mb-1">Amount (KES)</label>
              <input
                required
                type="number"
                min={1}
                max={500000}
                step={1}
                value={amountKes}
                onChange={(e) => setAmountKes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#B91C1C]" role="alert">{error}</p>}
          {notice && <p className="text-xs text-[#0F6A6E]" role="status">{notice}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1E754E] hover:bg-[#175e3e] disabled:opacity-60 rounded-lg transition-colors"
          >
            <Smartphone className="w-4 h-4" />
            <span>{busy ? 'Sending STK prompt…' : 'Send M-Pesa STK Push'}</span>
          </button>
        </form>

        {/* Chart + Revenue Breakdown */}
        <div className="xl:col-span-7 bg-white border border-[#E2E8EC] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#14212B] mb-1">
            M-Pesa collections by department
          </h2>
          <p className="text-xs text-[#52606D] mb-5">Confirmed KES receipts</p>
          <div className="h-[250px] w-full">
            {deptChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8EC" vertical={false} />
                  <XAxis dataKey="department" tick={{ fill: '#52606D', fontSize: 12 }} axisLine={{ stroke: '#E2E8EC' }} tickLine={false} />
                  <YAxis tick={{ fill: '#52606D', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => formatKes(Number(val))}
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8EC', borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar dataKey="amount" name="Collected" fill="#1E754E" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-[#52606D]">
                Confirmed M-Pesa payments will chart here by department.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8EC]">
          <h2 className="text-base font-semibold text-[#14212B]">Payment transactions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8EC] text-xs font-medium text-[#52606D] bg-[#F7F9FA]">
                <th className="py-2.5 px-5 whitespace-nowrap">Patient / Service</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Phone / Ref</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Amount</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EC] text-sm">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-[#F7F9FA]/60">
                  <td className="py-3.5 px-5">
                    <p className="font-medium text-[#14212B]">
                      {p.patientName}{' '}
                      <span className="font-mono text-xs text-[#52606D]">({p.patientMrn})</span>
                    </p>
                    <p className="text-xs text-[#52606D] mt-0.5">
                      {p.serviceType} · {getDepartmentById(p.departmentId).shortName}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#52606D]">
                    <p className="text-[#14212B]">{p.phoneNumber}</p>
                    <p className="mt-0.5">
                      {p.mpesaReceipt || p.checkoutRequestId.slice(0, 18)}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-[#14212B]">
                    {formatKes(p.amountKes)}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <MpesaStatusText status={p.status} />
                    <p className="text-[#52606D] mt-0.5">
                      {p.mode === 'live' ? 'Live Daraja' : 'Sandbox'} · {formatTimestamp(p.updatedAt)}
                    </p>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    {p.status === 'pending' && p.mode === 'sandbox_preview' && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void onConfirmPayment(p, 'confirmed', makeSandboxReceipt())
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#1E754E] hover:bg-[#175e3e] rounded-md"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirm test
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onConfirmPayment(p, 'cancelled', '')}
                          className="px-2 py-1.5 text-xs text-[#52606D] hover:text-[#B91C1C]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    {p.status === 'pending' && p.mode === 'live' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handlePollLive(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] rounded-md"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Check status
                      </button>
                    )}
                    {p.status === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#14212B] bg-[#F7F9FA] border border-[#E2E8EC] hover:bg-[#EAF3F3] rounded-md"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-[#52606D]">
                    No M-Pesa transactions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8EC] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#14212B]">WardSync Official Receipt</h2>
                <p className="text-xs text-[#52606D]">St. Jude General · M-Pesa Payment</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="p-1 text-[#52606D]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#52606D]">Receipt No.</span>
                <span className="font-mono font-semibold text-[#14212B]">
                  {receiptPayment.mpesaReceipt}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606D]">Patient</span>
                <span className="text-[#14212B]">{receiptPayment.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606D]">MRN</span>
                <span className="font-mono text-[#14212B]">{receiptPayment.patientMrn}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606D]">Service</span>
                <span className="text-[#14212B] text-right max-w-[180px]">
                  {receiptPayment.serviceType}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52606D]">Phone</span>
                <span className="font-mono text-[#14212B]">{receiptPayment.phoneNumber}</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E2E8EC] font-semibold">
                <span className="text-[#14212B]">Amount Paid</span>
                <span className="font-mono text-[#1E754E]">
                  {formatKes(receiptPayment.amountKes)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="px-3 py-2 text-xs text-[#52606D]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F6A6E] rounded-lg"
              >
                <Printer className="w-3.5 h-3.5" />
                Print receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
