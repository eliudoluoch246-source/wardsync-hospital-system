import { useMemo, useState } from 'react';
import { ArrowRight, Check, Inbox, Plus, Send, X } from 'lucide-react';
import {
  DispatchPriority,
  DoctorProfile,
  ElectronicTransmission,
  formatDistance,
  formatTimestamp,
  PatientRecord,
  PRIORITY_LABELS,
  TRANSMISSION_STATUS_LABELS,
  TRANSMISSION_TYPE_LABELS,
  transmissionInputSchema,
  TransmissionRecordType,
  TransmissionStatus,
} from '../types/hospital';
import { getDepartmentById, HOSPITAL_DEPARTMENTS } from '../data/departments';
import { PriorityText, TransmissionStatusText } from './StatusText';

interface TransmissionsViewProps {
  transmissions: ElectronicTransmission[];
  patients: PatientRecord[];
  doctors: DoctorProfile[];
  isAdmin: boolean;
  preselectedPatient?: PatientRecord | null;
  preselectedToDept?: string | null;
  onClearPreselected?: () => void;
  onCreateTransmission: (data: {
    patientMrn: string;
    patientName: string;
    fromDepartment: string;
    toDepartment: string;
    targetDoctorName: string;
    recordType: TransmissionRecordType;
    urgency: DispatchPriority;
    clinicalSummary: string;
    vitalsSnapshot: string;
  }) => Promise<void>;
  onUpdateStatus: (tx: ElectronicTransmission, status: TransmissionStatus) => Promise<void>;
}

export function TransmissionsView({
  transmissions,
  patients,
  doctors,
  isAdmin,
  preselectedPatient,
  preselectedToDept,
  onClearPreselected,
  onCreateTransmission,
  onUpdateStatus,
}: TransmissionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TransmissionStatus>('all');
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedPatient || preselectedToDept));
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    patientMrn: preselectedPatient?.mrnCode ?? patients[0]?.mrnCode ?? '',
    patientName: preselectedPatient?.displayLabel ?? patients[0]?.displayLabel ?? '',
    fromDepartment: preselectedPatient?.departmentId ?? 'internal_medicine',
    toDepartment: preselectedToDept ?? 'cardiology',
    targetDoctorName: '',
    recordType: 'referral' as TransmissionRecordType,
    urgency: 'routine' as DispatchPriority,
    clinicalSummary: '',
    vitalsSnapshot: '',
  });

  const filtered = useMemo(() => {
    return transmissions.filter((t) => (statusFilter === 'all' ? true : t.status === statusFilter));
  }, [transmissions, statusFilter]);

  const handleSelectPatient = (mrn: string) => {
    const match = patients.find((p) => p.mrnCode === mrn);
    if (match) {
      setForm((prev) => ({
        ...prev,
        patientMrn: match.mrnCode,
        patientName: match.displayLabel,
        fromDepartment: match.departmentId ?? prev.fromDepartment,
      }));
    } else {
      setForm((prev) => ({ ...prev, patientMrn: mrn.toUpperCase() }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = transmissionInputSchema.safeParse({
      ...form,
      patientMrn: form.patientMrn.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review the transmission fields.');
      return;
    }
    setBusy(true);
    try {
      await onCreateTransmission(parsed.data);
      setModalOpen(false);
      onClearPreselected?.();
      setForm({
        patientMrn: patients[0]?.mrnCode ?? '',
        patientName: patients[0]?.displayLabel ?? '',
        fromDepartment: 'internal_medicine',
        toDepartment: 'pathology_lab',
        targetDoctorName: '',
        recordType: 'referral',
        urgency: 'routine',
        clinicalSummary: '',
        vitalsSnapshot: '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to transmit patient information.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Electronic patient transmissions
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Route referrals, lab orders, imaging requests, and discharge summaries digitally between all 36 departments instead of carrying paper files down corridors.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Transmit record</span>
        </button>
      </div>

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EBF0F2] rounded-lg w-fit">
        {(['all', 'sent', 'received', 'reviewed'] as const).map((st) => (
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
            {st === 'all' ? 'All transmissions' : TRANSMISSION_STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Transmission List */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl divide-y divide-[#E2E8EC]">
        {filtered.map((tx) => {
          const fromDept = getDepartmentById(tx.fromDepartment);
          const toDept = getDepartmentById(tx.toDepartment);
          const locked = tx.status === 'reviewed' && !isAdmin;

          return (
            <div key={tx.id} className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52606D]">
                  <span className="font-semibold text-[#14212B]">
                    {tx.patientName} <span className="font-mono tabular-nums">({tx.patientMrn})</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{TRANSMISSION_TYPE_LABELS[tx.recordType]}</span>
                  <span aria-hidden="true">·</span>
                  <PriorityText priority={tx.urgency} />
                  <span aria-hidden="true">·</span>
                  <TransmissionStatusText status={tx.status} />
                </div>

                <div className="inline-flex items-center gap-2 text-sm font-medium text-[#14212B]">
                  <span>{fromDept.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#0F6A6E]" />
                  <span className="text-[#0F6A6E]">{toDept.name}</span>
                  {tx.targetDoctorName && (
                    <span className="text-xs font-normal text-[#52606D]">
                      ({tx.targetDoctorName})
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#52606D] leading-relaxed">{tx.clinicalSummary}</p>

                <p className="text-xs text-[#52606D] flex flex-wrap items-center gap-x-2">
                  {tx.vitalsSnapshot && (
                    <>
                      <span className="font-mono tabular-nums text-[#14212B]">{tx.vitalsSnapshot}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>Sent by {tx.sentByName} at {formatTimestamp(tx.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#0F6A6E]">
                    {formatDistance(tx.savedMeters)} walking avoided
                  </span>
                </p>
              </div>

              {!locked && (
                <div className="flex items-center gap-2 shrink-0">
                  {tx.status === 'sent' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onUpdateStatus(tx, 'received')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14212B] bg-[#F7F9FA] hover:bg-[#EAF3F3] border border-[#E2E8EC] rounded-lg"
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>Acknowledge receipt</span>
                    </button>
                  )}
                  {(tx.status === 'sent' || tx.status === 'received') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onUpdateStatus(tx, 'reviewed')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#1E754E] hover:bg-[#175e3e] rounded-lg"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark reviewed</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="p-12 text-center text-sm text-[#52606D]">
            <Send className="w-5 h-5 mx-auto mb-2 text-[#52606D]" />
            No electronic transmissions match this filter yet.
          </div>
        )}
      </div>

      {/* Transmit Record Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#14212B]">Transmit patient information</h2>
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
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {patients.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Select registered patient
                  </label>
                  <select
                    value={form.patientMrn}
                    onChange={(e) => handleSelectPatient(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.mrnCode}>
                        {p.displayLabel} ({p.mrnCode} · Bed {p.bedCode})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Patient MRN</label>
                  <input
                    required
                    value={form.patientMrn}
                    onChange={(e) => setForm({ ...form, patientMrn: e.target.value.toUpperCase() })}
                    placeholder="SJ-2041"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Patient name</label>
                  <input
                    required
                    value={form.patientName}
                    onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                    placeholder="Patient full name"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    From department
                  </label>
                  <select
                    value={form.fromDepartment}
                    onChange={(e) => setForm({ ...form, fromDepartment: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {HOSPITAL_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    To department
                  </label>
                  <select
                    value={form.toDepartment}
                    onChange={(e) => setForm({ ...form, toDepartment: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {HOSPITAL_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Record type
                  </label>
                  <select
                    value={form.recordType}
                    onChange={(e) =>
                      setForm({ ...form, recordType: e.target.value as TransmissionRecordType })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white"
                  >
                    {Object.entries(TRANSMISSION_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Urgency</label>
                  <select
                    value={form.urgency}
                    onChange={(e) =>
                      setForm({ ...form, urgency: e.target.value as DispatchPriority })
                    }
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white"
                  >
                    {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Target doctor
                  </label>
                  <select
                    value={form.targetDoctorName}
                    onChange={(e) => setForm({ ...form, targetDoctorName: e.target.value })}
                    className="w-full px-2.5 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white"
                  >
                    <option value="">Any on duty</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.fullName}>
                        {d.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Vitals snapshot (optional)
                </label>
                <input
                  value={form.vitalsSnapshot}
                  onChange={(e) => setForm({ ...form, vitalsSnapshot: e.target.value })}
                  placeholder="e.g. BP 128/80 · HR 78 · SpO2 98% · Temp 36.8°C"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Clinical information summary
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={400}
                  value={form.clinicalSummary}
                  onChange={(e) => setForm({ ...form, clinicalSummary: e.target.value })}
                  placeholder="Enter clinical findings, test request, prescription note, or handover details..."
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
                  className="px-4 py-2 text-sm text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg"
                >
                  <Send className="w-4 h-4" />
                  <span>{busy ? 'Transmitting…' : 'Send electronically'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
