import { useState } from 'react';
import { CheckCircle2, MailCheck, Save, ShieldAlert } from 'lucide-react';
import { ApiClientError, authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [verifyToken, setVerifyToken] = useState('');
  const [verifying, setVerifying] = useState(false);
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

  const handleRequestVerification = async () => {
    setVerifying(true);
    try {
      const res = await authApi.requestEmailVerification();
      showToast(res.message, 'info');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Request failed.',
        'error'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    try {
      const res = await authApi.verifyEmail({ token: verifyToken });
      await refreshProfile();
      setVerifyToken('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Verification failed.',
        'error'
      );
    } finally {
      setVerifying(false);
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
          <div className="flex items-center gap-2">
            <input
              type="email"
              value={user.email}
              disabled
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-400"
            />
            {user.emailVerified ? (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified
              </span>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" /> Unverified
              </span>
            )}
          </div>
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

      {!user.emailVerified && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <MailCheck className="w-4 h-4 text-indigo-400" /> Email Verification
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Request a verification token or submit your code below.
              </p>
            </div>
            <button
              type="button"
              disabled={verifying}
              onClick={handleRequestVerification}
              className="px-3.5 py-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-semibold text-indigo-300 shrink-0"
            >
              Request Token
            </button>
          </div>
          <form onSubmit={handleConfirmVerification} className="flex gap-2">
            <input
              type="text"
              required
              value={verifyToken}
              onChange={(e) => setVerifyToken(e.target.value)}
              placeholder="Paste email verification token..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={verifying}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
            >
              Verify Email
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
