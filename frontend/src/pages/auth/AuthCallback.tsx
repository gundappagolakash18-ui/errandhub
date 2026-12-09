import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import AuthLayout from '../../components/AuthLayout';
import { getErrorMessage } from '../../lib/api';
import { PENDING_PROFILE_KEY, syncUserFromSession } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

const AuthCallback = () => {
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const finishAuthentication = async () => {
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
        if (!session) throw new Error('The sign-in link is invalid or has expired. Please try again.');

        const pendingProfile = localStorage.getItem(PENDING_PROFILE_KEY);
        if (pendingProfile) {
          const rawMetadata = JSON.parse(pendingProfile) as Record<string, unknown>;
          const metadata = Object.fromEntries(
            Object.entries(rawMetadata).filter(([, value]) =>
              value !== undefined && value !== null && String(value).trim() !== ''
            )
          );
          if (Object.keys(metadata).length > 0) {
            const { error: updateError } = await supabase.auth.updateUser({ data: metadata });
            if (updateError) throw updateError;
          }
        }

        const user = await syncUserFromSession(session.access_token);
        localStorage.removeItem(PENDING_PROFILE_KEY);
        window.history.replaceState({}, '', '/auth/callback');
        if (active) navigate(`/${user.role}`, { replace: true });
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'We could not finish signing you in.'));
      }
    };
    void finishAuthentication();
    return () => { active = false; };
  }, [navigate]);

  return (
    <AuthLayout
      eyebrow="Secure account access"
      title={error ? 'Let’s try that again.' : 'Getting everything ready.'}
      subtitle={error ? 'Your sign-in could not be completed, but you can return and retry safely.' : 'We’re verifying your session and preparing your ErrandHub workspace.'}
    >
      {error ? (
        <div>
          <div className="form-error" role="alert">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
          <Link to="/login" className="btn btn-primary w-full py-3.5">Return to sign in</Link>
        </div>
      ) : (
        <div className="flex items-center gap-4 rounded-2xl border border-primary-100 bg-primary-50/70 p-5 text-sm font-semibold text-primary-800" role="status">
          <Loader2 className="h-6 w-6 animate-spin" />
          Confirming your account…
        </div>
      )}
    </AuthLayout>
  );
};

export default AuthCallback;
