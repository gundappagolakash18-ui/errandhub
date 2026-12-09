import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, Lock } from 'lucide-react';
import AuthLayout from '../../components/AuthLayout';
import { getErrorMessage } from '../../lib/api';
import { syncUserFromSession } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

const ResetPassword = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [checkingLink, setCheckingLink] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const verifyRecoverySession = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const urlError =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');
        if (urlError) {
          throw new Error(urlError);
        }

        let { data: { session } } = await supabase.auth.getSession();
        const code = searchParams.get('code');
        if (!session && code) {
          const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
          session = data.session;
        }
        if (!session) {
          throw new Error('This password reset link is invalid or has expired. Please request a new one.');
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, 'Unable to verify your reset link. Request a new password reset email.'));
        }
      } finally {
        if (active) setCheckingLink(false);
      }
    };
    void verifyRecoverySession();
    return () => { active = false; };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        const user = await syncUserFromSession(data.session.access_token);
        navigate(`/${user.role}`, { replace: true });
      } else {
        setMessage('Your password has been updated. You can now sign in.');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to update your password. Request a new reset link.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Account recovery"
      title="Set a new password."
      subtitle="Choose a strong password you don’t use on other websites."
    >
      {error && <div className="form-error" role="alert"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><p>{error}</p></div>}
      {message && <div className="form-success" role="status"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" /><p>{message}</p></div>}
      {checkingLink ? (
        <div className="flex items-center gap-4 rounded-2xl border border-primary-100 bg-primary-50/70 p-5 text-sm font-semibold text-primary-800" role="status">
          <Loader2 className="h-6 w-6 animate-spin" />
          Verifying your recovery link…
        </div>
      ) : !message && !error ? (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="new-password" className="field-label">New password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="input pl-11" placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <div>
            <label htmlFor="confirm-new-password" className="field-label">Confirm new password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="confirm-new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="input pl-11" placeholder="Repeat your new password" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary w-full py-3.5">{loading ? 'Updating password…' : 'Update password'}</button>
        </form>
      ) : null}
      {(message || error) && <Link to="/login" className="btn btn-primary w-full py-3.5">Continue to sign in</Link>}
    </AuthLayout>
  );
};

export default ResetPassword;
