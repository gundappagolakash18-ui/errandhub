import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { workerAPI, getErrorMessage } from '../../lib/api';
import {
  Power,
  PowerOff,
  Package,
  DollarSign,
  Star,
  TrendingUp,
  AlertCircle,
  MapPin,
  ShieldCheck,
  Navigation,
  CheckCircle,
} from 'lucide-react';

const WorkerDashboard = () => {
  const [profile, setProfile] = useState<any>(null);
  const [earningsTotals, setEarningsTotals] = useState<any>(null);
  const [activeErrand, setActiveErrand] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [locationNotice, setLocationNotice] = useState('');

  // Verification submission state
  const [verifForm, setVerifForm] = useState({
    document_type: 'aadhaar',
    document_number: '',
    verification_reference: '',
    notes: '',
  });
  const [submittingVerif, setSubmittingVerif] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setError('');
    try {
      const [profileRes, earningsRes, activeRes] = await Promise.all([
        workerAPI.getProfile(),
        workerAPI.getEarnings(),
        workerAPI.getActiveErrand(),
      ]);
      setProfile(profileRes.data.data);
      setEarningsTotals(earningsRes.data.data?.totals || null);
      setActiveErrand(activeRes.data.data || null);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load worker dashboard'));
    } finally {
      setLoading(false);
    }
  };

  const captureAndSaveLocation = async (): Promise<boolean> => {
    if (!navigator.geolocation) {
      setLocationNotice('Browser geolocation unavailable. Use Available Requests page to set your location.');
      return false;
    }

    setLocating(true);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const lat = Number(pos.coords.latitude.toFixed(6));
            const lng = Number(pos.coords.longitude.toFixed(6));
            await workerAPI.updateLocation(lat, lng, pos.coords.accuracy);
            setProfile((prev: any) => ({
              ...prev,
              last_latitude: lat,
              last_longitude: lng,
              last_location_at: new Date().toISOString(),
            }));
            setLocationNotice(`Location updated (${lat}, ${lng}).`);
            resolve(true);
          } catch (err: any) {
            setLocationNotice(getErrorMessage(err, 'Failed to save location'));
            resolve(false);
          } finally {
            setLocating(false);
          }
        },
        (geoErr) => {
          setLocationNotice(
            `Location permission needed (${geoErr.message}). Enable location on Available Requests to match nearby errands.`
          );
          setLocating(false);
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const toggleAvailability = async () => {
    if (!profile) return;
    setError('');
    setLocationNotice('');
    setUpdatingStatus(true);

    try {
      const newStatus = profile.availability_status === 'online' ? 'offline' : 'online';
      const res = await workerAPI.updateAvailability(newStatus);
      setProfile((prev: any) => ({ ...prev, ...res.data.data }));

      if (newStatus === 'online') {
        await captureAndSaveLocation();
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update availability'));
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmittingVerif(true);
    try {
      await workerAPI.submitVerification(verifForm);
      await fetchDashboardData();
      setVerifForm({
        document_type: 'aadhaar',
        document_number: '',
        verification_reference: '',
        notes: '',
      });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to submit verification details'));
    } finally {
      setSubmittingVerif(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading...</p>
      </div>
    );
  }

  const verificationStatus = profile?.verification_status || 'pending';
  const isVerified = verificationStatus === 'verified';
  const isOnline = profile?.availability_status === 'online';
  const isBusy = profile?.availability_status === 'busy';
  const canSubmitVerification = ['not_started', 'pending', 'rejected'].includes(verificationStatus);

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Runner Dashboard</h1>
          <p className="text-gray-600">Manage your verification, availability, and earnings</p>
        </div>
        {isVerified && (
          <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-green-100 text-green-800 self-start">
            <CheckCircle className="w-4 h-4 mr-1.5" />
            Verified Runner
          </span>
        )}
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {locationNotice && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start space-x-2 text-blue-800 text-sm">
          <MapPin className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{locationNotice}</span>
        </div>
      )}

      {/* Verification Status Banner */}
      {!isVerified && (
        <div
          className={`card mb-6 border ${
            verificationStatus === 'rejected' || verificationStatus === 'suspended'
              ? 'bg-red-50 border-red-200'
              : 'bg-yellow-50 border-yellow-200'
          }`}
        >
          <div className="flex items-start space-x-3">
            <AlertCircle
              className={`w-6 h-6 flex-shrink-0 mt-0.5 ${
                verificationStatus === 'rejected' || verificationStatus === 'suspended'
                  ? 'text-red-600'
                  : 'text-yellow-600'
              }`}
            />
            <div className="flex-1">
              <h3
                className={`font-semibold mb-1 ${
                  verificationStatus === 'rejected' || verificationStatus === 'suspended'
                    ? 'text-red-900'
                    : 'text-yellow-900'
                }`}
              >
                {verificationStatus === 'rejected'
                  ? 'Verification Rejected'
                  : verificationStatus === 'suspended'
                  ? 'Account Suspended'
                  : verificationStatus === 'under_review'
                  ? 'Verification Under Review'
                  : 'Verification Pending'}
              </h3>
              <p
                className={`text-sm ${
                  verificationStatus === 'rejected' || verificationStatus === 'suspended'
                    ? 'text-red-800'
                    : 'text-yellow-800'
                }`}
              >
                {verificationStatus === 'rejected'
                  ? `Your verification was rejected.${
                      profile?.rejection_reason ? ` Reason: ${profile.rejection_reason}` : ''
                    } Please resubmit your verification details below.`
                  : verificationStatus === 'suspended'
                  ? `Your runner account is currently suspended.${
                      profile?.rejection_reason ? ` Reason: ${profile.rejection_reason}` : ''
                    } Please contact support.`
                  : 'Your account is awaiting admin approval. You will be able to go online and accept errands once verified.'}
              </p>
              <p className="text-xs opacity-80 mt-2">
                Status: <span className="font-medium capitalize">{verificationStatus.replace(/_/g, ' ')}</span>
              </p>
            </div>
          </div>

          {canSubmitVerification && (
            <form onSubmit={handleSubmitVerification} className="mt-5 pt-5 border-t border-yellow-200 space-y-3">
              <h4 className="font-semibold text-gray-900 flex items-center space-x-2 text-sm">
                <ShieldCheck className="w-4 h-4 text-primary-600" />
                <span>Submit Verification Details</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Document Type *</label>
                  <select
                    value={verifForm.document_type}
                    onChange={(e) => setVerifForm({ ...verifForm, document_type: e.target.value })}
                    className="input text-sm"
                    required
                  >
                    <option value="aadhaar">Aadhaar / National ID</option>
                    <option value="driving_license">Driving License</option>
                    <option value="passport">Passport</option>
                    <option value="pan_card">PAN Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Document Number *</label>
                  <input
                    type="text"
                    value={verifForm.document_number}
                    onChange={(e) => setVerifForm({ ...verifForm, document_number: e.target.value })}
                    className="input text-sm"
                    placeholder="e.g., XXXX-XXXX-1234"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Reference / Notes</label>
                  <input
                    type="text"
                    value={verifForm.notes}
                    onChange={(e) => setVerifForm({ ...verifForm, notes: e.target.value })}
                    className="input text-sm"
                    placeholder="Vehicle / area notes"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submittingVerif}
                className="btn btn-primary text-sm"
              >
                {submittingVerif ? 'Submitting...' : 'Submit for Verification'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Active Errand Callout */}
      {activeErrand && (
        <div className="card bg-primary-50 border border-primary-200 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="badge badge-blue mb-2">Active Errand In Progress</span>
              <h3 className="text-lg font-bold text-gray-900">{activeErrand.title}</h3>
              <p className="text-sm text-gray-700">
                Status:{' '}
                <span className="font-medium capitalize">
                  {activeErrand.status.replace(/_/g, ' ')}
                </span>{' '}
                • Customer: {activeErrand.customer_name}
              </p>
            </div>
            <Link to="/worker/active-errand" className="btn btn-primary inline-flex items-center space-x-2">
              <Navigation className="w-4 h-4" />
              <span>Open Active Errand</span>
            </Link>
          </div>
        </div>
      )}

      {/* Availability Toggle */}
      <div className="card mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900 mb-1">Availability Status</h2>
            <p className="text-sm text-gray-600">
              {isBusy
                ? 'You are currently busy with an active errand.'
                : isOnline
                ? 'You are currently online and can receive nearby requests.'
                : 'You are offline and will not receive requests.'}
            </p>
            {profile?.last_latitude && profile?.last_longitude && (
              <p className="text-xs text-gray-500 mt-1">
                Last recorded location: {Number(profile.last_latitude).toFixed(4)},{' '}
                {Number(profile.last_longitude).toFixed(4)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {isOnline && (
              <button
                onClick={captureAndSaveLocation}
                disabled={locating}
                className="btn btn-outline text-sm inline-flex items-center space-x-2"
              >
                <MapPin className="w-4 h-4" />
                <span>{locating ? 'Locating...' : 'Refresh GPS Location'}</span>
              </button>
            )}
            <button
              onClick={toggleAvailability}
              disabled={updatingStatus || !isVerified || isBusy}
              className={`btn ${
                isOnline ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'
              } text-white px-6 py-3`}
            >
              {updatingStatus ? (
                'Updating...'
              ) : isBusy ? (
                'Busy on Errand'
              ) : isOnline ? (
                <>
                  <PowerOff className="w-5 h-5 inline mr-2" />
                  Go Offline
                </>
              ) : (
                <>
                  <Power className="w-5 h-5 inline mr-2" />
                  Go Online
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completed Tasks</p>
              <p className="text-2xl font-bold text-gray-900">{profile?.total_completed_tasks || 0}</p>
            </div>
            <Package className="w-10 h-10 text-primary-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Average Rating</p>
              <p className="text-2xl font-bold text-yellow-600">
                {parseFloat(profile?.rating_average || '0').toFixed(1)} ★
              </p>
            </div>
            <Star className="w-10 h-10 text-yellow-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completion Rate</p>
              <p className="text-2xl font-bold text-green-600">
                {parseFloat(profile?.completion_percentage || '0').toFixed(0)}%
              </p>
            </div>
            <TrendingUp className="w-10 h-10 text-green-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Earnings</p>
              <p className="text-2xl font-bold text-primary-600">
                ₹{parseFloat(earningsTotals?.total_net || '0').toFixed(2)}
              </p>
            </div>
            <DollarSign className="w-10 h-10 text-primary-600" />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link to="/worker/requests" className="card hover:shadow-lg transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-primary-100 rounded-lg">
              <Package className="w-8 h-8 text-primary-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Available Requests</h3>
              <p className="text-sm text-gray-600">View nearby errands within 10 km</p>
            </div>
          </div>
        </Link>

        <Link to="/worker/active-errand" className="card hover:shadow-lg transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-blue-100 rounded-lg">
              <Navigation className="w-8 h-8 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Active Errand</h3>
              <p className="text-sm text-gray-600">Manage current task &amp; status updates</p>
            </div>
          </div>
        </Link>

        <Link to="/worker/earnings" className="card hover:shadow-lg transition-shadow">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-green-100 rounded-lg">
              <DollarSign className="w-8 h-8 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Earnings</h3>
              <p className="text-sm text-gray-600">View completed tasks &amp; payout ledger</p>
            </div>
          </div>
        </Link>
      </div>

      {/* Information Banner */}
      <div className="card bg-blue-50 border border-blue-200 mt-8">
        <h3 className="font-semibold text-blue-900 mb-2">Platform Commission &amp; Payouts</h3>
        <p className="text-sm text-blue-800">
          ErrandHub charges a 10% commission on each completed errand; you keep 90% of the service fee. Online payout gateway integration is pending, so completed earnings are tracked as pending payouts in your ledger.
        </p>
      </div>
    </div>
  );
};

export default WorkerDashboard;
