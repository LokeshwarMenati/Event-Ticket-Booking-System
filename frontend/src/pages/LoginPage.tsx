import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, LogIn, ShieldCheck, User as UserIcon } from 'lucide-react';
import { ApiClientError, authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginPage() {
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [showResetPanel, setShowResetPanel] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const performLogin = async (loginEmail: string, loginPassword: string) => {
    setServerError(null);
    try {
      const user = await login(loginEmail, loginPassword);
      showToast(`Welcome back, ${user.name}!`, 'success');
      navigate(user.role === 'ADMIN' ? '/admin' : '/events');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Login failed.';
      setServerError(msg);
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    await performLogin(values.email, values.password);
  };

  const handleDemoLogin = async (email: string, password: string) => {
    setDemoLoading(true);
    try {
      await performLogin(email, password);
    } finally {
      setDemoLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      const res = await authApi.forgotPassword({ email: forgotEmail });
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Request failed.', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetBusy(true);
    try {
      const res = await authApi.resetPassword({ token: resetToken, newPassword });
      showToast(res.message, 'success');
      setShowResetPanel(false);
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Reset failed.', 'error');
    } finally {
      setResetBusy(false);
    }
  };

  const busy = isSubmitting || demoLoading;

  return (
    <div className="max-w-md mx-auto py-10 space-y-5">
      <div className="rounded-3xl border border-slate-800/90 bg-slate-900/80 backdrop-blur-xl p-8 shadow-2xl space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-white">
            Sign in to Eventora
          </h1>
          <p className="text-sm text-slate-400">
            Access upcoming events, bookings, and digital passes.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-white focus:border-indigo-500 focus:outline-none"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-rose-400 mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-slate-300 mb-1.5"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-white focus:border-indigo-500 focus:outline-none"
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-rose-400 mt-1">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 font-semibold text-white inline-flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition"
          >
            <LogIn className="w-4 h-4" />
            {busy ? 'Signing in...' : 'Sign In'}
          </button>

          <div className="text-right">
            <button
              type="button"
              onClick={() => setShowResetPanel((v) => !v)}
              className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
            >
              <KeyRound className="w-3 h-3" />
              {showResetPanel ? 'Hide password reset' : 'Forgot password?'}
            </button>
          </div>
        </form>

        {showResetPanel && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 space-y-4">
            <form onSubmit={handleRequestReset} className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-300">
                1. Request Password Reset
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="Account email"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                >
                  Send
                </button>
              </div>
            </form>

            <form onSubmit={handleConfirmReset} className="space-y-2.5 pt-3 border-t border-slate-800">
              <p className="text-xs font-semibold text-slate-300">
                2. Apply Reset Token
              </p>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resetBusy}
                  className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
          <p className="text-xs font-medium text-slate-400 text-center">
            Quick Demo Accounts (Real PostgreSQL Auth)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('demo@eventora.dev', 'DemoUser123!')}
              className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-950/70 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition"
            >
              <UserIcon className="w-3.5 h-3.5 text-indigo-400" /> Demo User
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDemoLogin('admin@eventora.dev', 'AdminPassword123!')}
              className="px-3 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-medium text-amber-200 inline-flex items-center justify-center gap-1.5 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Demo Admin
            </button>
          </div>
        </div>

        <p className="text-sm text-center text-slate-400">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="text-indigo-400 hover:text-indigo-300 font-medium"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
