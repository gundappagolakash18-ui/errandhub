import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { workerAPI, getErrorMessage } from '../../lib/api';
import {
  Package,
  MapPin,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  Crosshair,
} from 'lucide-react';

const AvailableRequests = () => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [workerLocation, setWorkerLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [showManualLocation, setShowManualLocation] = useState(false);

  useEffect(() => {
    initializeLocationAndRequests();
    const interval = setInterval(fetchRequests, 20000);
    return () => clearInterval(interval);
  }, []);

  const initializeLocationAndRequests = async () => {
    setLoading(true);
    setError('');
    try {
      const profileRes = await workerAPI.getProfile();
      const profile = profileRes.data.data;

      if (
        profile?.verification_status === 'verified' &&
        profile?.availability_status === 'online' &&
        navigator.geolocation
      ) {
        await updateBrowserLocation(false);
      }
    } catch {
      // fetchRequests will surface status cleanly
    } finally {
      await fetchRequests();
    }
  };

  const updateBrowserLocation = async (refreshAfter = true) => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser. Enter coordinates manually.');
      setShowManualLocation(true);
      return;
    }

    setLocating(true);
    setError('');
    return new Promise<void>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const lat = Number(pos.coords.latitude.toFixed(6));
            const lng = Number(pos.coords.longitude.toFixed(6));
            await workerAPI.updateLocation(lat, lng, pos.coords.accuracy);
            setWorkerLocation({ latitude: lat, longitude: lng });
            if (refreshAfter) {
              await fetchRequests();
            }
          } catch (err: any) {
            setError(getErrorMessage(err, 'Failed to update location'));
          } finally {
            setLocating(false);
            resolve();
          }
        },
        (geoErr) => {
          setError(
            `Location permission error (${geoErr.message}). Please allow location access or enter your coordinates manually.`
          );
          setShowManualLocation(true);
          setLocating(false);
          resolve();
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const handleManualLocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Please enter valid latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }

    setLocating(true);
    try {
      await workerAPI.updateLocation(lat, lng);
      setWorkerLocation({ latitude: lat, longitude: lng });
      setShowManualLocation(false);
      await fetchRequests();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to save coordinates'));
    } finally {
      setLocating(false);
    }
  };

  const fetchRequests = async () => {
    try {
      const response = await workerAPI.getNearbyErrands();
      setRequests(response.data.data || []);
      setStatusMessage(response.data.message || '');
      setStatusReason(response.data.meta?.reason || '');
      if (response.data.meta?.worker_location) {
        setWorkerLocation(response.data.meta.worker_location);
      }
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch nearby requests'));
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (errandId: string) => {
    setActionLoading(errandId);
    setError('');
    try {
      await workerAPI.acceptErrand(errandId);
      navigate('/worker/active-errand');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to accept errand'));
      await fetchRequests();
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (errandId: string) => {
    setActionLoading(errandId);
    setError('');
    try {
      await workerAPI.rejectErrand(errandId);
      await fetchRequests();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to reject errand'));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Finding nearby errands...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Available Requests</h1>
          <p className="text-gray-600">
            Nearby errands within 10 km waiting for a runner
            {workerLocation && (
              <span className="ml-2 text-xs text-primary-700 font-medium">
                (Your location: {Number(workerLocation.latitude).toFixed(4)},{' '}
                {Number(workerLocation.longitude).toFixed(4)})
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => updateBrowserLocation(true)}
            disabled={locating}
            className="btn btn-outline text-sm inline-flex items-center space-x-1.5"
          >
            <Crosshair className="w-4 h-4" />
            <span>{locating ? 'Updating GPS...' : 'Update GPS Location'}</span>
          </button>
          <button
            onClick={() => setShowManualLocation(!showManualLocation)}
            className="btn btn-secondary text-sm"
          >
            Set Coordinates
          </button>
          <button
            onClick={fetchRequests}
            className="btn btn-primary text-sm inline-flex items-center space-x-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {showManualLocation && (
        <form onSubmit={handleManualLocationSubmit} className="card mb-6 bg-gray-50 border border-gray-200">
          <h3 className="font-semibold text-gray-900 mb-2 text-sm">Set Runner Coordinates Manually</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="number"
              step="any"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              placeholder="Latitude (e.g. 12.9716)"
              className="input text-sm"
              required
            />
            <input
              type="number"
              step="any"
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              placeholder="Longitude (e.g. 77.5946)"
              className="input text-sm"
              required
            />
            <button type="submit" disabled={locating} className="btn btn-primary text-sm">
              {locating ? 'Saving...' : 'Save Location & Search'}
            </button>
          </div>
        </form>
      )}

      {statusMessage && requests.length === 0 && (
        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start space-x-2 text-yellow-900 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-yellow-600" />
            <span>{statusMessage}</span>
          </div>
          {statusReason === 'offline' || statusReason === 'unverified' ? (
            <Link to="/worker" className="btn btn-primary text-sm self-start">
              Go to Dashboard
            </Link>
          ) : statusReason === 'busy' ? (
            <Link to="/worker/active-errand" className="btn btn-primary text-sm self-start">
              Open Active Errand
            </Link>
          ) : statusReason === 'location_missing' ? (
            <button
              onClick={() => updateBrowserLocation(true)}
              className="btn btn-primary text-sm self-start"
            >
              Share My Location
            </button>
          ) : null}
        </div>
      )}

      {requests.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-2">No available requests nearby</p>
          <p className="text-sm text-gray-500">
            {statusMessage || 'Make sure you are verified, online, and within 10 km of posted pickup locations.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {requests.map((request: any) => (
            <div
              key={request.errand_id}
              className="card border-2 border-gray-200 hover:border-primary-300 transition-colors"
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-gray-900 mb-1">{request.title}</h3>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800 capitalize">
                    {request.category.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary-600">
                    ₹{parseFloat(request.current_service_fee).toFixed(2)}
                  </div>
                  <div className="text-xs text-gray-500">Service Fee</div>
                </div>
              </div>

              {/* Description */}
              <p className="text-gray-700 mb-4">{request.description}</p>

              {/* Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                {request.pickup_location && (
                  <div className="flex items-start space-x-2">
                    <MapPin className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Pickup</p>
                      <p className="text-sm text-gray-900">{request.pickup_location}</p>
                    </div>
                  </div>
                )}

                {request.destination_location && (
                  <div className="flex items-start space-x-2">
                    <MapPin className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Destination</p>
                      <p className="text-sm text-gray-900">{request.destination_location}</p>
                    </div>
                  </div>
                )}

                {request.distance_km !== null && request.distance_km !== undefined && (
                  <div className="flex items-start space-x-2">
                    <MapPin className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-gray-500">Distance from you</p>
                      <p className="text-sm font-medium text-gray-900">
                        {Number(request.distance_km).toFixed(1)} km
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-start space-x-2">
                  <Clock className="w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-gray-500">Urgency</p>
                    <p className="text-sm text-gray-900 capitalize">{request.urgency}</p>
                  </div>
                </div>
              </div>

              {/* Customer Info */}
              <div className="flex items-center justify-between pt-4 border-t border-gray-200 mb-4">
                <div>
                  <p className="text-xs text-gray-500">Customer</p>
                  <p className="text-sm font-medium text-gray-900">{request.customer_name}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Expenses Budget</p>
                  <p className="text-sm font-medium text-gray-900">
                    ₹{parseFloat(request.estimated_expenses).toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Earnings Info */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-green-800">Estimated Earnings (after 10% commission):</span>
                  <span className="font-bold text-green-900">
                    ₹{(parseFloat(request.current_service_fee) * 0.9).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex space-x-3">
                <button
                  onClick={() => handleReject(request.errand_id)}
                  disabled={actionLoading === request.errand_id}
                  className="btn btn-secondary flex-1"
                >
                  <XCircle className="w-5 h-5 inline mr-2" />
                  Reject
                </button>
                <button
                  onClick={() => handleAccept(request.errand_id)}
                  disabled={actionLoading === request.errand_id}
                  className="btn btn-primary flex-1"
                >
                  <CheckCircle className="w-5 h-5 inline mr-2" />
                  {actionLoading === request.errand_id ? 'Accepting...' : 'Accept Errand'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AvailableRequests;
