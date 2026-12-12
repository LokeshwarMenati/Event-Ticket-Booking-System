import { useState } from 'react';
import { Save } from 'lucide-react';
import { ApiClientError, authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.updateMe({ name });
      await refreshProfile();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Update failed.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-6 pb-12">
      <h1 className="font-display text-3xl font-bold text-white">Profile</h1>
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 space-y-4"
      >
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">
            Email
          </label>
          <input
            type="email"
            value={user.email}
            disabled
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-400"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1">
            Account Role
          </label>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            {user.role}
          </span>
        </div>
        <div>
          <label
            htmlFor="profile-name"
            className="block text-xs font-medium text-slate-300 mb-1"
          >
            Display Name
          </label>
          <input
            id="profile-name"
            type="text"
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            required
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
