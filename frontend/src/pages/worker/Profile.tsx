import { useEffect, useState } from 'react';
import { authAPI, workerAPI, getErrorMessage } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { User, Phone, Mail, MapPin, ShieldCheck, CheckCircle, AlertCircle } from 'lucide-react';

const WorkerProfile = () => {
  const { user, token, setAuth } = useAuthStore();
  const [profile, setProfile] = useState<any>(null);
  const [formData, setFormData] = useState({
    full_name: user?.full_name || '',
    phone_number: user?.phone_number || '',
    operating_area: '',
  });
  const [verifForm, setVerifForm] = useState({
    document_type: 'aadhaar',
    document_number: '',
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submittingVerif, setSubmittingVerif] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const res = await workerAPI.getProfile();
      const data = res.data.data;
      setProfile(data);
      setFormData({
        full_name: data.full_name || '',
        phone_number: data.phone_number || '',
        operating_area: data.operating_area || '',
      });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load profile'));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await authAPI.updateProfile(formData);
      if (token && res.data?.data) {
        setAuth(res.data.data, token);
      }
      await loadProfile();
      setSuccess('Profile updated successfully!');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmittingVerif(true);
    try {
      await workerAPI.submitVerification({
        ...verifForm,
        operating_area: formData.operating_area,
      });
      await loadProfile();
      setSuccess('Verification details submitted for admin review!');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to submit verification'));
    } finally {
      setSubmittingVerif(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Runner Profile</h1>
        <p className="text-gray-600">Update your profile and verification details</p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-2 text-green-700 text-sm">
          <CheckCircle className="w-5 h-5" />
          <span>{success}</span>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Account Information</h2>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                className="input pl-10"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="email"
                value={profile?.email || ''}
                disabled
                className="input pl-10 bg-gray-100 text-gray-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="tel"
                value={formData.phone_number}
                onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                className="input pl-10"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Operating Area</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={formData.operating_area}
                onChange={(e) => setFormData({ ...formData, operating_area: e.target.value })}
                className="input pl-10"
                required
              />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn btn-primary w-full py-2.5">
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Verification Status & Submission */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-primary-600" />
            <span>Verification Status</span>
          </h2>
          <span
            className={`badge ${
              profile?.verification_status === 'verified'
                ? 'badge-green'
                : profile?.verification_status === 'rejected' || profile?.verification_status === 'suspended'
                ? 'badge-red'
                : 'badge-yellow'
            }`}
          >
            {String(profile?.verification_status || 'pending').replace(/_/g, ' ')}
          </span>
        </div>

        {profile?.document_type && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg text-sm">
            <p className="text-gray-700">
              Latest submission: <span className="font-medium capitalize">{profile.document_type.replace(/_/g, ' ')}</span>
              {profile.document_number ? ` (${profile.document_number})` : ''}
            </p>
            {profile.rejection_reason && (
              <p className="text-red-700 mt-1">Rejection reason: {profile.rejection_reason}</p>
            )}
          </div>
        )}

        {['not_started', 'pending', 'rejected'].includes(profile?.verification_status) && (
          <form onSubmit={handleSubmitVerification} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ID Document Type</label>
              <select
                value={verifForm.document_type}
                onChange={(e) => setVerifForm({ ...verifForm, document_type: e.target.value })}
                className="input"
              >
                <option value="aadhaar">Aadhaar / National ID</option>
                <option value="driving_license">Driving License</option>
                <option value="passport">Passport</option>
                <option value="pan_card">PAN Card</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Document Number *</label>
              <input
                type="text"
                value={verifForm.document_number}
                onChange={(e) => setVerifForm({ ...verifForm, document_number: e.target.value })}
                className="input"
                placeholder="Enter ID number"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Additional Notes</label>
              <input
                type="text"
                value={verifForm.notes}
                onChange={(e) => setVerifForm({ ...verifForm, notes: e.target.value })}
                className="input"
                placeholder="Optional vehicle or availability notes"
              />
            </div>
            <button type="submit" disabled={submittingVerif} className="btn btn-outline w-full">
              {submittingVerif ? 'Submitting...' : 'Submit Verification Details'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default WorkerProfile;
