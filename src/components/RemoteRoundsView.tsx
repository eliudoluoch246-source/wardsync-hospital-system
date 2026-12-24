import { useMemo, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import {
  formatDistance,
  formatTimestamp,
  PatientRecord,
  RemoteRound,
  remoteRoundInputSchema,
  ROUND_MODE_LABELS,
  ROUND_SPECIALTY_LABELS,
  ROUND_STATUS_LABELS,
  RoundMode,
  RoundSpecialty,
  RoundStatus,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { RoundStatusText } from './StatusText';

interface RemoteRoundsViewProps {
  rounds: RemoteRound[];
  isAdmin: boolean;
  preselectedPatient?: PatientRecord | null;
  onClearPreselected?: () => void;
  onCreateRound: (data: {
    patientMrn: string;
    bedCode: string;
    zoneId: ZoneId;
    specialty: RoundSpecialty;
    mode: RoundMode;
    summary: string;
  }) => Promise<void>;
  onUpdateRound: (round: RemoteRound, status: RoundStatus, resolutionNote: string) => Promise<void>;
}

export function RemoteRoundsView({
  rounds,
  isAdmin,
  preselectedPatient,
  onClearPreselected,
  onCreateRound,
  onUpdateRound,
}: RemoteRoundsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | RoundStatus>('all');
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedPatient));
  const [resolvingRound, setResolvingRound] = useState<RemoteRound | null>(null);
  const [resolutionText, setResolutionText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    patientMrn: preselectedPatient?.mrnCode ?? '',
    bedCode: preselectedPatient?.bedCode ?? '',
    zoneId: (preselectedPatient?.zoneId ?? 'ward_a') as ZoneId,
    specialty: 'internal_med' as RoundSpecialty,
    mode: 'async_review' as RoundMode,
    summary: '',
  });

  const filtered = useMemo(() => {
    return rounds.filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter));
  }, [rounds, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = remoteRoundInputSchema.safeParse({
      ...form,
      patientMrn: form.patientMrn.trim().toUpperCase(),
      bedCode: form.bedCode.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review the remote round details.');
      return;
    }
    setBusy(true);
    try {
      await onCreateRound(parsed.data);
      setModalOpen(false);
      onClearPreselected?.();
      setForm({
        patientMrn: '',
        bedCode: '',
        zoneId: 'ward_a',
        specialty: 'internal_med',
        mode: 'async_review',
        summary: '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to request round.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingRound) return;
    setBusy(true);
    try {
      await onUpdateRound(resolvingRound, 'resolved', resolutionText || 'Resolved remotely without patient transfer.');
      setResolvingRound(null);
      setResolutionText('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Remote bedside rounds
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Resolve specialist consults, ECG reviews, pharmacy counseling, and mobile draws without unnecessary ward walks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Request remote round</span>
        </button>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF0F2] rounded-lg w-fit">
        {(['all', 'requested', 'in_review', 'resolved'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              statusFilter === st
                ? 'bg-white text-[#14212B] shadow-xs'
                : 'text-[#52606D] hover:text-[#14212B]'
            }`}
          >
            {st === 'all' ? 'All rounds' : ROUND_STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Cards/Rows list */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl divide-y divide-[#E2E8EC]">
        {filtered.map((r) => {
          const isTerminal = r.status === 'resolved' || r.status === 'cancelled';
          const locked = isTerminal && !isAdmin;

          return (
            <div key={r.id} className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52606D]">
                  <span className="font-mono tabular-nums font-semibold text-[#14212B]">
                    {r.bedCode} · {r.patientMrn}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ZONE_META[r.zoneId].shortLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ROUND_SPECIALTY_LABELS[r.specialty]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#14212B] font-medium">{ROUND_MODE_LABELS[r.mode]}</span>
                  <span aria-hidden="true">·</span>
                  <RoundStatusText status={r.status} />
                </div>

                <p className="text-sm text-[#14212B] leading-relaxed">{r.summary}</p>

                {r.resolutionNote && (
                  <p className="text-xs text-[#1E754E] bg-[#F2F8F5] rounded-lg px-3 py-2 inline-block">
                    Resolution: {r.resolutionNote}
                  </p>
                )}

                <p className="text-xs text-[#52606D]">
                  Requested by {r.requestedByName} · {formatTimestamp(r.updatedAt)} ·{' '}
                  <span className="font-mono tabular-nums text-[#0F6A6E]">
                    {formatDistance(r.savedMeters)} walking avoided
                  </span>
                </p>
              </div>

              {!locked && (
                <div className="flex items-center gap-2 shrink-0">
                  {r.status === 'requested' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUpdateRound(r, 'in_review', '')}
                      className="px-3 py-2 text-xs font-medium text-[#14212B] bg-[#F7F9FA] hover:bg-[#EAF3F3] border border-[#E2E8EC] rounded-lg transition-colors whitespace-nowrap"
                    >
                      Start review
                    </button>
                  )}
                  {!isTerminal && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setResolvingRound(r);
                          setResolutionText('');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Resolve remotely</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateRound(r, 'cancelled', 'Cancelled by ward team')}
                        className="px-2 py-2 text-xs text-[#52606D] hover:text-[#B91C1C]"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="p-12 text-center text-sm text-[#52606D]">
            No remote rounds match this filter.
          </div>
        )}
      </div>

      {/* Request Remote Round Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#14212B]">Request remote round</h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  onClearPreselected?.();
                }}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Patient MRN
                  </label>
                  <input
                    required
                    value={form.patientMrn}
                    onChange={(e) => setForm({ ...form, patientMrn: e.target.value.toUpperCase() })}
                    placeholder="SJ-2119"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Bed code</label>
                  <input
                    required
                    value={form.bedCode}
                    onChange={(e) => setForm({ ...form, bedCode: e.target.value.toUpperCase() })}
                    placeholder="211-A"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Zone</label>
                  <select
                    value={form.zoneId}
                    onChange={(e) => setForm({ ...form, zoneId: e.target.value as ZoneId })}
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {ZONE_LIST.map((z) => (
                      <option key={z} value={z}>
                        {ZONE_META[z].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Specialty
                  </label>
                  <select
                    value={form.specialty}
                    onChange={(e) =>
                      setForm({ ...form, specialty: e.target.value as RoundSpecialty })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(ROUND_SPECIALTY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Mode</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value as RoundMode })}
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(ROUND_MODE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Clinical summary
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={280}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Describe what needs review or bedside verification so the specialist can resolve it remotely."
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E2E8EC]">
                <button
                  type="button"
                  onClick={() => {
                    setModalOpen(false);
                    onClearPreselected?.();
                  }}
                  className="px-4 py-2 text-sm font-medium text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {busy ? 'Requesting…' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve Round Modal */}
      {resolvingRound && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#14212B]">
                Resolve round · {resolvingRound.bedCode}
              </h2>
              <button
                type="button"
                onClick={() => setResolvingRound(null)}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleResolveSubmit} className="p-6 space-y-4">
              <p className="text-xs text-[#52606D]">{resolvingRound.summary}</p>
              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Clinical resolution note
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={280}
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder="Document outcome or follow-up order so the ward team has full clarity."
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResolvingRound(null)}
                  className="px-4 py-2 text-sm text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1E754E] hover:bg-[#175e3e] rounded-lg transition-colors"
                >
                  {busy ? 'Saving…' : 'Mark resolved'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
