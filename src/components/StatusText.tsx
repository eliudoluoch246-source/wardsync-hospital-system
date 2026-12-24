import {
  CareStage,
  DispatchPriority,
  DispatchStatus,
  DoctorAvailability,
  MpesaStatus,
  RoundStatus,
  TransmissionStatus,
} from '../types/hospital';

export function DispatchStatusText({ status }: { status: DispatchStatus }) {
  const map: Record<DispatchStatus, { label: string; color: string }> = {
    queued: { label: 'Queued', color: 'text-[#A16207]' },
    batched: { label: 'Batched', color: 'text-[#0F6A6E]' },
    en_route: { label: 'En route', color: 'text-[#1D4ED8]' },
    delivered: { label: 'Delivered', color: 'text-[#1E754E]' },
    cancelled: { label: 'Cancelled', color: 'text-[#64748B]' },
  };
  const info = map[status];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function PriorityText({ priority }: { priority: DispatchPriority }) {
  const map: Record<DispatchPriority, { label: string; color: string }> = {
    routine: { label: 'Routine', color: 'text-[#52606D]' },
    urgent: { label: 'Urgent', color: 'text-[#A16207] font-medium' },
    stat: { label: 'Stat', color: 'text-[#B91C1C] font-semibold' },
  };
  const info = map[priority];
  return <span className={`whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function RoundStatusText({ status }: { status: RoundStatus }) {
  const map: Record<RoundStatus, { label: string; color: string }> = {
    requested: { label: 'Requested', color: 'text-[#A16207]' },
    in_review: { label: 'In review', color: 'text-[#0F6A6E]' },
    resolved: { label: 'Resolved', color: 'text-[#1E754E]' },
    cancelled: { label: 'Cancelled', color: 'text-[#64748B]' },
  };
  const info = map[status];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function CareStageText({ stage }: { stage: CareStage }) {
  const map: Record<CareStage, { label: string; color: string }> = {
    stable: { label: 'Stable', color: 'text-[#1E754E]' },
    awaiting_lab: { label: 'Awaiting lab', color: 'text-[#A16207]' },
    awaiting_meds: { label: 'Awaiting meds', color: 'text-[#0F6A6E]' },
    awaiting_review: { label: 'Awaiting review', color: 'text-[#1D4ED8]' },
    ready_discharge: { label: 'Ready discharge', color: 'text-[#1E754E]' },
    discharged: { label: 'Discharged', color: 'text-[#64748B]' },
  };
  const info = map[stage];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function DoctorAvailabilityText({ status }: { status: DoctorAvailability }) {
  const map: Record<DoctorAvailability, { label: string; color: string }> = {
    available: { label: 'Available', color: 'text-[#1E754E]' },
    in_round: { label: 'In round', color: 'text-[#0F6A6E]' },
    on_call: { label: 'On call', color: 'text-[#A16207]' },
    off_duty: { label: 'Off duty', color: 'text-[#64748B]' },
  };
  const info = map[status];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function TransmissionStatusText({ status }: { status: TransmissionStatus }) {
  const map: Record<TransmissionStatus, { label: string; color: string }> = {
    sent: { label: 'Transmitted', color: 'text-[#A16207]' },
    received: { label: 'Received', color: 'text-[#0F6A6E]' },
    reviewed: { label: 'Reviewed', color: 'text-[#1E754E]' },
    returned: { label: 'Returned', color: 'text-[#B91C1C]' },
  };
  const info = map[status];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

export function MpesaStatusText({ status }: { status: MpesaStatus }) {
  const map: Record<MpesaStatus, { label: string; color: string }> = {
    pending: { label: 'Pending STK', color: 'text-[#A16207]' },
    confirmed: { label: 'Confirmed', color: 'text-[#1E754E]' },
    failed: { label: 'Failed', color: 'text-[#B91C1C]' },
    cancelled: { label: 'Cancelled', color: 'text-[#64748B]' },
  };
  const info = map[status];
  return <span className={`font-medium whitespace-nowrap ${info.color}`}>{info.label}</span>;
}
