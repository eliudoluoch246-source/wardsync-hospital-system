import { useState } from 'react';
import { LogOut, Save, Shield } from 'lucide-react';
import {
  Department,
  ROLE_LABELS,
  StaffPublic,
  StaffRole,
  UserAccount,
  ZONE_LIST,
  ZONE_META,
  ZoneId,
} from '../types/hospital';
import { getDepartmentById, HOSPITAL_DEPARTMENTS } from '../data/departments';

interface SettingsViewProps {
  account: UserAccount;
  staffProfile: StaffPublic;
  roster: StaffPublic[];
  isAdmin: boolean;
  onUpdateOwnProfile: (displayName: string, department: Department, shiftZone: ZoneId) => Promise<void>;
  onAdminUpdateRole: (uid: string, role: StaffRole, department: Department, shiftZone: ZoneId) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  account,
  staffProfile,
  roster,
  isAdmin,
  onUpdateOwnProfile,
  onAdminUpdateRole,
  onSignOut,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(staffProfile.displayName);
  const [department, setDepartment] = useState<Department>(staffProfile.department);
  const [shiftZone, setShiftZone] = useState<ZoneId>(staffProfile.shiftZone);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMessage(null);
    try {
      await onUpdateOwnProfile(displayName, department, shiftZone);
      setSavedMessage('Profile updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14212B]">
            Staff & workspace settings
          </h1>
          <p className="text-sm text-[#52606D] mt-1">
            Manage your assigned wing, view the hospital staff roster, and configure role access.
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#14212B] bg-white border border-[#E2E8EC] hover:bg-[#F7F9FA] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Personal Profile Card */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#E2E8EC] rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8EC]">
          <div>
            <h2 className="text-base font-semibold text-[#14212B]">Your shift profile</h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              {account.email} · {ROLE_LABELS[staffProfile.role]}
            </p>
          </div>
          {isAdmin && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6A6E]">
              <Shield className="w-3.5 h-3.5" />
              Operations lead privileges
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#52606D] mb-1">Display name</label>
            <input
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg focus:outline-none focus:border-[#0F6A6E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52606D] mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as Department)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
            >
              <option value="command">Command Hub</option>
              {HOSPITAL_DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.floor})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52606D] mb-1">Shift zone</label>
            <select
              value={shiftZone}
              onChange={(e) => setShiftZone(e.target.value as ZoneId)}
              className="w-full px-3 py-2 text-sm border border-[#E2E8EC] rounded-lg bg-white focus:outline-none focus:border-[#0F6A6E]"
            >
              {ZONE_LIST.map((z) => (
                <option key={z} value={z}>
                  {ZONE_META[z].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save profile'}</span>
          </button>
          {savedMessage && <span className="text-xs text-[#1E754E]">{savedMessage}</span>}
        </div>
      </form>

      {/* Non-PII Hospital Staff Roster */}
      <div className="bg-white border border-[#E2E8EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8EC]">
          <h2 className="text-base font-semibold text-[#14212B]">Active staff roster</h2>
          <p className="text-xs text-[#52606D] mt-0.5">
            Personal emails remain isolated in private accounts and are never shared in the roster.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8EC] text-xs font-medium text-[#52606D] bg-[#F7F9FA]">
                <th className="py-2.5 px-6 whitespace-nowrap">Name</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Role</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Department</th>
                <th className="py-2.5 px-6 whitespace-nowrap">Assigned zone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8EC] text-sm">
              {roster.map((member) => (
                <tr key={member.uid}>
                  <td className="py-3 px-6 font-medium text-[#14212B]">
                    {member.displayName}
                    {member.uid === account.uid && (
                      <span className="text-xs text-[#52606D] font-normal ml-2">(You)</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {isAdmin ? (
                      <select
                        value={member.role}
                        disabled={busyUid === member.uid}
                        onChange={async (e) => {
                          setBusyUid(member.uid);
                          try {
                            await onAdminUpdateRole(
                              member.uid,
                              e.target.value as StaffRole,
                              member.department,
                              member.shiftZone,
                            );
                          } finally {
                            setBusyUid(null);
                          }
                        }}
                        className="text-xs border border-[#E2E8EC] rounded px-2 py-1 bg-white text-[#14212B]"
                      >
                        {Object.entries(ROLE_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[#52606D]">{ROLE_LABELS[member.role]}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[#52606D]">
                    {member.department === 'command'
                      ? 'Command Hub'
                      : getDepartmentById(member.department).shortName}
                  </td>
                  <td className="py-3 px-6 text-[#52606D]">
                    {ZONE_META[member.shiftZone].shortLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
