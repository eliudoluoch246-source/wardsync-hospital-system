import { z } from 'zod';

export const HOSPITAL_ID = 'st-jude-l2';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'eliudoluoch246@gmail.com';

export type StaffRole = 'admin' | 'doctor' | 'nurse' | 'porter' | 'pharmacist' | 'lab_tech';
export type Department = string;
export type ZoneId =
  | 'ward_a'
  | 'ward_b'
  | 'nurse_hub'
  | 'lab'
  | 'pharmacy'
  | 'imaging'
  | 'outpatient'
  | 'porter_bay';

export type Gender = 'female' | 'male' | 'other' | 'unspecified';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown';
export type MobilityLevel = 'bedbound' | 'assisted' | 'ambulatory';
export type CareStage =
  | 'stable'
  | 'awaiting_lab'
  | 'awaiting_meds'
  | 'awaiting_review'
  | 'ready_discharge'
  | 'discharged';

export type DoctorAvailability = 'available' | 'in_round' | 'on_call' | 'off_duty';

export type TransmissionRecordType =
  | 'referral'
  | 'lab_order'
  | 'imaging_request'
  | 'pharmacy_rx'
  | 'handover'
  | 'discharge_summary';
export type TransmissionStatus = 'sent' | 'received' | 'reviewed' | 'returned';

export type NotificationCategory =
  | 'patient'
  | 'transmission'
  | 'dispatch'
  | 'round'
  | 'mpesa'
  | 'doctor'
  | 'system';
export type NotificationSeverity = 'info' | 'warning' | 'urgent' | 'success';

export type MpesaStatus = 'pending' | 'confirmed' | 'failed' | 'cancelled';
export type MpesaMode = 'live' | 'sandbox_preview';

export type DispatchCategory =
  | 'specimen_pickup'
  | 'medication_delivery'
  | 'equipment_transfer'
  | 'patient_escort'
  | 'imaging_transport';
export type DispatchPriority = 'routine' | 'urgent' | 'stat';
export type DispatchStatus = 'queued' | 'batched' | 'en_route' | 'delivered' | 'cancelled';

export type RoundSpecialty =
  | 'internal_med'
  | 'cardiology'
  | 'pharmacy'
  | 'radiology'
  | 'lab'
  | 'nursing';
export type RoundMode = 'bedside_video' | 'async_review' | 'digital_rx' | 'bedside_draw';
export type RoundStatus = 'requested' | 'in_review' | 'resolved' | 'cancelled';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: StaffRole;
  department: Department;
  hospitalId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StaffPublic {
  uid: string;
  displayName: string;
  role: StaffRole;
  department: Department;
  shiftZone: ZoneId;
  hospitalId: string;
  updatedAt: unknown;
}

export interface PatientRecord {
  id: string;
  hospitalId: string;
  mrnCode: string;
  displayLabel: string;
  dateOfBirth?: string;
  gender?: Gender;
  bloodGroup?: BloodGroup;
  departmentId?: string;
  assignedDoctorName?: string;
  allergies?: string;
  diagnosis?: string;
  photoUrl?: string;
  bedCode: string;
  zoneId: ZoneId;
  mobilityLevel: MobilityLevel;
  isolationRequired: boolean;
  careStage: CareStage;
  nextAction: string;
  assignedNurseName: string;
  savedMeters: number;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DoctorProfile {
  id: string;
  hospitalId: string;
  fullName: string;
  specialty: string;
  departmentId: string;
  licenseNo: string;
  zoneId: ZoneId;
  extension: string;
  availability: DoctorAvailability;
  photoUrl: string;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ElectronicTransmission {
  id: string;
  hospitalId: string;
  patientMrn: string;
  patientName: string;
  fromDepartment: string;
  toDepartment: string;
  targetDoctorName: string;
  recordType: TransmissionRecordType;
  urgency: DispatchPriority;
  clinicalSummary: string;
  vitalsSnapshot: string;
  status: TransmissionStatus;
  sentByName: string;
  savedMeters: number;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface HospitalNotification {
  id: string;
  hospitalId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  departmentId: string;
  read: boolean;
  createdBy: string;
  createdAt: unknown;
}

export interface MpesaPayment {
  id: string;
  hospitalId: string;
  patientMrn: string;
  patientName: string;
  departmentId: string;
  serviceType: string;
  phoneNumber: string;
  amountKes: number;
  checkoutRequestId: string;
  mpesaReceipt: string;
  mode: MpesaMode;
  status: MpesaStatus;
  initiatedByName: string;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DispatchTask {
  id: string;
  hospitalId: string;
  title: string;
  category: DispatchCategory;
  originZone: ZoneId;
  destinationZone: ZoneId;
  patientMrn: string;
  priority: DispatchPriority;
  status: DispatchStatus;
  batchId: string;
  assignedToName: string;
  savedMeters: number;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface RemoteRound {
  id: string;
  hospitalId: string;
  patientMrn: string;
  bedCode: string;
  zoneId: ZoneId;
  specialty: RoundSpecialty;
  mode: RoundMode;
  summary: string;
  resolutionNote: string;
  status: RoundStatus;
  requestedByName: string;
  savedMeters: number;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MRN_REGEX = /^[A-Z0-9-]+$/;
export const BED_REGEX = /^[A-Za-z0-9-]+$/;
export const KENYA_PHONE_REGEX = /^254[17][0-9]{8}$/;

export const ZONE_META: Record<
  ZoneId,
  {
    label: string;
    shortLabel: string;
    wing: string;
    rooms: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }
> = {
  ward_a: { label: 'Ward A (North)', shortLabel: 'Ward A', wing: 'North Wing', rooms: 'Rooms 201–208', x: 40, y: 44, w: 230, h: 132 },
  nurse_hub: { label: 'Central Nurse Hub', shortLabel: 'Nurse Hub', wing: 'Core', rooms: 'Station 2C', x: 315, y: 44, w: 190, h: 132 },
  ward_b: { label: 'Ward B (East)', shortLabel: 'Ward B', wing: 'East Wing', rooms: 'Rooms 209–216', x: 550, y: 44, w: 230, h: 132 },
  lab: { label: 'Diagnostic Lab', shortLabel: 'Lab', wing: 'South-West', rooms: 'Bench 1–6', x: 40, y: 256, w: 170, h: 120 },
  pharmacy: { label: 'Central Pharmacy', shortLabel: 'Pharmacy', wing: 'South Core', rooms: 'Dispensary 2P', x: 235, y: 256, w: 170, h: 120 },
  imaging: { label: 'Imaging Suite', shortLabel: 'Imaging', wing: 'South Core', rooms: 'CT / X-Ray', x: 430, y: 256, w: 165, h: 120 },
  outpatient: { label: 'Outpatient Pod', shortLabel: 'Outpatient', wing: 'South-East', rooms: 'Bays OP-1–4', x: 620, y: 256, w: 160, h: 120 },
  porter_bay: { label: 'Porter Station', shortLabel: 'Porter Bay', wing: 'West Core', rooms: 'Cart Lift 2', x: 315, y: 192, w: 190, h: 48 },
};

export const ZONE_LIST: ZoneId[] = [
  'ward_a',
  'ward_b',
  'nurse_hub',
  'lab',
  'pharmacy',
  'imaging',
  'outpatient',
  'porter_bay',
];

export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: 'Operations Lead',
  doctor: 'Physician',
  nurse: 'Ward Nurse',
  porter: 'Porter / Courier',
  pharmacist: 'Pharmacist',
  lab_tech: 'Lab Technician',
};

export const DEPT_LABELS: Record<string, string> = {
  command: 'Command Hub',
  ward_a: 'Ward A',
  ward_b: 'Ward B',
  lab: 'Diagnostics Lab',
  pharmacy: 'Pharmacy',
  imaging: 'Imaging',
  outpatient: 'Outpatient',
  logistics: 'Logistics',
};

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  unspecified: 'Prefer not to say',
};

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'];

export const CARE_STAGE_LABELS: Record<CareStage, string> = {
  stable: 'Stable',
  awaiting_lab: 'Awaiting Lab',
  awaiting_meds: 'Awaiting Meds',
  awaiting_review: 'Awaiting Review',
  ready_discharge: 'Ready for Discharge',
  discharged: 'Discharged',
};

export const MOBILITY_LABELS: Record<MobilityLevel, string> = {
  bedbound: 'Bedbound',
  assisted: 'Assisted',
  ambulatory: 'Ambulatory',
};

export const DOCTOR_AVAILABILITY_LABELS: Record<DoctorAvailability, string> = {
  available: 'Available',
  in_round: 'In round',
  on_call: 'On call',
  off_duty: 'Off duty',
};

export const TRANSMISSION_TYPE_LABELS: Record<TransmissionRecordType, string> = {
  referral: 'Specialist Referral',
  lab_order: 'Electronic Lab Order',
  imaging_request: 'Imaging Request',
  pharmacy_rx: 'Digital Prescription',
  handover: 'Shift Handover',
  discharge_summary: 'Discharge Summary',
};

export const TRANSMISSION_STATUS_LABELS: Record<TransmissionStatus, string> = {
  sent: 'Transmitted',
  received: 'Received',
  reviewed: 'Reviewed',
  returned: 'Returned',
};

export const MPESA_STATUS_LABELS: Record<MpesaStatus, string> = {
  pending: 'Pending STK',
  confirmed: 'Confirmed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export const DISPATCH_CATEGORY_LABELS: Record<DispatchCategory, string> = {
  specimen_pickup: 'Specimen Pickup',
  medication_delivery: 'Medication Delivery',
  equipment_transfer: 'Equipment Transfer',
  patient_escort: 'Patient Escort',
  imaging_transport: 'Imaging Transport',
};

export const DISPATCH_STATUS_LABELS: Record<DispatchStatus, string> = {
  queued: 'Queued',
  batched: 'Batched',
  en_route: 'En Route',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const PRIORITY_LABELS: Record<DispatchPriority, string> = {
  routine: 'Routine',
  urgent: 'Urgent',
  stat: 'Stat',
};

export const ROUND_SPECIALTY_LABELS: Record<RoundSpecialty, string> = {
  internal_med: 'Internal Medicine',
  cardiology: 'Cardiology',
  pharmacy: 'Clinical Pharmacy',
  radiology: 'Radiology',
  lab: 'Pathology / Lab',
  nursing: 'Charge Nursing',
};

export const ROUND_MODE_LABELS: Record<RoundMode, string> = {
  bedside_video: 'Bedside Video',
  async_review: 'Async Chart Review',
  digital_rx: 'Digital Rx Consult',
  bedside_draw: 'Mobile Bedside Draw',
};

export const ROUND_STATUS_LABELS: Record<RoundStatus, string> = {
  requested: 'Requested',
  in_review: 'In Review',
  resolved: 'Resolved',
  cancelled: 'Cancelled',
};

export function estimateCorridorMeters(origin: ZoneId, destination: ZoneId): number {
  if (origin === destination) return 25;
  const a = ZONE_META[origin];
  const b = ZONE_META[destination];
  const dx = Math.abs(a.x + a.w / 2 - (b.x + b.w / 2));
  const dy = Math.abs(a.y + a.h / 2 - (b.y + b.h / 2));
  return Math.max(45, Math.round((dx + dy) * 0.42));
}

export const patientInputSchema = z.object({
  mrnCode: z.string().trim().min(3).max(32).regex(MRN_REGEX, 'Use uppercase letters, numbers, and hyphens only'),
  displayLabel: z.string().trim().min(2).max(80),
  dateOfBirth: z.string().trim().max(20),
  gender: z.enum(['female', 'male', 'other', 'unspecified']),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown']),
  departmentId: z.string().trim().min(2).max(64),
  assignedDoctorName: z.string().trim().max(80),
  allergies: z.string().trim().max(180),
  diagnosis: z.string().trim().max(200),
  photoUrl: z.string().max(95000),
  bedCode: z.string().trim().min(2).max(20).regex(BED_REGEX, 'Use letters, numbers, and hyphens only'),
  zoneId: z.enum(['ward_a', 'ward_b', 'nurse_hub', 'lab', 'pharmacy', 'imaging', 'outpatient', 'porter_bay']),
  mobilityLevel: z.enum(['bedbound', 'assisted', 'ambulatory']),
  isolationRequired: z.boolean(),
  careStage: z.enum(['stable', 'awaiting_lab', 'awaiting_meds', 'awaiting_review', 'ready_discharge', 'discharged']),
  nextAction: z.string().trim().max(140),
  assignedNurseName: z.string().trim().max(80),
});

export const doctorInputSchema = z.object({
  fullName: z.string().trim().min(3).max(80),
  specialty: z.string().trim().min(2).max(80),
  departmentId: z.string().trim().min(2).max(64),
  licenseNo: z.string().trim().min(3).max(40),
  zoneId: z.enum(['ward_a', 'ward_b', 'nurse_hub', 'lab', 'pharmacy', 'imaging', 'outpatient', 'porter_bay']),
  extension: z.string().trim().max(24),
  availability: z.enum(['available', 'in_round', 'on_call', 'off_duty']),
  photoUrl: z.string().max(95000),
});

export const transmissionInputSchema = z.object({
  patientMrn: z.string().trim().min(3).max(32).regex(MRN_REGEX, 'Use uppercase letters, numbers, and hyphens only'),
  patientName: z.string().trim().min(2).max(80),
  fromDepartment: z.string().trim().min(2).max(64),
  toDepartment: z.string().trim().min(2).max(64),
  targetDoctorName: z.string().trim().max(80),
  recordType: z.enum(['referral', 'lab_order', 'imaging_request', 'pharmacy_rx', 'handover', 'discharge_summary']),
  urgency: z.enum(['routine', 'urgent', 'stat']),
  clinicalSummary: z.string().trim().min(4).max(400),
  vitalsSnapshot: z.string().trim().max(140),
});

export const dispatchInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  category: z.enum(['specimen_pickup', 'medication_delivery', 'equipment_transfer', 'patient_escort', 'imaging_transport']),
  originZone: z.enum(['ward_a', 'ward_b', 'nurse_hub', 'lab', 'pharmacy', 'imaging', 'outpatient', 'porter_bay']),
  destinationZone: z.enum(['ward_a', 'ward_b', 'nurse_hub', 'lab', 'pharmacy', 'imaging', 'outpatient', 'porter_bay']),
  patientMrn: z.string().trim().max(32),
  priority: z.enum(['routine', 'urgent', 'stat']),
});

export const remoteRoundInputSchema = z.object({
  patientMrn: z.string().trim().min(3).max(32).regex(MRN_REGEX, 'Use uppercase letters, numbers, and hyphens only'),
  bedCode: z.string().trim().min(2).max(20).regex(BED_REGEX, 'Use letters, numbers, and hyphens only'),
  zoneId: z.enum(['ward_a', 'ward_b', 'nurse_hub', 'lab', 'pharmacy', 'imaging', 'outpatient', 'porter_bay']),
  specialty: z.enum(['internal_med', 'cardiology', 'pharmacy', 'radiology', 'lab', 'nursing']),
  mode: z.enum(['bedside_video', 'async_review', 'digital_rx', 'bedside_draw']),
  summary: z.string().trim().min(4).max(280),
});

export function normalizeKenyaPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return null;
}

export function makeDocId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}-${stamp}-${random}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount).toLocaleString('en-KE')}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (value instanceof Date) {
    return value.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return '—';
}
