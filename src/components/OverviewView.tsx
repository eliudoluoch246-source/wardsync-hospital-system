import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  CreditCard,
  Database,
  Layers,
  Send,
  Stethoscope,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  DISPATCH_CATEGORY_LABELS,
  DispatchTask,
  DoctorProfile,
  ElectronicTransmission,
  formatDistance,
  formatKes,
  formatTimestamp,
  MpesaPayment,
  PatientRecord,
  RemoteRound,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { HOSPITAL_DEPARTMENTS } from '../data/departments';
import { DispatchStatusText, TransmissionStatusText } from './StatusText';

type NavTab =
  | 'map'
  | 'patients'
  | 'doctors'
  | 'departments'
  | 'transmissions'
  | 'dispatch'
  | 'rounds'
  | 'mpesa'
  | 'settings';

interface OverviewViewProps {
  patients: PatientRecord[];
  doctors: DoctorProfile[];
  transmissions: ElectronicTransmission[];
  payments: MpesaPayment[];
  dispatches: DispatchTask[];
  rounds: RemoteRound[];
  unreadNotifications: number;
  onNavigate: (tab: NavTab) => void;
  onOpenNotifications: () => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
  seedAvailable: boolean;
}

const PIE_COLORS = ['#0F6A6E', '#1E754E', '#84B6B7', '#A16207'];

export function OverviewView({
  patients,
  doctors,
  transmissions,
  payments,
  dispatches,
  rounds,
  unreadNotifications,
  onNavigate,
  onOpenNotifications,
  onSeedSampleData,
  seeding,
  seedAvailable,
}: OverviewViewProps) {
  const [bannerError, setBannerError] = useState(false);

  const metrics = useMemo(() => {
    const activePatients = patients.filter((p) => p.careStage !== 'discharged').length;
    const totalSavedMeters =
      dispatches.reduce((sum, d) => sum + (d.savedMeters || 0), 0) +
      rounds.reduce((sum, r) => sum + (r.savedMeters || 0), 0) +
      transmissions.reduce((sum, t) => sum + (t.savedMeters || 0), 0) +
      patients.reduce((sum, p) => sum + (p.savedMeters || 0), 0);

    const batchedTasks = dispatches.filter((d) => Boolean(d.batchId) && d.status !== 'cancelled');
    const uniqueBatches = new Set(batchedTasks.map((d) => d.batchId)).size;
    const consolidatedTripsSaved = Math.max(0, batchedTasks.length - uniqueBatches);

    const mpesaConfirmedKes = payments
      .filter((p) => p.status === 'confirmed')
      .reduce((sum, p) => sum + p.amountKes, 0);

    return {
      activePatients,
      doctorsCount: doctors.length,
      availableDoctors: doctors.filter((d) => d.availability === 'available').length,
      departmentsCount: HOSPITAL_DEPARTMENTS.length,
      transmissionsCount: transmissions.length,
      pendingTransmissions: transmissions.filter((t) => t.status !== 'reviewed').length,
      mpesaConfirmedKes,
      totalSavedMeters,
      tripsAvoided:
        consolidatedTripsSaved +
        transmissions.length +
        rounds.filter((r) => r.status === 'resolved').length +
        dispatches.filter((d) => d.category !== 'patient_escort' && d.status === 'delivered').length,
    };
  }, [patients, doctors, transmissions, payments, dispatches, rounds]);

  const zoneChartData = useMemo(() => {
    const zones: ZoneId[] = ['ward_a', 'ward_b', 'lab', 'pharmacy', 'imaging', 'outpatient'];
    return zones.map((zone) => ({
      zone: ZONE_META[zone].shortLabel,
      dispatches: dispatches.filter(
        (d) => (d.originZone === zone || d.destinationZone === zone) && d.status !== 'cancelled',
      ).length,
      remote: rounds.filter((r) => r.zoneId === zone && r.status !== 'cancelled').length,
    }));
  }, [dispatches, rounds]);

  const digitalMixData = useMemo(() => {
    return [
      { name: 'Transmissions', value: transmissions.length },
      { name: 'M-Pesa Paid', value: payments.filter((p) => p.status === 'confirmed').length },
      { name: 'Remote Rounds', value: rounds.length },
      { name: 'Dispatches', value: dispatches.length },
    ].filter((item) => item.value > 0);
  }, [transmissions, payments, rounds, dispatches]);

  const hasAnyData =
    patients.length > 0 || dispatches.length > 0 || rounds.length > 0 || doctors.length > 0;

  return (
    <div className="space-y-7">
      {/* Command Header + Quick Action Buttons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-[#E2E8EC] rounded-xl overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-[#0F6A6E] mb-2">
              St. Jude General · {metrics.departmentsCount} Connected Departments
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14212B] mb-2">
              Hospital movement command
            </h1>
            <p className="text-sm text-[#52606D] leading-relaxed max-w-xl">
              Transmit patient files electronically across all {metrics.departmentsCount} departments, collect M-Pesa payments at the bedside, coordinate doctors, and batch porter trips.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('patients')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5" />
              Register patient
            </button>
            <button
              type="button"
              onClick={() => onNavigate('doctors')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#14212B] bg-white border border-[#E2E8EC] hover:bg-[#F7F9FA] rounded-lg transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add doctor
            </button>
            <button
              type="button"
              onClick={() => onNavigate('transmissions')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] rounded-lg transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Transmit record
            </button>
            <button
              type="button"
              onClick={() => onNavigate('mpesa')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1E754E] bg-[#F2F8F5] border border-[#C6DFD2] hover:bg-[#e1f1e9] rounded-lg transition-colors whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5" />
              M-Pesa billing
            </button>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#14212B] bg-white border border-[#E2E8EC] hover:bg-[#F7F9FA] rounded-lg transition-colors whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5" />
              36 departments
            </button>
            {seedAvailable && !hasAnyData && (
              <button
                type="button"
                onClick={() => void onSeedSampleData()}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] disabled:opacity-60 rounded-lg whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Loading…' : 'Load sample data'}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[190px] bg-[#E6ECEE]">
          {!bannerError ? (
            <img
              src="/src/assets/images/smart_ward_station_1798141989288.jpg"
              alt="Contemporary hospital nurse coordination station"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#EAF3F3] to-[#DDE5E8] flex items-center justify-center p-6">
              <span className="text-xs text-[#52606D]">Central Nurse Hub</span>
            </div>
          )}
        </div>
      </div>

      {/* 6-KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 bg-white border border-[#E2E8EC] rounded-xl divide-y xl:divide-y-0 sm:divide-x divide-[#E2E8EC]">
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">Walking avoided</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14212B]">
            {formatDistance(metrics.totalSavedMeters)}
          </p>
          <p className="text-[11px] text-[#52606D] mt-1 tabular-nums">{metrics.tripsAvoided} trips saved</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">Active patients</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14212B]">
            {metrics.activePatients}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('patients')}
            className="text-[11px] text-[#0F6A6E] hover:underline mt-1"
          >
            Open roster
          </button>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">Doctors</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14212B]">
            {metrics.doctorsCount}
          </p>
          <p className="text-[11px] text-[#1E754E] mt-1 tabular-nums">
            {metrics.availableDoctors} available
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">Departments</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#0F6A6E]">
            {metrics.departmentsCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('departments')}
            className="text-[11px] text-[#0F6A6E] hover:underline mt-1"
          >
            View all
          </button>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">Transmissions</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#14212B]">
            {metrics.transmissionsCount}
          </p>
          <p className="text-[11px] text-[#A16207] mt-1 tabular-nums">
            {metrics.pendingTransmissions} pending review
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-[#52606D] mb-1">M-Pesa collected</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#1E754E]">
            {formatKes(metrics.mpesaConfirmedKes)}
          </p>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="text-[11px] text-[#52606D] hover:text-[#0F6A6E] mt-1 tabular-nums"
          >
            {unreadNotifications} unread alerts
          </button>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="bg-white border border-[#E2E8EC] rounded-xl p-10 text-center">
          <Layers className="w-6 h-6 text-[#52606D] mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[#14212B] mb-2">Workspace ready</h2>
          <p className="text-sm text-[#52606D] max-w-md mx-auto mb-6">
            Load the sample hospital dataset (doctors, patients, electronic transmissions, M-Pesa receipts, dispatches, and alerts) or add records directly using the buttons above.
          </p>
          {seedAvailable && (
            <button
              type="button"
              onClick={() => void onSeedSampleData()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Loading sample hospital…' : 'Load sample hospital data'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Bar Chart */}
          <div className="xl:col-span-7 bg-white border border-[#E2E8EC] rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="text-base font-semibold text-[#14212B]">Zone traffic & remote care</h2>
                <p className="text-xs text-[#52606D] mt-0.5">
                  Corridor dispatches vs. bedside remote rounds per wing
                </p>
              </div>
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={zoneChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8EC" vertical={false} />
                  <XAxis dataKey="zone" tick={{ fill: '#52606D', fontSize: 12 }} axisLine={{ stroke: '#E2E8EC' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#52606D', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8EC', borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="dispatches" name="Dispatches" fill="#0F6A6E" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="remote" name="Remote rounds" fill="#84B6B7" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Digital Workflow Mix Pie Chart */}
          <div className="xl:col-span-5 bg-white border border-[#E2E8EC] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#14212B]">Electronic workflow mix</h2>
            <p className="text-xs text-[#52606D] mt-0.5 mb-4">
              Share of digital handoffs eliminating corridor walks
            </p>
            <div className="h-[210px] w-full">
              {digitalMixData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={digitalMixData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {digitalMixData.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8EC', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-[#52606D]">
                  No activity yet
                </div>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-[#52606D] mt-2">
              {digitalMixData.map((entry, idx) => (
                <span key={entry.name} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {entry.name} ({entry.value})
                </span>
              ))}
            </div>
          </div>

          {/* Recent Electronic Transmissions */}
          <div className="xl:col-span-6 bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-[#0F6A6E]" />
                <h2 className="text-base font-semibold text-[#14212B]">Recent electronic transmissions</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('transmissions')}
                className="text-xs font-medium text-[#0F6A6E] hover:underline"
              >
                Open hub
              </button>
            </div>
            <div className="divide-y divide-[#E2E8EC]">
              {transmissions.slice(0, 4).map((t) => (
                <div key={t.id} className="px-6 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#14212B] truncate">
                      {t.patientName} ({t.patientMrn})
                    </p>
                    <p className="text-xs text-[#52606D] mt-0.5 truncate">{t.clinicalSummary}</p>
                  </div>
                  <div className="text-xs text-right shrink-0">
                    <TransmissionStatusText status={t.status} />
                    <p className="text-[#52606D] font-mono tabular-nums mt-0.5">
                      {formatDistance(t.savedMeters)}
                    </p>
                  </div>
                </div>
              ))}
              {transmissions.length === 0 && (
                <div className="p-8 text-center text-sm text-[#52606D]">
                  No electronic transmissions yet.
                </div>
              )}
            </div>
          </div>

          {/* Recent Dispatches */}
          <div className="xl:col-span-6 bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-[#0F6A6E]" />
                <h2 className="text-base font-semibold text-[#14212B]">Recent corridor dispatches</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dispatch')}
                className="text-xs font-medium text-[#0F6A6E] hover:underline"
              >
                View queue
              </button>
            </div>
            <div className="divide-y divide-[#E2E8EC]">
              {dispatches.slice(0, 4).map((d) => (
                <div key={d.id} className="px-6 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#14212B] truncate">{d.title}</p>
                    <p className="text-xs text-[#52606D] mt-0.5">
                      {DISPATCH_CATEGORY_LABELS[d.category]} · {formatTimestamp(d.updatedAt)}
                    </p>
                  </div>
                  <div className="text-xs text-right shrink-0">
                    <DispatchStatusText status={d.status} />
                    <p className="text-[#52606D] font-mono tabular-nums mt-0.5">
                      {formatDistance(d.savedMeters)}
                    </p>
                  </div>
                </div>
              ))}
              {dispatches.length === 0 && (
                <div className="p-8 text-center text-sm text-[#52606D]">
                  No corridor dispatches yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
