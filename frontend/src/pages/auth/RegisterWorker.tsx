import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Briefcase, Lock, Mail, MailCheck, MapPin, Phone, ShieldCheck, User } from 'lucide-react';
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
  operating_area: '',
  document_type: 'aadhaar',
  document_number: '',
};

const RegisterWorker = () => {
  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const navigate = useNavigate();

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
  };

  const profileMetadata = () => ({
    full_name: formData.full_name,
    phone_number: formData.phone_number,
    role: 'worker',
    operating_area: formData.operating_area,
    document_type: formData.document_number ? formData.document_type : undefined,
    document_number: formData.document_number || undefined,
  });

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
        options: { emailRedirectTo: authRedirectUrl, data: profileMetadata() },
      });
      if (authError) throw authError;
      if (data.session) {
        const user = await syncUserFromSession(data.session.access_token);
        navigate(`/${user.role}`, { replace: true });
      } else {
        setSubmittedEmail(formData.email);
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create your runner account. Please try again.'));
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
    if (!formData.operating_area) {
      setError('Enter your operating area before continuing with Google.');
      return;
    }
    setGoogleLoading(true);
    localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(profileMetadata()));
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
        subtitle="Verify your email to begin your runner verification journey."
      >
        <div className="rounded-3xl border border-primary-100 bg-primary-50/80 p-6 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-white text-primary-600 shadow-sm">
            <MailCheck className="h-8 w-8" />
          </span>
          <p className="mt-5 text-sm leading-6 text-slate-600">Verification email sent to</p>
          <p className="mt-1 break-all font-bold text-primary-950">{submittedEmail}</p>
          <p className="mt-4 text-sm leading-6 text-slate-600">After verifying your email, sign in and submit your identity details for admin review.</p>
        </div>
        <Link to="/login" className="btn btn-primary mt-6 w-full py-3.5">Continue to sign in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Become an ErrandHub runner"
      title="Earn on your terms."
      subtitle="Choose your area, accept nearby errands, and build a reputation in your community."
    >
      {error && (
        <div className="form-error" role="alert">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div>
        <label htmlFor="operating-area" className="field-label">Operating area</label>
        <div className="relative">
          <MapPin className="field-icon" />
          <input id="operating-area" value={formData.operating_area} onChange={(event) => updateField('operating_area', event.target.value)} className="input pl-11" placeholder="City, State" autoComplete="address-level2" required />
        </div>
      </div>
      <div className="mt-4">
        <GoogleButton onClick={handleGoogleSignup} loading={googleLoading} label="Sign up with Google" />
      </div>
      <div className="auth-divider">or use email</div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="worker-name" className="field-label">Full name</label>
            <div className="relative">
              <User className="field-icon" />
              <input id="worker-name" value={formData.full_name} onChange={(event) => updateField('full_name', event.target.value)} className="input pl-11" placeholder="Your full name" autoComplete="name" required />
            </div>
          </div>
          <div>
            <label htmlFor="worker-phone" className="field-label">Phone number</label>
            <div className="relative">
              <Phone className="field-icon" />
              <input id="worker-phone" type="tel" value={formData.phone_number} onChange={(event) => updateField('phone_number', event.target.value)} className="input pl-11" placeholder="+91 98765 43210" autoComplete="tel" required />
            </div>
          </div>
        </div>
        <div>
          <label htmlFor="worker-email" className="field-label">Email address</label>
          <div className="relative">
            <Mail className="field-icon" />
            <input id="worker-email" type="email" value={formData.email} onChange={(event) => updateField('email', event.target.value)} className="input pl-11" placeholder="you@example.com" autoComplete="email" required />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="document-type" className="field-label">ID document type</label>
            <select id="document-type" value={formData.document_type} onChange={(event) => updateField('document_type', event.target.value)} className="input">
              <option value="aadhaar">Aadhaar / National ID</option>
              <option value="driving_license">Driving License</option>
              <option value="passport">Passport</option>
              <option value="pan_card">PAN Card</option>
            </select>
          </div>
          <div>
            <label htmlFor="document-number" className="field-label">ID number <span className="font-normal text-slate-400">(optional)</span></label>
            <input id="document-number" value={formData.document_number} onChange={(event) => updateField('document_number', event.target.value)} className="input" placeholder="Submit now or later" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="worker-password" className="field-label">Password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="worker-password" type="password" value={formData.password} onChange={(event) => updateField('password', event.target.value)} className="input pl-11" placeholder="8+ characters" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <div>
            <label htmlFor="worker-confirm-password" className="field-label">Confirm password</label>
            <div className="relative">
              <Lock className="field-icon" />
              <input id="worker-confirm-password" type="password" value={formData.confirmPassword} onChange={(event) => updateField('confirmPassword', event.target.value)} className="input pl-11" placeholder="Repeat password" autoComplete="new-password" minLength={8} required />
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/85 p-4 text-sm leading-5 text-amber-900">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          <p>You can explore your runner dashboard immediately. Going online requires admin verification.</p>
        </div>
        <button type="submit" disabled={loading || googleLoading} className="btn btn-primary w-full py-3.5">
          <Briefcase className="h-5 w-5" />
          {loading ? 'Creating your account…' : 'Create runner account'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" className="font-bold text-primary-700 hover:text-primary-900">Sign in</Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterWorker;
