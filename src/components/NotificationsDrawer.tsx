import { useState } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { formatTimestamp, HospitalNotification } from '../types/hospital';
import { getDepartmentById } from '../data/departments';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: HospitalNotification[];
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

export function NotificationsDrawer({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
}: NotificationsDrawerProps) {
  const [desktopPerm, setDesktopPerm] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleEnableDesktop = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setDesktopPerm(perm);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14212B]/35 flex justify-end">
      <div className="bg-white w-full max-w-md h-full border-l border-[#E2E8EC] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E2E8EC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0F6A6E]" />
            <h2 className="text-base font-semibold text-[#14212B]">
              Notifications ({unreadCount} unread)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#52606D] hover:text-[#14212B]"
            aria-label="Close notifications"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-[#F7F9FA] border-b border-[#E2E8EC] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={() => void onMarkAllRead()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6A6E] disabled:opacity-40 hover:underline"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>
          {desktopPerm !== 'granted' && desktopPerm !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void handleEnableDesktop()}
              className="text-xs font-medium text-[#14212B] bg-white border border-[#E2E8EC] px-2.5 py-1 rounded-md hover:bg-[#EAF3F3]"
            >
              Enable desktop alerts
            </button>
          )}
          {desktopPerm === 'granted' && (
            <span className="text-xs text-[#1E754E]">Desktop alerts enabled</span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8EC]">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (!n.read) void onMarkRead(n.id);
              }}
              className={`w-full text-left px-6 py-4 transition-colors hover:bg-[#F7F9FA] ${
                n.read ? 'bg-white' : 'bg-[#EAF3F3]/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className={`text-sm ${n.read ? 'text-[#52606D]' : 'font-semibold text-[#14212B]'}`}>
                  {n.title}
                </p>
                <span className="text-[11px] font-mono tabular-nums text-[#52606D] shrink-0">
                  {formatTimestamp(n.createdAt)}
                </span>
              </div>
              <p className="text-xs text-[#52606D] mt-1 leading-relaxed">{n.message}</p>
              <p className="text-[11px] text-[#0F6A6E] mt-1.5">
                {n.category.toUpperCase()}
                {n.departmentId ? ` · ${getDepartmentById(n.departmentId).shortName}` : ''}
                {!n.read ? ' · Unread' : ''}
              </p>
            </button>
          ))}
          {notifications.length === 0 && (
            <div className="p-12 text-center text-sm text-[#52606D]">
              No notifications yet. Activity alerts from patients, transmissions, doctors, and M-Pesa will appear here in real time.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
