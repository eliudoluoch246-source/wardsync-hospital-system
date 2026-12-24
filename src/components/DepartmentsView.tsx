import { useMemo, useState } from 'react';
import { Search, Send, UserPlus } from 'lucide-react';
import {
  DEPARTMENT_DIVISIONS,
  DepartmentDivision,
  HOSPITAL_DEPARTMENTS,
} from '../data/departments';
import { DoctorProfile, ElectronicTransmission, PatientRecord } from '../types/hospital';

interface DepartmentsViewProps {
  patients: PatientRecord[];
  doctors: DoctorProfile[];
  transmissions: ElectronicTransmission[];
  onTransmitToDepartment: (departmentId: string) => void;
  onGoToDoctors: () => void;
}

export function DepartmentsView({
  patients,
  doctors,
  transmissions,
  onTransmitToDepartment,
  onGoToDoctors,
}: DepartmentsViewProps) {
  const [divisionFilter, setDivisionFilter] = useState<'all' | DepartmentDivision>('all');
  const [search, setSearch] = useState('');

  const statsMap = useMemo(() => {
    const map = new Map<string, { patients: number; doctors: number; incomingTx: number }>();
    HOSPITAL_DEPARTMENTS.forEach((d) => map.set(d.id, { patients: 0, doctors: 0, incomingTx: 0 }));

    patients.forEach((p) => {
      if (p.careStage !== 'discharged' && p.departmentId && map.has(p.departmentId)) {
        map.get(p.departmentId)!.patients += 1;
      }
    });
    doctors.forEach((doc) => {
      if (map.has(doc.departmentId)) map.get(doc.departmentId)!.doctors += 1;
    });
    transmissions.forEach((t) => {
      if (t.status !== 'reviewed' && map.has(t.toDepartment)) {
        map.get(t.toDepartment)!.incomingTx += 1;
      }
    });
    return map;
  }, [patients, doctors, transmissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HOSPITAL_DEPARTMENTS.filter((d) => {
      if (divisionFilter !== 'all' && d.division !== divisionFilter) return false;
      if (q) {
        return (
          d.name.toLowerCase().includes(q) ||
          d.division.toLowerCase().includes(q) ||
          d.floor.toLowerCase().includes(q) ||
          d.extension.includes(q)
        );
      }
      return true;
    });
  }, [divisionFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Hospital departments ({HOSPITAL_DEPARTMENTS.length})
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            All clinical, diagnostic, surgical, maternal, and outpatient departments connected for paperless electronic record exchange.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToDoctors}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#14212B] bg-white border border-[#E2E8EC] hover:bg-[#F7F9FA] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>Manage doctors</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl p-4 space-y-3">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 36 departments by name, floor, or ext."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDivisionFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              divisionFilter === 'all'
                ? 'bg-[#0F6A6E] text-white'
                : 'bg-[#F7F9FA] text-[#52606D] hover:text-[#14212B] border border-[#E2E8EC]'
            }`}
          >
            All ({HOSPITAL_DEPARTMENTS.length})
          </button>
          {DEPARTMENT_DIVISIONS.map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => setDivisionFilter(div)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                divisionFilter === div
                  ? 'bg-[#0F6A6E] text-white'
                  : 'bg-[#F7F9FA] text-[#52606D] hover:text-[#14212B] border border-[#E2E8EC]'
              }`}
            >
              {div}
            </button>
          ))}
        </div>
      </div>

      {/* Department Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((dept) => {
          const stats = statsMap.get(dept.id) ?? { patients: 0, doctors: 0, incomingTx: 0 };
          return (
            <div
              key={dept.id}
              className="bg-white border border-[#E2E8EC] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#C6DFDF] transition-colors"
            >
              <div>
                <p className="text-xs text-[#52606D] mb-1">
                  {dept.division} · {dept.floor} · Ext. <span className="font-mono">{dept.extension}</span>
                </p>
                <h2 className="text-base font-semibold text-[#14212B]">{dept.name}</h2>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#E2E8EC] gap-3">
                <div className="text-xs font-mono tabular-nums text-[#52606D] flex items-center gap-2">
                  <span>{stats.patients} pt</span>
                  <span aria-hidden="true">·</span>
                  <span>{stats.doctors} dr</span>
                  <span aria-hidden="true">·</span>
                  <span className={stats.incomingTx > 0 ? 'text-[#0F6A6E] font-semibold' : ''}>
                    {stats.incomingTx} inbox
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onTransmitToDepartment(dept.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F6A6E] bg-[#EAF3F3] hover:bg-[#dceaea] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Transmit</span>
                </button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 bg-white border border-[#E2E8EC] rounded-xl p-12 text-center text-sm text-[#52606D]">
            No departments match your search.
          </div>
        )}
      </div>
    </div>
  );
}
