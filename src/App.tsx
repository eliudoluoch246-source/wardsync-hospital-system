import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Building2,
  CreditCard,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  PackageCheck,
  Send,
  Settings,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  adminUpdateStaffRole,
  batchConsolidateDispatches,
  createDispatch,
  createDoctor,
  createPatient,
  createRemoteRound,
  createTransmission,
  deleteDoctor,
  deletePatient,
  ensureStaffProfile,
  initiateMpesaPayment,
  markAllNotificationsRead,
  markNotificationRead,
  seedSampleHospitalData,
  updateDispatchStatus,
  updateDoctorAvailability,
  updateMpesaPaymentStatus,
  updateOwnProfile,
  updatePatientStage,
  updateRemoteRoundStatus,
  updateTransmissionStatus,
} from './lib/hospitalService';
import {
  DispatchTask,
  DoctorProfile,
  ElectronicTransmission,
  HOSPITAL_ID,
  HospitalNotification,
  MpesaPayment,
  PatientRecord,
  RemoteRound,
  ROLE_LABELS,
  StaffPublic,
  UserAccount,
  ZONE_META,
  ZoneId,
} from './types/hospital';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { FloorMapView } from './components/FloorMapView';
import { PatientsView } from './components/PatientsView';
import { DoctorsView } from './components/DoctorsView';
import { DepartmentsView } from './components/DepartmentsView';
import { TransmissionsView } from './components/TransmissionsView';
import { DispatchView } from './components/DispatchView';
import { RemoteRoundsView } from './components/RemoteRoundsView';
import { MpesaBillingView } from './components/MpesaBillingView';
import { SettingsView } from './components/SettingsView';
import { NotificationsDrawer } from './components/NotificationsDrawer';

type TabKey =
  | 'overview'
  | 'map'
  | 'patients'
  | 'doctors'
  | 'departments'
  | 'transmissions'
  | 'dispatch'
  | 'rounds'
  | 'mpesa'
  | 'settings';

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'map', label: 'Floor Map', icon: MapIcon },
  { key: 'patients', label: 'Patients', icon: Users },
  { key: 'doctors', label: 'Doctors', icon: UserCheck },
  { key: 'departments', label: 'Departments (36)', icon: Building2 },
  { key: 'transmissions', label: 'Transmissions', icon: Send },
  { key: 'dispatch', label: 'Dispatch', icon: PackageCheck },
  { key: 'rounds', label: 'Remote Rounds', icon: Stethoscope },
  { key: 'mpesa', label: 'M-Pesa Billing', icon: CreditCard },
  { key: 'settings', label: 'Settings', icon: Settings },
];

const TAB_TITLES: Record<TabKey, string> = {
  overview: 'Overview',
  map: 'Floor Map',
  patients: 'Patients',
  doctors: 'Doctors',
  departments: 'Departments (36)',
  transmissions: 'Electronic Transmissions',
  dispatch: 'Dispatch Queue',
  rounds: 'Remote Rounds',
  mpesa: 'M-Pesa Billing',
  settings: 'Settings',
};

function WardSyncWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffPublic | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [transmissions, setTransmissions] = useState<ElectronicTransmission[]>([]);
  const [notifications, setNotifications] = useState<HospitalNotification[]>([]);
  const [payments, setPayments] = useState<MpesaPayment[]>([]);
  const [dispatches, setDispatches] = useState<DispatchTask[]>([]);
  const [rounds, setRounds] = useState<RemoteRound[]>([]);
  const [roster, setRoster] = useState<StaffPublic[]>([]);
  const [seedAvailable, setSeedAvailable] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [busy, setBusy] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [dispatchOriginHint, setDispatchOriginHint] = useState<ZoneId | null>(null);
  const [roundPatientHint, setRoundPatientHint] = useState<PatientRecord | null>(null);
  const [txPatientHint, setTxPatientHint] = useState<PatientRecord | null>(null);
  const [txToDeptHint, setTxToDeptHint] = useState<string | null>(null);
  const [mpesaPatientHint, setMpesaPatientHint] = useState<PatientRecord | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (!nextUser) {
        setProfileReady(false);
        setAccount(null);
        setStaffProfile(null);
        setIsAdmin(false);
        setPatients([]);
        setDoctors([]);
        setTransmissions([]);
        setNotifications([]);
        setPayments([]);
        setDispatches([]);
        setRounds([]);
        setRoster([]);
        return;
      }

      try {
        const res = await ensureStaffProfile(nextUser);
        setAccount(res.account);
        setStaffProfile(res.staff);
        setIsAdmin(res.isAdmin);
        setProfileReady(true);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to initialize staff account.');
        setProfileReady(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const scoped = (name: string) =>
      query(collection(db, name), where('hospitalId', '==', HOSPITAL_ID), limit(50));

    const unsubs = [
      onSnapshot(
        scoped('patients'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as PatientRecord);
          list.sort((a, b) => a.bedCode.localeCompare(b.bedCode));
          setPatients(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'patients'),
      ),
      onSnapshot(
        scoped('doctors'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as DoctorProfile);
          list.sort((a, b) => a.fullName.localeCompare(b.fullName));
          setDoctors(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'doctors'),
      ),
      onSnapshot(
        scoped('transmissions'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ElectronicTransmission);
          setTransmissions(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'transmissions'),
      ),
      onSnapshot(
        scoped('notifications'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as HospitalNotification);
          list.sort((a, b) => (a.read === b.read ? 0 : a.read ? 1 : -1));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
      ),
      onSnapshot(
        scoped('mpesaPayments'),
        (snap) => {
          setPayments(snap.docs.map((d) => d.data() as MpesaPayment));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'mpesaPayments'),
      ),
      onSnapshot(
        scoped('dispatches'),
        (snap) => setDispatches(snap.docs.map((d) => d.data() as DispatchTask)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'dispatches'),
      ),
      onSnapshot(
        scoped('remoteRounds'),
        (snap) => setRounds(snap.docs.map((d) => d.data() as RemoteRound)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'remoteRounds'),
      ),
      onSnapshot(
        scoped('staff_public'),
        (snap) => setRoster(snap.docs.map((d) => d.data() as StaffPublic)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'staff_public'),
      ),
    ];

    void (async () => {
      try {
        const metaSnap = await getDoc(doc(db, 'meta', 'seed_v1'));
        setSeedAvailable(!metaSnap.exists());
      } catch {
        setSeedAvailable(false);
      }
    })();

    return () => unsubs.forEach((u) => u());
  }, [authReady, uid, profileReady]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F9FA] flex items-center justify-center p-6">
        <p className="text-sm text-[#52606D]">Connecting to WardSync…</p>
      </div>
    );
  }

  if (!user) return <AuthGate errorMessage={authError} />;

  if (!profileReady || !account || !staffProfile) {
    return (
      <div className="min-h-screen bg-[#F7F9FA] flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <p className="text-sm text-[#14212B] font-medium">
            {authError ? 'Unable to load staff profile' : 'Preparing your hospital workspace…'}
          </p>
          {authError && (
            <>
              <p className="text-xs text-[#B91C1C] mt-2">{authError}</p>
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0F6A6E] rounded-lg"
              >
                Sign out and retry
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const seeded = await seedSampleHospitalData(user.uid, staffProfile.displayName);
      setSeedAvailable(false);
      showToast(
        seeded ? 'Sample hospital records loaded.' : 'Sample records were already loaded.',
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleBatchZone = async (zoneId: ZoneId) => {
    const queued = dispatches.filter((d) => d.originZone === zoneId && d.status === 'queued');
    if (queued.length < 2) return;
    setBusy(true);
    try {
      const batchId = await batchConsolidateDispatches(queued, staffProfile.displayName);
      showToast(`Batched ${queued.length} tasks from ${ZONE_META[zoneId].shortLabel} into ${batchId}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 bg-white border-r border-[#E2E8EC] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-[#E2E8EC]">
          <div className="w-7 h-7 rounded-md bg-[#0F6A6E] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
          </div>
          <span className="text-lg font-bold tracking-tight text-[#14212B] font-[var(--font-display)] whitespace-nowrap">
            WardSync
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EAF3F3] text-[#0F6A6E]'
                    : 'text-[#52606D] hover:bg-[#F7F9FA] hover:text-[#14212B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8EC]">
          <p className="text-xs font-semibold text-[#14212B] truncate">{staffProfile.displayName}</p>
          <p className="text-xs text-[#52606D] truncate mt-0.5">
            {ROLE_LABELS[staffProfile.role]}
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#14212B]/35" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[82vw] bg-white h-full border-r border-[#E2E8EC] flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2E8EC]">
              <span className="text-base font-bold text-[#14212B]">WardSync</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-[#52606D]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg ${
                      active ? 'bg-[#EAF3F3] text-[#0F6A6E]' : 'text-[#52606D] hover:bg-[#F7F9FA]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8EC] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#52606D] hover:text-[#14212B]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#52606D] hidden sm:inline whitespace-nowrap">
                St. Jude General
              </span>
              <span className="text-[#CBD5DC] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#14212B] truncate">
                {TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open notifications"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14212B] bg-[#F7F9FA] border border-[#E2E8EC] hover:bg-[#EAF3F3] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5 text-[#0F6A6E]" />
              <span className="font-mono tabular-nums">{unreadCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('transmissions')}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Transmit record
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1320px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className="mb-6 px-4 py-3 bg-[#EAF3F3] border border-[#C6DFDF] rounded-lg text-sm text-[#0F6A6E] flex items-center justify-between gap-4"
            >
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs text-[#52606D] hover:text-[#14212B]"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              patients={patients}
              doctors={doctors}
              transmissions={transmissions}
              payments={payments}
              dispatches={dispatches}
              rounds={rounds}
              unreadNotifications={unreadCount}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenNotifications={() => setNotificationsOpen(true)}
              onSeedSampleData={handleSeed}
              seeding={seeding}
              seedAvailable={seedAvailable}
            />
          )}

          {activeTab === 'map' && (
            <FloorMapView
              patients={patients}
              dispatches={dispatches}
              rounds={rounds}
              onBatchZone={handleBatchZone}
              onQuickDispatchFromZone={(zoneId) => {
                setDispatchOriginHint(zoneId);
                setActiveTab('dispatch');
              }}
              busy={busy}
            />
          )}

          {activeTab === 'patients' && (
            <PatientsView
              patients={patients}
              doctors={doctors}
              isAdmin={isAdmin}
              defaultNurseName={staffProfile.displayName}
              onCreatePatient={async (data) => {
                await createPatient(user.uid, data);
                showToast(`Registered ${data.displayLabel} (Bed ${data.bedCode}).`);
              }}
              onUpdateStage={async (patient, nextStage, nextAction, bonusMeters) => {
                await updatePatientStage(patient, nextStage, nextAction, bonusMeters);
                showToast(`Updated ${patient.bedCode} care stage.`);
              }}
              onDeletePatient={async (patient) => {
                await deletePatient(patient.id, user.uid, patient.displayLabel);
                showToast(`Deleted patient record for ${patient.displayLabel}.`);
              }}
              onTriggerBedsideLab={async (patient) => {
                await createDispatch(user.uid, {
                  title: `Bedside specimen draw (${patient.bedCode})`,
                  category: 'specimen_pickup',
                  originZone: patient.zoneId,
                  destinationZone: 'lab',
                  patientMrn: patient.mrnCode,
                  priority: patient.isolationRequired ? 'urgent' : 'routine',
                });
                await updatePatientStage(patient, 'awaiting_lab', 'Mobile phlebotomy pickup queued', 120);
                showToast(`Queued mobile lab pickup for ${patient.bedCode}.`);
              }}
              onTriggerMedDelivery={async (patient) => {
                await createDispatch(user.uid, {
                  title: `Medication delivery (${patient.bedCode})`,
                  category: 'medication_delivery',
                  originZone: 'pharmacy',
                  destinationZone: patient.zoneId,
                  patientMrn: patient.mrnCode,
                  priority: 'routine',
                });
                await updatePatientStage(patient, 'awaiting_meds', 'Pharmacy bedside delivery queued', 110);
                showToast(`Queued pharmacy delivery for ${patient.bedCode}.`);
              }}
              onTriggerRemoteRound={(patient) => {
                setRoundPatientHint(patient);
                setActiveTab('rounds');
              }}
              onTriggerTransmit={(patient) => {
                setTxPatientHint(patient);
                setTxToDeptHint(null);
                setActiveTab('transmissions');
              }}
              onTriggerMpesa={(patient) => {
                setMpesaPatientHint(patient);
                setActiveTab('mpesa');
              }}
            />
          )}

          {activeTab === 'doctors' && (
            <DoctorsView
              doctors={doctors}
              isAdmin={isAdmin}
              onCreateDoctor={async (data) => {
                await createDoctor(user.uid, data);
                showToast(`Added ${data.fullName} to hospital roster.`);
              }}
              onUpdateAvailability={async (id, availability) => {
                await updateDoctorAvailability(id, availability);
                showToast('Doctor availability updated.');
              }}
              onDeleteDoctor={async (id) => {
                await deleteDoctor(id);
                showToast('Doctor removed from directory.');
              }}
            />
          )}

          {activeTab === 'departments' && (
            <DepartmentsView
              patients={patients}
              doctors={doctors}
              transmissions={transmissions}
              onTransmitToDepartment={(deptId) => {
                setTxPatientHint(null);
                setTxToDeptHint(deptId);
                setActiveTab('transmissions');
              }}
              onGoToDoctors={() => setActiveTab('doctors')}
            />
          )}

          {activeTab === 'transmissions' && (
            <TransmissionsView
              key={`${txPatientHint?.id ?? 'p'}-${txToDeptHint ?? 'd'}`}
              transmissions={transmissions}
              patients={patients}
              doctors={doctors}
              isAdmin={isAdmin}
              preselectedPatient={txPatientHint}
              preselectedToDept={txToDeptHint}
              onClearPreselected={() => {
                setTxPatientHint(null);
                setTxToDeptHint(null);
              }}
              onCreateTransmission={async (data) => {
                await createTransmission(user.uid, staffProfile.displayName, data);
                showToast(`Transmitted ${data.patientName}'s record electronically.`);
              }}
              onUpdateStatus={async (tx, status) => {
                await updateTransmissionStatus(tx, status, user.uid);
                showToast(`Transmission marked ${status}.`);
              }}
            />
          )}

          {activeTab === 'dispatch' && (
            <DispatchView
              key={dispatchOriginHint ?? 'dispatch-default'}
              dispatches={dispatches}
              isAdmin={isAdmin}
              staffName={staffProfile.displayName}
              initialOriginZone={dispatchOriginHint}
              onClearInitialOrigin={() => setDispatchOriginHint(null)}
              onCreateDispatch={async (data) => {
                await createDispatch(user.uid, data);
                showToast(`Queued dispatch: ${data.title}.`);
              }}
              onUpdateStatus={async (id, status, assignedToName) => {
                await updateDispatchStatus(id, status, assignedToName);
                showToast(`Dispatch marked ${status.replace('_', ' ')}.`);
              }}
              onBatchConsolidate={batchConsolidateDispatches}
            />
          )}

          {activeTab === 'rounds' && (
            <RemoteRoundsView
              key={roundPatientHint?.id ?? 'rounds-default'}
              rounds={rounds}
              isAdmin={isAdmin}
              preselectedPatient={roundPatientHint}
              onClearPreselected={() => setRoundPatientHint(null)}
              onCreateRound={async (data) => {
                await createRemoteRound(user.uid, staffProfile.displayName, data);
                showToast(`Requested remote round for bed ${data.bedCode}.`);
              }}
              onUpdateRound={async (round, status, resolutionNote) => {
                await updateRemoteRoundStatus(round, status, resolutionNote);
                showToast(`Remote round ${round.bedCode} updated.`);
              }}
            />
          )}

          {activeTab === 'mpesa' && (
            <MpesaBillingView
              key={mpesaPatientHint?.id ?? 'mpesa-default'}
              payments={payments}
              patients={patients}
              preselectedPatient={mpesaPatientHint}
              onClearPreselected={() => setMpesaPatientHint(null)}
              onInitiatePayment={async (data) => {
                const res = await initiateMpesaPayment(user.uid, staffProfile.displayName, data);
                showToast(res.message);
                return res;
              }}
              onConfirmPayment={async (payment, status, receipt) => {
                await updateMpesaPaymentStatus(
                  payment.id,
                  status,
                  receipt,
                  user.uid,
                  payment.patientName,
                  payment.amountKes,
                );
                showToast(
                  status === 'confirmed'
                    ? `Payment confirmed · Receipt ${receipt}`
                    : `Payment marked ${status}.`,
                );
              }}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              account={account}
              staffProfile={staffProfile}
              roster={roster}
              isAdmin={isAdmin}
              onUpdateOwnProfile={async (displayName, department, shiftZone) => {
                await updateOwnProfile(user.uid, displayName, department, shiftZone);
                setStaffProfile((prev) =>
                  prev ? { ...prev, displayName, department, shiftZone } : prev,
                );
                setAccount((prev) => (prev ? { ...prev, displayName, department } : prev));
                showToast('Shift profile saved.');
              }}
              onAdminUpdateRole={async (targetUid, role, department, shiftZone) => {
                await adminUpdateStaffRole(targetUid, role, department, shiftZone, user.uid);
                showToast('Staff role updated.');
              }}
              onSignOut={async () => {
                await signOut(auth);
              }}
            />
          )}
        </main>
      </div>

      <NotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onMarkRead={markNotificationRead}
        onMarkAllRead={() => markAllNotificationsRead(notifications)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WardSyncWorkspace />
    </ErrorBoundary>
  );
}
