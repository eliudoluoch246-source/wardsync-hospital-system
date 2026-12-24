import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Route, Stethoscope, PackageCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface AuthGateProps {
  errorMessage?: string | null;
}

export function AuthGate({ errorMessage }: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    setLocalError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete sign-in.';
      if (msg.includes('popup-closed-by-user')) {
        setLocalError('Sign-in window was closed before completing.');
      } else {
        setLocalError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const displayError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-[#F7F9FA] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E8EC]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#0F6A6E] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-[#14212B] font-[var(--font-display)]">
            WardSync
          </span>
        </div>

        <div className="max-w-md my-12">
          <p className="text-xs font-medium text-[#0F6A6E] mb-3 tracking-wide">
            St. Jude General · Level 2 Coordination
          </p>
          <h1 className="text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.12] font-bold tracking-tight text-[#14212B] mb-5">
            Quieter corridors. Care routed to the bedside.
          </h1>
          <p className="text-[15px] text-[#52606D] leading-relaxed mb-8">
            Coordinate remote specialist rounds, mobile bedside draws, and batched porter deliveries from a single real-time hospital workspace so patients stay put and staff walk less.
          </p>

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors"
          >
            <span>{signingIn ? 'Connecting staff account…' : 'Sign in with Google'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          {displayError && (
            <p className="mt-4 text-xs text-[#B91C1C] leading-relaxed" role="alert">
              {displayError}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-[#E2E8EC] space-y-4">
            <div className="flex items-start gap-3">
              <Route className="w-4 h-4 text-[#0F6A6E] mt-0.5 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#14212B]">Consolidated dispatch.</span>{' '}
                <span className="text-[#52606D]">Bundle lab draws and medication runs into single porter trips.</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Stethoscope className="w-4 h-4 text-[#0F6A6E] mt-0.5 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#14212B]">Remote bedside rounds.</span>{' '}
                <span className="text-[#52606D]">Resolve chart checks, imaging, and Rx consults without walking wings.</span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PackageCheck className="w-4 h-4 text-[#0F6A6E] mt-0.5 shrink-0" />
              <div className="text-sm">
                <span className="font-semibold text-[#14212B]">Live corridor visibility.</span>{' '}
                <span className="text-[#52606D]">Track active transfers and estimated walking meters avoided across every zone.</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#52606D]">
          Authenticated hospital staff workspace · Real-time cloud sync
        </p>
      </div>

      <div className="lg:col-span-6 xl:col-span-7 relative min-h-[340px] lg:min-h-screen bg-[#E6ECEE] overflow-hidden">
        {!imageFailed ? (
          <img
            src="/src/assets/images/hospital_atrium_hero_1798141988109.jpg"
            alt="Sunlit modern hospital atrium and wide quiet corridor"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EAF3F3] to-[#DDE5E8] p-12">
            <p className="text-sm text-[#52606D]">St. Jude General · Level 2 Atrium</p>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#14212B]/75 via-[#14212B]/15 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 sm:bottom-12 sm:left-12 sm:right-12 text-white">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/25 pt-5">
            <div>
              <p className="text-xs text-white/75 mb-1">Active zones mapped</p>
              <p className="text-2xl font-semibold font-mono tabular-nums">8 wings</p>
            </div>
            <div>
              <p className="text-xs text-white/75 mb-1">Primary workflow</p>
              <p className="text-2xl font-semibold">Bedside-first</p>
            </div>
            <div>
              <p className="text-xs text-white/75 mb-1">Trip consolidation</p>
              <p className="text-2xl font-semibold">Batch routing</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
