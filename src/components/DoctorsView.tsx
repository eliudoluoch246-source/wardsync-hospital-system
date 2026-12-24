import { useMemo, useRef, useState } from 'react';
import { Camera, Plus, Search, Stethoscope, Trash2, X } from 'lucide-react';
import {
  DOCTOR_AVAILABILITY_LABELS,
  DoctorAvailability,
  doctorInputSchema,
  DoctorProfile,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { getDepartmentById, HOSPITAL_DEPARTMENTS } from '../data/departments';
import { compressImageToDataUrl, isSafeImageSrc } from '../lib/imageUtils';
import { DoctorAvailabilityText } from './StatusText';

interface DoctorsViewProps {
  doctors: DoctorProfile[];
  isAdmin: boolean;
  onCreateDoctor: (data: {
    fullName: string;
    specialty: string;
    departmentId: string;
    licenseNo: string;
    zoneId: ZoneId;
    extension: string;
    availability: DoctorAvailability;
    photoUrl: string;
  }) => Promise<void>;
  onUpdateAvailability: (doctorId: string, availability: DoctorAvailability) => Promise<void>;
  onDeleteDoctor: (doctorId: string) => Promise<void>;
}

export function DoctorsView({
  doctors,
  isAdmin,
  onCreateDoctor,
  onUpdateAvailability,
  onDeleteDoctor,
}: DoctorsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DoctorAvailability>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    fullName: '',
    specialty: '',
    departmentId: 'internal_medicine',
    licenseNo: '',
    zoneId: 'ward_a' as ZoneId,
    extension: '',
    availability: 'available' as DoctorAvailability,
    photoUrl: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors.filter((d) => {
      if (statusFilter !== 'all' && d.availability !== statusFilter) return false;
      if (q) {
        return (
          d.fullName.toLowerCase().includes(q) ||
          d.specialty.toLowerCase().includes(q) ||
          d.licenseNo.toLowerCase().includes(q) ||
          getDepartmentById(d.departmentId).name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, search, statusFilter]);

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = doctorInputSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review the doctor details.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateDoctor(parsed.data);
      setModalOpen(false);
      setForm({
        fullName: '',
        specialty: '',
        departmentId: 'internal_medicine',
        licenseNo: '',
        zoneId: 'ward_a',
        extension: '',
        availability: 'available',
        photoUrl: '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to add doctor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Doctors & specialists
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Add physicians across all 36 departments and track live bedside/remote round availability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add doctor</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor, specialty, or license"
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F9FA] border border-[#E2E8EC] rounded-lg">
          {(['all', 'available', 'in_round', 'on_call', 'off_duty'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-[#14212B] shadow-xs'
                  : 'text-[#52606D] hover:text-[#14212B]'
              }`}
            >
              {st === 'all' ? 'All doctors' : DOCTOR_AVAILABILITY_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Doctor Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((doc) => {
          const dept = getDepartmentById(doc.departmentId);
          return (
            <div
              key={doc.id}
              className="bg-white border border-[#E2E8EC] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-full overflow-hidden bg-[#EAF3F3] border border-[#E2E8EC] flex items-center justify-center shrink-0">
                  {isSafeImageSrc(doc.photoUrl) ? (
                    <img src={doc.photoUrl} alt={doc.fullName} className="w-full h-full object-cover" />
                  ) : (
                    <Stethoscope className="w-5 h-5 text-[#0F6A6E]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-semibold text-[#14212B] truncate">{doc.fullName}</h2>
                  <p className="text-xs text-[#52606D] mt-0.5 truncate">{doc.specialty}</p>
                  <p className="text-xs font-mono tabular-nums text-[#52606D] mt-1">
                    {doc.licenseNo} · Ext. {doc.extension || '—'}
                  </p>
                </div>
              </div>

              <div className="text-xs text-[#52606D] pt-3 border-t border-[#E2E8EC] space-y-1">
                <p>
                  <span className="text-[#14212B] font-medium">{dept.name}</span> · {dept.floor}
                </p>
                <p>Base wing: {ZONE_META[doc.zoneId].shortLabel}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="text-xs">
                  <DoctorAvailabilityText status={doc.availability} />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={doc.availability}
                    aria-label={`Set availability for ${doc.fullName}`}
                    onChange={(e) =>
                      void onUpdateAvailability(doc.id, e.target.value as DoctorAvailability)
                    }
                    className="text-xs border border-[#E2E8EC] rounded px-2 py-1 bg-white text-[#14212B]"
                  >
                    {Object.entries(DOCTOR_AVAILABILITY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  {isAdmin && (
                    <button
                      type="button"
                      title="Remove doctor (Admin)"
                      onClick={() => void onDeleteDoctor(doc.id)}
                      className="p-1.5 text-[#52606D] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 bg-white border border-[#E2E8EC] rounded-xl p-12 text-center text-sm text-[#52606D]">
            No doctors match the current filter. Click <strong>Add doctor</strong> to register a specialist.
          </div>
        )}
      </div>

      {/* Add Doctor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#14212B]/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8EC] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#14212B]">Add hospital doctor</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#52606D] hover:text-[#14212B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="flex items-center gap-4 pb-3 border-b border-[#E2E8EC]">
                <div className="w-14 h-14 rounded-full overflow-hidden bg-[#EAF3F3] border border-[#E2E8EC] flex items-center justify-center shrink-0">
                  {isSafeImageSrc(form.photoUrl) ? (
                    <img src={form.photoUrl} alt="Doctor preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-5 h-5 text-[#0F6A6E]" />
                  )}
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] rounded-md"
                  >
                    {form.photoUrl ? 'Change photo' : 'Upload portrait (optional)'}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhoto}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Full name</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Dr. Samuel Mwangi"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Specialty</label>
                  <input
                    required
                    value={form.specialty}
                    onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                    placeholder="e.g. Neurosurgery"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52606D] mb-1">
                  Department (36 hospital departments)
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">License no.</label>
                  <input
                    required
                    value={form.licenseNo}
                    onChange={(e) => setForm({ ...form, licenseNo: e.target.value })}
                    placeholder="KMPDC-44210"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Internal ext.</label>
                  <input
                    value={form.extension}
                    onChange={(e) => setForm({ ...form, extension: e.target.value })}
                    placeholder="2212"
                    className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg font-mono focus:outline-none focus:border-[#0F6A6E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#52606D] mb-1">Base zone</label>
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
              </div>

              {formError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#E2E8EC]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-[#52606D] hover:text-[#14212B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Adding…' : 'Add doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
