import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CreditCard,
  FlaskConical,
  Pill,
  Plus,
  Search,
  Send,
  Stethoscope,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  BLOOD_GROUPS,
  BloodGroup,
  CARE_STAGE_LABELS,
  CareStage,
  DoctorProfile,
  formatDistance,
  GENDER_LABELS,
  Gender,
  MOBILITY_LABELS,
  MobilityLevel,
  patientInputSchema,
  PatientRecord,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { getDepartmentById, HOSPITAL_DEPARTMENTS } from '../data/departments';
import { compressImageToDataUrl, isSafeImageSrc } from '../lib/imageUtils';
import { CareStageText } from './StatusText';

interface PatientsViewProps {
  patients: PatientRecord[];
  doctors: DoctorProfile[];
  isAdmin: boolean;
  defaultNurseName: string;
  onCreatePatient: (data: {
    mrnCode: string;
    displayLabel: string;
    dateOfBirth: string;
    gender: Gender;
    bloodGroup: BloodGroup;
    departmentId: string;
    assignedDoctorName: string;
    allergies: string;
    diagnosis: string;
    photoUrl: string;
    bedCode: string;
    zoneId: ZoneId;
    mobilityLevel: MobilityLevel;
    isolationRequired: boolean;
    careStage: CareStage;
    nextAction: string;
    assignedNurseName: string;
  }) => Promise<void>;
  onUpdateStage: (patient: PatientRecord, nextStage: CareStage, nextAction: string, bonusMeters: number) => Promise<void>;
  onDeletePatient: (patient: PatientRecord) => Promise<void>;
  onTriggerBedsideLab: (patient: PatientRecord) => Promise<void>;
  onTriggerMedDelivery: (patient: PatientRecord) => Promise<void>;
  onTriggerRemoteRound: (patient: PatientRecord) => void;
  onTriggerTransmit: (patient: PatientRecord) => void;
  onTriggerMpesa: (patient: PatientRecord) => void;
}

export function PatientsView({
  patients,
  doctors,
  isAdmin,
  defaultNurseName,
  onCreatePatient,
  onUpdateStage,
  onDeletePatient,
  onTriggerBedsideLab,
  onTriggerMedDelivery,
  onTriggerRemoteRound,
  onTriggerTransmit,
  onTriggerMpesa,
}: PatientsViewProps) {
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [mobilityFilter, setMobilityFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailPatient, setDetailPatient] = useState<PatientRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PatientRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    mrnCode: '',
    displayLabel: '',
    dateOfBirth: '',
    gender: 'unspecified' as Gender,
    bloodGroup: 'unknown' as BloodGroup,
    departmentId: 'internal_medicine',
    assignedDoctorName: doctors[0]?.fullName ?? '',
    allergies: '',
    diagnosis: '',
    photoUrl: '',
    bedCode: '',
    zoneId: 'ward_a' as ZoneId,
    mobilityLevel: 'assisted' as MobilityLevel,
    isolationRequired: false,
    careStage: 'stable' as CareStage,
    nextAction: 'Keep care at bedside',
    assignedNurseName: defaultNurseName,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (zoneFilter !== 'all' && p.zoneId !== zoneFilter) return false;
      if (mobilityFilter !== 'all' && p.mobilityLevel !== mobilityFilter) return false;
      if (q) {
        return (
          p.displayLabel.toLowerCase().includes(q) ||
          p.mrnCode.toLowerCase().includes(q) ||
          p.bedCode.toLowerCase().includes(q) ||
          (p.diagnosis ?? '').toLowerCase().includes(q) ||
          (p.assignedDoctorName ?? '').toLowerCase().includes(q) ||
          getDepartmentById(p.departmentId).name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [patients, search, zoneFilter, mobilityFilter]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = patientInputSchema.safeParse({
      ...form,
      mrnCode: form.mrnCode.trim().toUpperCase(),
      bedCode: form.bedCode.trim().toUpperCase(),
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review the patient details.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreatePatient(parsed.data);
      setModalOpen(false);
      setForm({
        mrnCode: '',
        displayLabel: '',
        dateOfBirth: '',
        gender: 'unspecified',
        bloodGroup: 'unknown',
        departmentId: 'internal_medicine',
        assignedDoctorName: doctors[0]?.fullName ?? '',
        allergies: '',
        diagnosis: '',
        photoUrl: '',
        bedCode: '',
        zoneId: 'ward_a',
        mobilityLevel: 'assisted',
        isolationRequired: false,
        careStage: 'stable',
        nextAction: 'Keep care at bedside',
        assignedNurseName: defaultNurseName,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to register patient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Patients & bedside care
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Register complete patient records with portraits, assign doctors across 36 departments, transmit files electronically, or bill via M-Pesa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Register patient</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, MRN, bed, department, or doctor"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F6A6E]/25 focus:border-[#0F6A6E]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            aria-label="Filter by zone"
            className="px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white text-[#14212B] focus:outline-none focus:border-[#0F6A6E]"
          >
            <option value="all">All zones</option>
            {ZONE_LIST.map((z) => (
              <option key={z} value={z}>
                {ZONE_META[z].shortLabel}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-[#F7F9FA] border border-[#E2E8EC] rounded-lg">
            {(['all', 'bedbound', 'assisted', 'ambulatory'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setMobilityFilter(level)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mobilityFilter === level
                    ? 'bg-white text-[#14212B] shadow-xs'
                    : 'text-[#52606D] hover:text-[#14212B]'
                }`}
              >
                {level === 'all' ? 'All mobility' : MOBILITY_LABELS[level]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Patient Data Table */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8EC] text-xs font-medium text-[#52606D] bg-[#F7F9FA]">
                <th className="py-3 px-5 whitespace-nowrap">Patient</th>
                <th className="py-3 px-4 whitespace-nowrap">Department & Doctor</th>
                <th className="py-3 px-4 whitespace-nowrap">Care stage</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Saved</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EC] text-sm">
              {filtered.map((p) => {
                const locked = p.careStage === 'discharged' && !isAdmin;
                const dept = getDepartmentById(p.departmentId);
                return (
                  <tr key={p.id} className="hover:bg-[#F7F9FA]/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <button
                        type="button"
                        onClick={() => setDetailPatient(p)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-[#EAF3F3] border border-[#E2E8EC] flex items-center justify-center shrink-0">
                          {isSafeImageSrc(p.photoUrl) ? (
                            <img
                              src={p.photoUrl}
                              alt={p.displayLabel}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-4 h-4 text-[#0F6A6E]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#14212B] group-hover:text-[#0F6A6E] transition-colors whitespace-nowrap">
                            {p.displayLabel}
                          </p>
                          <p className="text-xs text-[#52606D] font-mono tabular-nums mt-0.5 whitespace-nowrap">
                            {p.bedCode} · {p.mrnCode}
                            {p.bloodGroup && p.bloodGroup !== 'unknown' ? ` · ${p.bloodGroup}` : ''}
                            {p.isolationRequired ? ' · Isolation' : ''}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#14212B] font-medium whitespace-nowrap">{dept.shortName}</p>
                      <p className="text-xs text-[#52606D] mt-0.5 whitespace-nowrap">
                        {p.assignedDoctorName || 'Unassigned doctor'} · {ZONE_META[p.zoneId].shortLabel}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      <div className="flex flex-col gap-1">
                        <CareStageText stage={p.careStage} />
                        {!locked && (
                          <select
                            value={p.careStage}
                            aria-label={`Update care stage for ${p.displayLabel}`}
                            disabled={actionBusyId === p.id}
                            onChange={async (e) => {
                              const next = e.target.value as CareStage;
                              setActionBusyId(p.id);
                              try {
                                await onUpdateStage(
                                  p,
                                  next,
                                  next === 'discharged'
                                    ? 'Discharged with digital care packet'
                                    : p.nextAction,
                                  next === 'ready_discharge' ? 95 : 0,
                                );
                              } finally {
                                setActionBusyId(null);
                              }
                            }}
                            className="text-xs border border-[#E2E8EC] rounded px-1.5 py-1 bg-white text-[#52606D] focus:outline-none focus:border-[#0F6A6E]"
                          >
                            {Object.entries(CARE_STAGE_LABELS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap text-[#0F6A6E]">
                      {formatDistance(p.savedMeters)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        {!locked && (
                          <>
                            <button
                              type="button"
                              title="Order mobile bedside lab pickup"
                              disabled={actionBusyId === p.id}
                              onClick={async () => {
                                setActionBusyId(p.id);
                                try {
                                  await onTriggerBedsideLab(p);
                                } finally {
                                  setActionBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#14212B] bg-[#F7F9FA] hover:bg-[#EAF3F3] hover:text-[#0F6A6E] border border-[#E2E8EC] rounded-md transition-colors"
                            >
                              <FlaskConical className="w-3.5 h-3.5" />
                              <span>Lab</span>
                            </button>
                            <button
                              type="button"
                              title="Request pharmacy bedside delivery"
                              disabled={actionBusyId === p.id}
                              onClick={async () => {
                                setActionBusyId(p.id);
                                try {
                                  await onTriggerMedDelivery(p);
                                } finally {
                                  setActionBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#14212B] bg-[#F7F9FA] hover:bg-[#EAF3F3] hover:text-[#0F6A6E] border border-[#E2E8EC] rounded-md transition-colors"
                            >
                              <Pill className="w-3.5 h-3.5" />
                              <span>Meds</span>
                            </button>
                            <button
                              type="button"
                              title="Transmit record electronically"
                              onClick={() => onTriggerTransmit(p)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] rounded-md transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Transmit</span>
                            </button>
                            <button
                              type="button"
                              title="Request remote round"
                              onClick={() => onTriggerRemoteRound(p)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#14212B] bg-white border border-[#E2E8EC] hover:bg-[#F7F9FA] rounded-md transition-colors"
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                              <span>Round</span>
                            </button>
                            <button
                              type="button"
                              title="Bill patient via M-Pesa"
                              onClick={() => onTriggerMpesa(p)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#1E754E] bg-[#F2F8F5] hover:bg-[#e1f1e9] border border-[#C6DFD2] rounded-md transition-colors"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>M-Pesa</span>
                            </button>
                          </>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            title="Delete patient (Admin)"
                            onClick={() => setConfirmDelete(p)}
                            className="p-1.5 text-[#52606D] hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[#52606D]">
                    No patients match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patient Detail Drawer */}
      {detailPatient && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex justify-end">
          <div className="bg-white w-full max-w-md h-full border-l border-[#E2E8EC] flex flex-col overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#14212B]">Patient profile</h2>
              <button
                type="button"
                onClick={() => setDetailPatient(null)}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-[#EAF3F3] border border-[#E2E8EC] flex items-center justify-center shrink-0">
                  {isSafeImageSrc(detailPatient.photoUrl) ? (
                    <img
                      src={detailPatient.photoUrl}
                      alt={detailPatient.displayLabel}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-7 h-7 text-[#0F6A6E]" />
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#14212B]">{detailPatient.displayLabel}</h3>
                  <p className="text-xs font-mono tabular-nums text-[#52606D] mt-0.5">
                    {detailPatient.mrnCode} · Bed {detailPatient.bedCode}
                  </p>
                  <div className="text-xs mt-1">
                    <CareStageText stage={detailPatient.careStage} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm border-t border-b border-[#E2E8EC] py-4">
                <div>
                  <p className="text-xs text-[#52606D]">Department</p>
                  <p className="font-medium text-[#14212B]">
                    {getDepartmentById(detailPatient.departmentId).name}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D]">Assigned doctor</p>
                  <p className="font-medium text-[#14212B]">
                    {detailPatient.assignedDoctorName || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D]">Date of birth</p>
                  <p className="font-mono tabular-nums text-[#14212B]">
                    {detailPatient.dateOfBirth || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D]">Blood group / Gender</p>
                  <p className="text-[#14212B]">
                    {detailPatient.bloodGroup || 'Unknown'} ·{' '}
                    {GENDER_LABELS[detailPatient.gender ?? 'unspecified']}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D]">Mobility</p>
                  <p className="text-[#14212B]">{MOBILITY_LABELS[detailPatient.mobilityLevel]}</p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D]">Walking saved</p>
                  <p className="font-mono tabular-nums text-[#0F6A6E]">
                    {formatDistance(detailPatient.savedMeters)}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-[#52606D] mb-0.5">Diagnosis / Presenting issue</p>
                  <p className="text-[#14212B]">{detailPatient.diagnosis || 'None documented'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D] mb-0.5">Allergies</p>
                  <p className="text-[#B91C1C] font-medium">
                    {detailPatient.allergies || 'None reported'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#52606D] mb-0.5">Next bedside action</p>
                  <p className="text-[#14212B]">{detailPatient.nextAction || '—'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onTriggerTransmit(detailPatient);
                    setDetailPatient(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Transmit record</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerMpesa(detailPatient);
                    setDetailPatient(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-[#1E754E] bg-[#F2F8F5] border border-[#C6DFD2] hover:bg-[#e1f1e9] rounded-lg"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Bill via M-Pesa</span>
                </button>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(detailPatient);
                    setDetailPatient(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#B91C1C] border border-[#F3D0D0] bg-[#FEF6F6] hover:bg-[#fdeaea] rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete patient record (Admin)</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-sm p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#14212B]">Delete patient record?</h2>
            <p className="text-sm text-[#52606D]">
              This will permanently remove{' '}
              <strong className="text-[#14212B]">{confirmDelete.displayLabel}</strong> ({confirmDelete.mrnCode}) from the active hospital database.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm text-[#52606D] hover:text-[#14212B]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  await onDeletePatient(target);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Register Full Patient Modal (with Photo Upload) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="text-lg font-semibold text-[#14212B]">Register patient (Full record)</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Portrait Upload */}
              <div className="flex items-center gap-4 pb-4 border-b border-[#E2E8EC]">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-[#EAF3F3] border border-[#E2E8EC] flex items-center justify-center shrink-0">
                  {isSafeImageSrc(form.photoUrl) ? (
                    <img src={form.photoUrl} alt="Patient preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-[#0F6A6E]" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] rounded-md"
                    >
                      {form.photoUrl ? 'Change photo' : 'Upload patient photo'}
                    </button>
                    {form.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, photoUrl: '' })}
                        className="text-xs text-[#52606D] hover:text-[#B91C1C]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[#52606D]">
                    JPEG, PNG, or WebP. Automatically compressed for secure electronic records.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Full name</label>
                  <input
                    required
                    value={form.displayLabel}
                    onChange={(e) => setForm({ ...form, displayLabel: e.target.value })}
                    placeholder="e.g. Daniel Kamau"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">MRN code</label>
                  <input
                    required
                    value={form.mrnCode}
                    onChange={(e) => setForm({ ...form, mrnCode: e.target.value.toUpperCase() })}
                    placeholder="SJ-2301"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Bed code</label>
                  <input
                    required
                    value={form.bedCode}
                    onChange={(e) => setForm({ ...form, bedCode: e.target.value.toUpperCase() })}
                    placeholder="202-A"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Date of birth</label>
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Gender</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(GENDER_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Blood group</label>
                  <select
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value as BloodGroup })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg === 'unknown' ? 'Unknown' : bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Primary department (36 available)
                  </label>
                  <select
                    value={form.departmentId}
                    onChange={(e) => {
                      const dept = getDepartmentById(e.target.value);
                      setForm({ ...form, departmentId: e.target.value, zoneId: dept.defaultZone });
                    }}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {HOSPITAL_DEPARTMENTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.floor})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Assigned doctor
                  </label>
                  <select
                    value={form.assignedDoctorName}
                    onChange={(e) => setForm({ ...form, assignedDoctorName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    <option value="">Unassigned</option>
                    {doctors.map((doc) => (
                      <option key={doc.id} value={doc.fullName}>
                        {doc.fullName} — {doc.specialty}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Ward / Zone</label>
                  <select
                    value={form.zoneId}
                    onChange={(e) => setForm({ ...form, zoneId: e.target.value as ZoneId })}
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {ZONE_LIST.map((z) => (
                      <option key={z} value={z}>
                        {ZONE_META[z].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Mobility level</label>
                  <select
                    value={form.mobilityLevel}
                    onChange={(e) =>
                      setForm({ ...form, mobilityLevel: e.target.value as MobilityLevel })
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
                  >
                    {Object.entries(MOBILITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">
                    Diagnosis / Chief complaint
                  </label>
                  <input
                    value={form.diagnosis}
                    onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                    placeholder="e.g. Post-op monitoring"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Allergies</label>
                  <input
                    value={form.allergies}
                    onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                    placeholder="e.g. Penicillin, Latex, or None known"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Next bedside action
                </label>
                <input
                  value={form.nextAction}
                  onChange={(e) => setForm({ ...form, nextAction: e.target.value })}
                  placeholder="Mobile draw, medication delivery, or remote check"
                  className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#14212B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isolationRequired}
                  onChange={(e) => setForm({ ...form, isolationRequired: e.target.checked })}
                  className="rounded border-[#CBD5DC] text-[#0F6A6E] focus:ring-[#0F6A6E]"
                />
                <span>Isolation protocol required (keep strictly inside room)</span>
              </label>

              {formError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E2E8EC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Registering…' : 'Register patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
