import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { formatDateTime } from '../utils/format';

export function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } =
    useNotifications();
  const navigate = useNavigate();

  const handleOpen = async (id: string, linkUrl?: string | null) => {
    await markAsRead(id);
    if (linkUrl) navigate(linkUrl);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Notification Center
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Booking confirmations, cancellations, restock alerts, and offers.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" /> Mark All Read ({unreadCount})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center space-y-2">
          <Bell className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-white font-semibold">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n.id, n.linkUrl)}
              className={`w-full text-left rounded-2xl border p-4 transition ${
                n.isRead
                  ? 'border-slate-800 bg-slate-900/50 opacity-75 hover:opacity-100'
                  : 'border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/15'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-white text-sm">
                  {n.title}
                </span>
                <span className="text-xs text-slate-400">
                  {formatDateTime(n.createdAt)}
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-1">{n.message}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
