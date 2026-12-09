import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Mail, MailCheck, Phone, User } from 'lucide-react';
import AuthLayout from '../../components/AuthLayout';
import GoogleButton from '../../components/GoogleButton';
import { getErrorMessage } from '../../lib/api';
import { PENDING_PROFILE_KEY, syncUserFromSession } from '../../lib/auth';
import { authRedirectUrl, isSupabaseConfigured, supabase } from '../../lib/supabase';

const initialForm = {
  full_name: '',
  email: '',
  phone_number: '',
  password: '',
  confirmPassword: '',
};

const RegisterCustomer = () => {
  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const navigate = useNavigate();

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add the frontend environment variables and try again.');
      return;
    }
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: authRedirectUrl,
          data: {
            full_name: formData.full_name,
            phone_number: formData.phone_number,
            role: 'customer',
          },
        },
      });
      if (authError) throw authError;
      if (data.session) {
        const user = await syncUserFromSession(data.session.access_token);
        navigate(`/${user.role}`, { replace: true });
      } else {
        setSubmittedEmail(formData.email);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create your account. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setError('');
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add the frontend environment variables and try again.');
      return;
    }
    setGoogleLoading(true);
    localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify({
      full_name: formData.full_name,
      phone_number: formData.phone_number,
      role: 'customer',
    }));
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authRedirectUrl, queryParams: { prompt: 'select_account' } },
    });
    if (authError) {
      setError(authError.message);
      setGoogleLoading(false);
    }
  };

  if (submittedEmail) {
    return (
      <AuthLayout
        eyebrow="One last step"
        title="Check your inbox."
        subtitle="We’ve sent you a secure link to verify your email address."
      >
        <div className="rounded-3xl border border-primary-100 bg-primary-50/80 p-6 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white text-primary-600 shadow-sm">
            <MailCheck className="h-8 w-8" />
          </span>
          <p className="mt-5 text-sm leading-6 text-slate-600">Verification email sent to</p>
          <p className="mt-1 break-all font-bold text-primary-950">{submittedEmail}</p>
          <p className="mt-4 text-sm leading-6 text-slate-600">Open the link in the email to activate your account and continue to your dashboard.</p>
        </div>
        <Link to="/login" className="btn btn-primary mt-6 w-full py-3.5">Continue to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Create a customer account"
      title="Let’s get it done."
      subtitle="Tell us a little about yourself. Your first errand is only a few taps away."
    >
      {error && (
        <div className="form-error" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <GoogleButton onClick={handleGoogleSignup} loading={googleLoading} label="Sign up with Google" />
      <div className="auth-divider">or use email</div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="full-name" className="field-label">Full name</label>
          <div className="relative">
            <User className="field-icon" />
            <input id="full-name" value={formData.full_name} onChange={(event) => updateField('full_name', event.target.value)} className="input pl-11" placeholder="Your full name" autoComplete="name" required />
          </div>
        </div>
        <div>
          <label htmlFor="register-email" className="field-label">Email address</label>
          <div className="relative">
            <Mail className="field-icon" />
            <input id="register-email" type="email" value={formData.email} onChange={(event) => updateField('email', event.target.value)} className="input pl-11" placeholder="you@example.com" autoComplete="email" required />
          </div>
        </div>
        <div>
          <label htmlFor="phone" className="field-label">Phone number</label>
          <div className="relative">
            <Phone className="field-icon" />
            <input id="phone" type="tel" value={formData.phone_number} onChange={(event) => updateField('phone_number', event.target.value)} className="input pl-11" placeholder="+91 98765 43210" autoComplete="tel" required />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-password" className="field-label">Password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="register-password" type="password" value={formData.password} onChange={(event) => updateField('password', event.target.value)} className="input pl-11" placeholder="8+ characters" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <div>
            <label htmlFor="confirm-password" className="field-label">Confirm password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="confirm-password" type="password" value={formData.confirmPassword} onChange={(event) => updateField('confirmPassword', event.target.value)} className="input pl-11" placeholder="Repeat password" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
        </div>

        <div className="form-success !mb-0">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>We’ll email you a verification link before your account goes live.</p>
        </div>
        <button type="submit" disabled={loading || googleLoading} className="btn btn-primary w-full py-3.5">
          {loading ? 'Creating your account…' : 'Create customer account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" className="font-bold text-primary-700 hover:text-primary-900">Sign in</Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterCustomer;
