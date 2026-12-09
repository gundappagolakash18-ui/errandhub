import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthLayout from '../../components/AuthLayout';
import GoogleButton from '../../components/GoogleButton';
import { getErrorMessage } from '../../lib/api';
import { PENDING_PROFILE_KEY, syncUserFromSession } from '../../lib/auth';
import { authRedirectUrl, isSupabaseConfigured, supabase } from '../../lib/supabase';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add the frontend environment variables and try again.');
      return;
    }
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      if (!data.session) throw new Error('No active session was returned. Please try again.');
      const user = await syncUserFromSession(data.session.access_token);
      navigate(`/${user.role}`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to sign in. Check your details and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setMessage('');
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add the frontend environment variables and try again.');
      return;
    }
    setGoogleLoading(true);
    localStorage.removeItem(PENDING_PROFILE_KEY);
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirectUrl, queryParams: { prompt: 'select_account' } },
    });
    if (authError) {
      setError(authError.message);
      setGoogleLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setMessage('');
    if (!email) {
      setError('Enter your email address first, then choose “Forgot password?”.');
      return;
    }
    setResetLoading(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (authError) setError(authError.message);
    else setMessage('Password reset instructions are on their way to your inbox.');
    setResetLoading(false);
  };

  return (
    <AuthLayout
      eyebrow="Welcome to ErrandHub"
      title="Your to-do list, done."
      subtitle="Sign in to book trusted local help or manage your next errand."
    >
      {error && (
        <div className="form-error" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}
      {message && (
        <div className="form-success" role="status">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{message}</p>
        </div>
      )}

      <GoogleButton onClick={handleGoogleLogin} loading={googleLoading} />
      <div className="auth-divider">or use email</div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="field-label">Email address</label>
          <div className="relative">
            <Mail className="field-icon" />
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="input pl-11"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <label htmlFor="password" className="text-sm font-semibold text-primary-950">Password</label>
            <button
              type="button"
              onClick={handlePasswordReset}
              disabled={resetLoading}
              className="text-xs font-semibold text-primary-600 hover:text-primary-800 disabled:opacity-50"
            >
              {resetLoading ? 'Sending…' : 'Forgot password?'}
            </button>
          </div>
          <div className="relative">
            <Lock className="field-icon" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="input px-11"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-primary-700"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading || googleLoading} className="btn btn-primary w-full py-3.5">
          {loading ? 'Signing you in…' : 'Sign in to ErrandHub'}
        </button>
      </form>

      <div className="mt-8 border-t border-slate-200/80 pt-6 text-center">
        <p className="text-sm text-slate-600">New to ErrandHub?</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Link to="/register/customer" className="btn btn-outline px-3">I need help</Link>
          <Link to="/register/worker" className="btn btn-outline px-3">I want to earn</Link>
        </div>
      </div>
    </AuthLayout>
  );
};

export default Login;
