import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  BloodGroup,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CareStage,
  Department,
  DispatchCategory,
  DispatchPriority,
  DispatchStatus,
  DispatchTask,
  DoctorAvailability,
  ElectronicTransmission,
  estimateCorridorMeters,
  Gender,
  HOSPITAL_ID,
  HospitalNotification,
  makeDocId,
  MobilityLevel,
  MpesaMode,
  MpesaStatus,
  NotificationCategory,
  NotificationSeverity,
  PatientRecord,
  RemoteRound,
  RoundMode,
  RoundSpecialty,
  RoundStatus,
  StaffPublic,
  StaffRole,
  TransmissionRecordType,
  TransmissionStatus,
  UserAccount,
  ZoneId,
} from '../types/hospital';
import { getDepartmentById } from '../data/departments';

export async function ensureStaffProfile(user: User): Promise<{
  account: UserAccount;
  staff: StaffPublic;
  isAdmin: boolean;
}> {
  const uid = user.uid;
  const email = user.email ?? 'staff@wardsync.local';
  const displayName = (user.displayName ?? email.split('@')[0] ?? 'Hospital Staff').slice(0, 80);
  const isBootstrappedAdmin = Boolean(user.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL);

  const userRef = doc(db, 'users', uid);
  const staffRef = doc(db, 'staff_public', uid);
  const adminRef = doc(db, 'admins', uid);

  let account: UserAccount | null = null;
  let staff: StaffPublic | null = null;
  let isAdmin = isBootstrappedAdmin;

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      account = userSnap.data() as UserAccount;
    } else {
      const role: StaffRole = isBootstrappedAdmin ? 'admin' : 'nurse';
      const department: Department = isBootstrappedAdmin ? 'command' : 'internal_medicine';
      await setDoc(userRef, {
        uid,
        email,
        displayName,
        role,
        department,
        hospitalId: HOSPITAL_ID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      account = {
        uid,
        email,
        displayName,
        role,
        department,
        hospitalId: HOSPITAL_ID,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const staffSnap = await getDoc(staffRef);
    if (staffSnap.exists()) {
      staff = staffSnap.data() as StaffPublic;
    } else {
      const role: StaffRole = account?.role ?? (isBootstrappedAdmin ? 'admin' : 'nurse');
      const department: Department =
        account?.department ?? (isBootstrappedAdmin ? 'command' : 'internal_medicine');
      const shiftZone: ZoneId = isBootstrappedAdmin ? 'nurse_hub' : 'ward_a';
      await setDoc(staffRef, {
        uid,
        displayName,
        role,
        department,
        shiftZone,
        hospitalId: HOSPITAL_ID,
        updatedAt: serverTimestamp(),
      });
      staff = {
        uid,
        displayName,
        role,
        department,
        shiftZone,
        hospitalId: HOSPITAL_ID,
        updatedAt: new Date(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staff_public/${uid}`);
  }

  if (!isAdmin) {
    try {
      const adminSnap = await getDoc(adminRef);
      isAdmin = adminSnap.exists() || account?.role === 'admin';
    } catch {
      isAdmin = account?.role === 'admin';
    }
  }

  return { account: account!, staff: staff!, isAdmin };
}

export async function pushNotification(
  uid: string,
  input: {
    title: string;
    message: string;
    category: NotificationCategory;
    severity: NotificationSeverity;
    departmentId?: string;
  },
): Promise<void> {
  const id = makeDocId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      hospitalId: HOSPITAL_ID,
      title: input.title.trim().slice(0, 120),
      message: input.message.trim().slice(0, 260),
      category: input.category,
      severity: input.severity,
      departmentId: (input.departmentId ?? '').slice(0, 64),
      read: false,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(input.title, { body: input.message });
    }
  } catch (error) {
    // Non-blocking warning if notification write fails
    console.warn('Notification write skipped:', error);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsRead(items: HospitalNotification[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 40).forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notifications/mark-all');
  }
}

export async function updateOwnProfile(
  uid: string,
  displayName: string,
  department: Department,
  shiftZone: ZoneId,
): Promise<void> {
  const cleanName = displayName.trim().slice(0, 80);
  if (!cleanName) throw new Error('Display name is required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: cleanName,
      department,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'staff_public', uid), {
      displayName: cleanName,
      department,
      shiftZone,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff_public/${uid}`);
  }
}

export async function adminUpdateStaffRole(
  targetUid: string,
  newRole: StaffRole,
  newDepartment: Department,
  newShiftZone: ZoneId,
  actorUid: string,
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'staff_public', targetUid), {
      role: newRole,
      department: newDepartment,
      shiftZone: newShiftZone,
      updatedAt: serverTimestamp(),
    });
    const userRef = doc(db, 'users', targetUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      batch.update(userRef, {
        role: newRole,
        department: newDepartment,
        updatedAt: serverTimestamp(),
      });
    }
    if (newRole === 'admin') {
      batch.set(doc(db, 'admins', targetUid), {
        uid: targetUid,
        grantedBy: actorUid,
        grantedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staff_public/${targetUid}`);
  }
}

// ---------- Patients ----------
export async function createPatient(
  uid: string,
  input: {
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
  },
): Promise<void> {
  const id = makeDocId('pat');
  try {
    await setDoc(doc(db, 'patients', id), {
      id,
      hospitalId: HOSPITAL_ID,
      mrnCode: input.mrnCode.trim().toUpperCase(),
      displayLabel: input.displayLabel.trim(),
      dateOfBirth: input.dateOfBirth.trim(),
      gender: input.gender,
      bloodGroup: input.bloodGroup,
      departmentId: input.departmentId,
      assignedDoctorName: input.assignedDoctorName.trim(),
      allergies: input.allergies.trim(),
      diagnosis: input.diagnosis.trim(),
      photoUrl: input.photoUrl,
      bedCode: input.bedCode.trim().toUpperCase(),
      zoneId: input.zoneId,
      mobilityLevel: input.mobilityLevel,
      isolationRequired: input.isolationRequired,
      careStage: input.careStage,
      nextAction: input.nextAction.trim(),
      assignedNurseName: input.assignedNurseName.trim(),
      savedMeters: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await pushNotification(uid, {
      title: `Patient registered: ${input.displayLabel}`,
      message: `Assigned to ${getDepartmentById(input.departmentId).shortName} · Bed ${input.bedCode.toUpperCase()} (${input.mrnCode.toUpperCase()}).`,
      category: 'patient',
      severity: input.isolationRequired ? 'warning' : 'info',
      departmentId: input.departmentId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `patients/${id}`);
  }
}

export async function updatePatientStage(
  patient: PatientRecord,
  careStage: CareStage,
  nextAction: string,
  additionalSavedMeters = 0,
): Promise<void> {
  const newMeters = Math.min(50000, patient.savedMeters + Math.max(0, additionalSavedMeters));
  try {
    await updateDoc(doc(db, 'patients', patient.id), {
      careStage,
      nextAction: nextAction.trim().slice(0, 140),
      savedMeters: newMeters,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `patients/${patient.id}`);
  }
}

export async function deletePatient(patientId: string, uid: string, label: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'patients', patientId));
    await pushNotification(uid, {
      title: `Patient record removed`,
      message: `Administrator deleted record for ${label}.`,
      category: 'patient',
      severity: 'warning',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `patients/${patientId}`);
  }
}

// ---------- Doctors ----------
export async function createDoctor(
  uid: string,
  input: {
    fullName: string;
    specialty: string;
    departmentId: string;
    licenseNo: string;
    zoneId: ZoneId;
    extension: string;
    availability: DoctorAvailability;
    photoUrl: string;
  },
): Promise<void> {
  const id = makeDocId('doc');
  try {
    await setDoc(doc(db, 'doctors', id), {
      id,
      hospitalId: HOSPITAL_ID,
      fullName: input.fullName.trim(),
      specialty: input.specialty.trim(),
      departmentId: input.departmentId,
      licenseNo: input.licenseNo.trim(),
      zoneId: input.zoneId,
      extension: input.extension.trim(),
      availability: input.availability,
      photoUrl: input.photoUrl,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await pushNotification(uid, {
      title: `Doctor added: ${input.fullName.trim()}`,
      message: `${input.specialty.trim()} joined ${getDepartmentById(input.departmentId).name}.`,
      category: 'doctor',
      severity: 'success',
      departmentId: input.departmentId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `doctors/${id}`);
  }
}

export async function updateDoctorAvailability(
  doctorId: string,
  availability: DoctorAvailability,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'doctors', doctorId), {
      availability,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `doctors/${doctorId}`);
  }
}

export async function deleteDoctor(doctorId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'doctors', doctorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `doctors/${doctorId}`);
  }
}

// ---------- Electronic Transmissions ----------
export async function createTransmission(
  uid: string,
  sentByName: string,
  input: {
    patientMrn: string;
    patientName: string;
    fromDepartment: string;
    toDepartment: string;
    targetDoctorName: string;
    recordType: TransmissionRecordType;
    urgency: DispatchPriority;
    clinicalSummary: string;
    vitalsSnapshot: string;
  },
): Promise<void> {
  const id = makeDocId('txm');
  const fromDept = getDepartmentById(input.fromDepartment);
  const toDept = getDepartmentById(input.toDepartment);
  const savedMeters = estimateCorridorMeters(fromDept.defaultZone, toDept.defaultZone) + 140;

  try {
    await setDoc(doc(db, 'transmissions', id), {
      id,
      hospitalId: HOSPITAL_ID,
      patientMrn: input.patientMrn.trim().toUpperCase(),
      patientName: input.patientName.trim(),
      fromDepartment: input.fromDepartment,
      toDepartment: input.toDepartment,
      targetDoctorName: input.targetDoctorName.trim(),
      recordType: input.recordType,
      urgency: input.urgency,
      clinicalSummary: input.clinicalSummary.trim(),
      vitalsSnapshot: input.vitalsSnapshot.trim(),
      status: 'sent',
      sentByName: sentByName.trim().slice(0, 80),
      savedMeters: Math.min(50000, savedMeters),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await pushNotification(uid, {
      title: `Electronic record sent to ${toDept.shortName}`,
      message: `${input.patientName} (${input.patientMrn.toUpperCase()}) transferred digitally from ${fromDept.shortName} · Saved ${savedMeters} m.`,
      category: 'transmission',
      severity: input.urgency === 'stat' ? 'urgent' : 'info',
      departmentId: input.toDepartment,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transmissions/${id}`);
  }
}

export async function updateTransmissionStatus(
  tx: ElectronicTransmission,
  status: TransmissionStatus,
  uid: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'transmissions', tx.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'reviewed') {
      await pushNotification(uid, {
        title: `Transmission reviewed: ${tx.patientMrn}`,
        message: `${getDepartmentById(tx.toDepartment).shortName} reviewed the electronic record for ${tx.patientName}.`,
        category: 'transmission',
        severity: 'success',
        departmentId: tx.fromDepartment,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transmissions/${tx.id}`);
  }
}

// ---------- M-Pesa Daraja Integration ----------
async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await auth.currentUser?.getIdToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchMpesaConfigStatus(): Promise<{
  liveConfigured: boolean;
  environment: string;
}> {
  try {
    const resp = await fetch('/api/mpesa/config-status', {
      headers: await getAuthHeaders(),
    });
    if (!resp.ok) return { liveConfigured: false, environment: 'sandbox' };
    return (await resp.json()) as { liveConfigured: boolean; environment: string };
  } catch {
    return { liveConfigured: false, environment: 'sandbox' };
  }
}

export async function initiateMpesaPayment(
  uid: string,
  initiatedByName: string,
  input: {
    patientMrn: string;
    patientName: string;
    departmentId: string;
    serviceType: string;
    phoneNumber: string;
    amountKes: number;
  },
): Promise<{
  id: string;
  mode: MpesaMode;
  checkoutRequestId: string;
  message: string;
}> {
  const resp = await fetch('/api/mpesa/stk-push', {
    method: 'POST',
    headers: await getAuthHeaders(),
    body: JSON.stringify({
      phoneNumber: input.phoneNumber,
      amountKes: input.amountKes,
      patientMrn: input.patientMrn,
      serviceType: input.serviceType,
    }),
  });

  const data = (await resp.json()) as {
    error?: string;
    mode?: MpesaMode;
    phoneNumber?: string;
    amountKes?: number;
    checkoutRequestId?: string;
    message?: string;
  };

  if (!resp.ok || !data.checkoutRequestId || !data.phoneNumber) {
    throw new Error(data.error || 'Unable to initiate M-Pesa STK Push.');
  }

  const id = makeDocId('mpesa');
  const mode: MpesaMode = data.mode === 'live' ? 'live' : 'sandbox_preview';

  try {
    await setDoc(doc(db, 'mpesaPayments', id), {
      id,
      hospitalId: HOSPITAL_ID,
      patientMrn: input.patientMrn.trim().toUpperCase(),
      patientName: input.patientName.trim(),
      departmentId: input.departmentId,
      serviceType: input.serviceType.trim().slice(0, 80),
      phoneNumber: data.phoneNumber,
      amountKes: Number(data.amountKes ?? input.amountKes),
      checkoutRequestId: data.checkoutRequestId,
      mpesaReceipt: '',
      mode,
      status: 'pending',
      initiatedByName: initiatedByName.trim().slice(0, 80),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await pushNotification(uid, {
      title: `M-Pesa STK Push sent (KES ${Number(data.amountKes ?? input.amountKes).toLocaleString('en-KE')})`,
      message: `${input.serviceType} for ${input.patientName} (${data.phoneNumber}).`,
      category: 'mpesa',
      severity: 'info',
      departmentId: input.departmentId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `mpesaPayments/${id}`);
  }

  return {
    id,
    mode,
    checkoutRequestId: data.checkoutRequestId,
    message: data.message ?? 'STK Push initiated.',
  };
}

export async function updateMpesaPaymentStatus(
  paymentId: string,
  status: MpesaStatus,
  mpesaReceipt: string,
  uid: string,
  patientName: string,
  amountKes: number,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'mpesaPayments', paymentId), {
      status,
      mpesaReceipt: mpesaReceipt.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    });
    if (status === 'confirmed') {
      await pushNotification(uid, {
        title: `M-Pesa payment confirmed`,
        message: `Received KES ${amountKes.toLocaleString('en-KE')} for ${patientName} · Receipt ${mpesaReceipt}.`,
        category: 'mpesa',
        severity: 'success',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mpesaPayments/${paymentId}`);
  }
}

export async function checkLiveMpesaStatus(checkoutRequestId: string): Promise<{
  found: boolean;
  resultCode?: number;
  mpesaReceipt?: string;
}> {
  try {
    const resp = await fetch(`/api/mpesa/status/${encodeURIComponent(checkoutRequestId)}`, {
      headers: await getAuthHeaders(),
    });
    if (!resp.ok) return { found: false };
    return (await resp.json()) as {
      found: boolean;
      resultCode?: number;
      mpesaReceipt?: string;
    };
  } catch {
    return { found: false };
  }
}

// ---------- Dispatches ----------
export async function createDispatch(
  uid: string,
  input: {
    title: string;
    category: DispatchCategory;
    originZone: ZoneId;
    destinationZone: ZoneId;
    patientMrn: string;
    priority: DispatchPriority;
    assignedToName?: string;
    savedMeters?: number;
  },
): Promise<void> {
  const id = makeDocId('dsp');
  const defaultSaved =
    input.category === 'specimen_pickup' || input.category === 'medication_delivery'
      ? estimateCorridorMeters(input.originZone, input.destinationZone)
      : Math.round(estimateCorridorMeters(input.originZone, input.destinationZone) * 0.45);
  try {
    await setDoc(doc(db, 'dispatches', id), {
      id,
      hospitalId: HOSPITAL_ID,
      title: input.title.trim().slice(0, 120),
      category: input.category,
      originZone: input.originZone,
      destinationZone: input.destinationZone,
      patientMrn: input.patientMrn.trim().toUpperCase().slice(0, 32),
      priority: input.priority,
      status: 'queued',
      batchId: '',
      assignedToName: (input.assignedToName ?? '').trim().slice(0, 80),
      savedMeters: Math.min(50000, input.savedMeters ?? defaultSaved),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await pushNotification(uid, {
      title: `Dispatch queued: ${input.title}`,
      message: `${input.priority.toUpperCase()} corridor task added to queue.`,
      category: 'dispatch',
      severity: input.priority === 'stat' ? 'urgent' : 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dispatches/${id}`);
  }
}

export async function updateDispatchStatus(
  dispatchId: string,
  status: DispatchStatus,
  assignedToName: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'dispatches', dispatchId), {
      status,
      assignedToName: assignedToName.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `dispatches/${dispatchId}`);
  }
}

export async function batchConsolidateDispatches(
  tasks: DispatchTask[],
  assignedToName: string,
): Promise<string> {
  if (tasks.length < 2) {
    throw new Error('Select at least two queued dispatches to consolidate into one trip.');
  }
  const batchId = `RUN-${Date.now().toString(36).toUpperCase().slice(-5)}`;
  try {
    const batch = writeBatch(db);
    tasks.forEach((task) => {
      const corridorBonus = estimateCorridorMeters(task.originZone, task.destinationZone);
      batch.update(doc(db, 'dispatches', task.id), {
        status: 'batched',
        batchId,
        assignedToName: assignedToName.trim().slice(0, 80),
        savedMeters: Math.min(50000, task.savedMeters + corridorBonus),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return batchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dispatches/batch');
  }
}

// ---------- Remote Rounds ----------
export async function createRemoteRound(
  uid: string,
  requestedByName: string,
  input: {
    patientMrn: string;
    bedCode: string;
    zoneId: ZoneId;
    specialty: RoundSpecialty;
    mode: RoundMode;
    summary: string;
  },
): Promise<void> {
  const id = makeDocId('rnd');
  const savedMeters = estimateCorridorMeters(input.zoneId, 'nurse_hub') * 2;
  try {
    await setDoc(doc(db, 'remoteRounds', id), {
      id,
      hospitalId: HOSPITAL_ID,
      patientMrn: input.patientMrn.trim().toUpperCase(),
      bedCode: input.bedCode.trim().toUpperCase(),
      zoneId: input.zoneId,
      specialty: input.specialty,
      mode: input.mode,
      summary: input.summary.trim().slice(0, 280),
      resolutionNote: '',
      status: 'requested',
      requestedByName: requestedByName.trim().slice(0, 80),
      savedMeters: Math.min(50000, savedMeters),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await pushNotification(uid, {
      title: `Remote round requested: Bed ${input.bedCode}`,
      message: `${input.specialty} consultation requested electronically.`,
      category: 'round',
      severity: 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `remoteRounds/${id}`);
  }
}

export async function updateRemoteRoundStatus(
  round: RemoteRound,
  status: RoundStatus,
  resolutionNote: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'remoteRounds', round.id), {
      status,
      resolutionNote: resolutionNote.trim().slice(0, 280),
      savedMeters: round.savedMeters,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `remoteRounds/${round.id}`);
  }
}

// ---------- Guarded One-Time Sample Data Seeding ----------
export async function seedSampleHospitalData(uid: string, staffName: string): Promise<boolean> {
  const sentinelRef = doc(db, 'meta', 'seed_v1');
  try {
    const existing = await getDoc(sentinelRef);
    if (existing.exists()) return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/seed_v1');
  }

  try {
    const batch = writeBatch(db);

    const doctorsSeed = [
      { id: 'doc-seed-1', fullName: 'Dr. Grace Ochieng', specialty: 'Cardiology', departmentId: 'cardiology', licenseNo: 'KMPDC-44210', zoneId: 'ward_b', extension: '2212', availability: 'available' },
      { id: 'doc-seed-2', fullName: 'Dr. Martin Karanja', specialty: 'Internal Medicine', departmentId: 'internal_medicine', licenseNo: 'KMPDC-39104', zoneId: 'ward_a', extension: '2204', availability: 'in_round' },
      { id: 'doc-seed-3', fullName: 'Dr. Amina Hassan', specialty: 'Pediatrics', departmentId: 'pediatrics', licenseNo: 'KMPDC-51822', zoneId: 'ward_a', extension: '2421', availability: 'on_call' },
      { id: 'doc-seed-4', fullName: 'Dr. Peter Njoroge', specialty: 'Diagnostic Radiology', departmentId: 'diagnostic_radiology', licenseNo: 'KMPDC-40915', zoneId: 'imaging', extension: '2512', availability: 'available' },
    ];
    doctorsSeed.forEach((d) => {
      batch.set(doc(db, 'doctors', d.id), {
        ...d,
        hospitalId: HOSPITAL_ID,
        photoUrl: '',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const patientsSeed = [
      { id: 'pat-seed-201', mrnCode: 'SJ-2041', displayLabel: 'M. Okafor', dateOfBirth: '1978-04-12', gender: 'male', bloodGroup: 'O+', departmentId: 'internal_medicine', assignedDoctorName: 'Dr. Martin Karanja', allergies: 'Penicillin', diagnosis: 'Community-acquired pneumonia', bedCode: '201-A', zoneId: 'ward_a', mobilityLevel: 'bedbound', isolationRequired: true, careStage: 'awaiting_lab', nextAction: 'Mobile bedside CBC draw queued', savedMeters: 340 },
      { id: 'pat-seed-204', mrnCode: 'SJ-2088', displayLabel: 'R. Lindqvist', dateOfBirth: '1964-09-23', gender: 'female', bloodGroup: 'A+', departmentId: 'cardiology', assignedDoctorName: 'Dr. Grace Ochieng', allergies: 'None known', diagnosis: 'Atrial fibrillation monitoring', bedCode: '204-B', zoneId: 'ward_a', mobilityLevel: 'assisted', isolationRequired: false, careStage: 'awaiting_meds', nextAction: 'IV therapy batched from Pharmacy', savedMeters: 220 },
      { id: 'pat-seed-211', mrnCode: 'SJ-2119', displayLabel: 'A. Patel', dateOfBirth: '1959-11-05', gender: 'male', bloodGroup: 'B+', departmentId: 'cardiology', assignedDoctorName: 'Dr. Grace Ochieng', allergies: 'Aspirin', diagnosis: 'Post-stent recovery', bedCode: '211-A', zoneId: 'ward_b', mobilityLevel: 'bedbound', isolationRequired: false, careStage: 'awaiting_review', nextAction: 'Cardiology async ECG review', savedMeters: 410 },
      { id: 'pat-seed-214', mrnCode: 'SJ-2145', displayLabel: 'K. Mwangi', dateOfBirth: '1991-02-19', gender: 'male', bloodGroup: 'AB+', departmentId: 'orthopedics', assignedDoctorName: 'Dr. Martin Karanja', allergies: 'None known', diagnosis: 'Post-op knee rehabilitation', bedCode: '214-B', zoneId: 'ward_b', mobilityLevel: 'ambulatory', isolationRequired: false, careStage: 'ready_discharge', nextAction: 'Digital Rx counseling completed', savedMeters: 290 },
      { id: 'pat-seed-op2', mrnCode: 'SJ-2204', displayLabel: 'L. Chen', dateOfBirth: '1986-07-30', gender: 'female', bloodGroup: 'O-', departmentId: 'general_outpatient', assignedDoctorName: 'Dr. Amina Hassan', allergies: 'Latex', diagnosis: 'Hypertension follow-up', bedCode: 'OP-2', zoneId: 'outpatient', mobilityLevel: 'assisted', isolationRequired: false, careStage: 'stable', nextAction: 'Vitals logged; await remote follow-up', savedMeters: 165 },
    ];
    patientsSeed.forEach((p) => {
      batch.set(doc(db, 'patients', p.id), {
        ...p,
        photoUrl: '',
        hospitalId: HOSPITAL_ID,
        assignedNurseName: staffName.slice(0, 80),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const txSeed = [
      { id: 'txm-seed-1', patientMrn: 'SJ-2119', patientName: 'A. Patel', fromDepartment: 'internal_medicine', toDepartment: 'cardiology', targetDoctorName: 'Dr. Grace Ochieng', recordType: 'referral', urgency: 'urgent', clinicalSummary: '12-lead ECG attached digitally; mild ST depression noted on morning strip.', vitalsSnapshot: 'BP 134/82 · HR 86 · SpO2 97%', status: 'received', savedMeters: 280 },
      { id: 'txm-seed-2', patientMrn: 'SJ-2041', patientName: 'M. Okafor', fromDepartment: 'internal_medicine', toDepartment: 'pathology_lab', targetDoctorName: '', recordType: 'lab_order', urgency: 'urgent', clinicalSummary: 'Repeat CBC, CRP, and procalcitonin panel via bedside mobile draw.', vitalsSnapshot: 'Temp 38.2°C · SpO2 94%', status: 'sent', savedMeters: 210 },
      { id: 'txm-seed-3', patientMrn: 'SJ-2145', patientName: 'K. Mwangi', fromDepartment: 'orthopedics', toDepartment: 'central_pharmacy', targetDoctorName: '', recordType: 'pharmacy_rx', urgency: 'routine', clinicalSummary: 'Discharge oral analgesia and thromboprophylaxis prescription.', vitalsSnapshot: 'BP 118/74 · HR 72', status: 'reviewed', savedMeters: 245 },
    ];
    txSeed.forEach((t) => {
      batch.set(doc(db, 'transmissions', t.id), {
        ...t,
        hospitalId: HOSPITAL_ID,
        sentByName: staffName.slice(0, 80),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const mpesaSeed = [
      { id: 'mpesa-seed-1', patientMrn: 'SJ-2145', patientName: 'K. Mwangi', departmentId: 'orthopedics', serviceType: 'Discharge medication & consult', phoneNumber: '254712345678', amountKes: 4500, checkoutRequestId: 'ws_CO_SEED_001', mpesaReceipt: 'SGL7K92MPT', mode: 'sandbox_preview', status: 'confirmed' },
      { id: 'mpesa-seed-2', patientMrn: 'SJ-2041', patientName: 'M. Okafor', departmentId: 'pathology_lab', serviceType: 'Mobile bedside CBC & CRP panel', phoneNumber: '254722987654', amountKes: 2800, checkoutRequestId: 'ws_CO_SEED_002', mpesaReceipt: 'SGL8M14XQR', mode: 'sandbox_preview', status: 'confirmed' },
    ];
    mpesaSeed.forEach((m) => {
      batch.set(doc(db, 'mpesaPayments', m.id), {
        ...m,
        hospitalId: HOSPITAL_ID,
        initiatedByName: staffName.slice(0, 80),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const notifSeed = [
      { id: 'ntf-seed-1', title: 'Electronic referral received', message: 'Cardiology received ECG handover for A. Patel (SJ-2119).', category: 'transmission', severity: 'info', departmentId: 'cardiology', read: false },
      { id: 'ntf-seed-2', title: 'M-Pesa payment confirmed', message: 'Received KES 4,500 from K. Mwangi · Receipt SGL7K92MPT.', category: 'mpesa', severity: 'success', departmentId: 'orthopedics', read: false },
    ];
    notifSeed.forEach((n) => {
      batch.set(doc(db, 'notifications', n.id), {
        ...n,
        hospitalId: HOSPITAL_ID,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    });

    const dispatchSeed = [
      { id: 'dsp-seed-1', title: 'CBC & BMP specimen pickup (Rm 201-A)', category: 'specimen_pickup', originZone: 'ward_a', destinationZone: 'lab', patientMrn: 'SJ-2041', priority: 'urgent', status: 'queued', batchId: '', savedMeters: 160 },
      { id: 'dsp-seed-2', title: 'Blood culture vial run (Rm 204-B)', category: 'specimen_pickup', originZone: 'ward_a', destinationZone: 'lab', patientMrn: 'SJ-2088', priority: 'routine', status: 'queued', batchId: '', savedMeters: 145 },
      { id: 'dsp-seed-3', title: 'IV therapy pack (Ward A)', category: 'medication_delivery', originZone: 'pharmacy', destinationZone: 'ward_a', patientMrn: 'SJ-2088', priority: 'urgent', status: 'batched', batchId: 'RUN-A201', savedMeters: 280 },
      { id: 'dsp-seed-4', title: 'Portable ultrasound cart to 211-A', category: 'equipment_transfer', originZone: 'imaging', destinationZone: 'ward_b', patientMrn: 'SJ-2119', priority: 'routine', status: 'en_route', batchId: 'RUN-B104', savedMeters: 310 },
    ];
    dispatchSeed.forEach((d) => {
      batch.set(doc(db, 'dispatches', d.id), {
        ...d,
        hospitalId: HOSPITAL_ID,
        assignedToName: d.status === 'queued' ? '' : 'J. Morales',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const roundsSeed = [
      { id: 'rnd-seed-1', patientMrn: 'SJ-2119', bedCode: '211-A', zoneId: 'ward_b', specialty: 'cardiology', mode: 'async_review', summary: 'Review morning 12-lead ECG trace and confirm beta-blocker adjustment before ward walk.', resolutionNote: '', status: 'in_review', savedMeters: 240 },
      { id: 'rnd-seed-2', patientMrn: 'SJ-2041', bedCode: '201-A', zoneId: 'ward_a', specialty: 'lab', mode: 'bedside_draw', summary: 'Isolation patient — dispatch mobile phlebotomist to bedside rather than lab waiting bay.', resolutionNote: '', status: 'requested', savedMeters: 320 },
    ];
    roundsSeed.forEach((r) => {
      batch.set(doc(db, 'remoteRounds', r.id), {
        ...r,
        hospitalId: HOSPITAL_ID,
        requestedByName: staffName.slice(0, 80),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.set(sentinelRef, {
      hospitalId: HOSPITAL_ID,
      seeded: true,
      seededBy: uid,
      seededAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed_v1');
  }
}

export function getZoneCounts(
  patients: PatientRecord[],
  dispatches: DispatchTask[],
  rounds: RemoteRound[],
): Record<ZoneId, { patients: number; pendingOut: number; pendingIn: number; rounds: number }> {
  const counts: Record<ZoneId, { patients: number; pendingOut: number; pendingIn: number; rounds: number }> = {
    ward_a: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    ward_b: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    nurse_hub: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    lab: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    pharmacy: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    imaging: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    outpatient: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
    porter_bay: { patients: 0, pendingOut: 0, pendingIn: 0, rounds: 0 },
  };
  patients.forEach((p) => {
    if (p.careStage !== 'discharged') counts[p.zoneId].patients += 1;
  });
  dispatches.forEach((d) => {
    if (d.status !== 'delivered' && d.status !== 'cancelled') {
      counts[d.originZone].pendingOut += 1;
      counts[d.destinationZone].pendingIn += 1;
    }
  });
  rounds.forEach((r) => {
    if (r.status !== 'resolved' && r.status !== 'cancelled') {
      counts[r.zoneId].rounds += 1;
    }
  });
  return counts;
}

export { collection };
