import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { workerAPI, getErrorMessage } from '../../lib/api';
import {
  MapPin,
  Phone,
  User,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Clock,
  RefreshCw,
} from 'lucide-react';

const STATUS_LABELS: Record<string, string> = {
  worker_assigned: 'Runner Assigned',
  worker_on_way: 'On the Way to Pickup',
  worker_arrived: 'Arrived at Pickup',
  in_progress: 'Errand In Progress',
  awaiting_handover: 'Awaiting Handover',
  awaiting_confirmation: 'Awaiting Customer Confirmation',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const NEXT_ACTION_LABELS: Record<string, string> = {
  worker_on_way: 'Mark On the Way',
  worker_arrived: 'Mark Arrived at Location',
  in_progress: 'Start Errand Work',
  awaiting_handover: 'Ready for Handover',
  awaiting_confirmation: 'Mark Completed (Request Confirmation)',
};

const ActiveErrand = () => {
  const [activeErrand, setActiveErrand] = useState<any>(null);
  const [pastErrands, setPastErrands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [activeRes, historyRes] = await Promise.all([
        workerAPI.getActiveErrand(),
        workerAPI.getWorkerErrands(),
      ]);
      const active = activeRes.data.data || null;
      setActiveErrand(active);
      const all = historyRes.data.data || [];
      setPastErrands(all.filter((e: any) => e.errand_id !== active?.errand_id));
      setError('');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load active errand'));
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (nextStatus: string) => {
    if (!activeErrand) return;
    setUpdating(true);
    setError('');
    setFeedback('');

    try {
      await workerAPI.updateErrandStatus(activeErrand.errand_id, nextStatus);
      await fetchData();
      setFeedback(`Status updated to "${STATUS_LABELS[nextStatus] || nextStatus}".`);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update status'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading active errand...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Active Errand</h1>
          <p className="text-gray-600">Track progress and update task milestones</p>
        </div>
        <button onClick={fetchData} className="btn btn-secondary text-sm inline-flex items-center space-x-1.5">
          <RefreshCw className="w-4 h-4" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-start space-x-2 text-green-800 text-sm">
          <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}

      {!activeErrand ? (
        <div className="card text-center py-12 mb-8">
          <MapPin className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">No Active Errand</h2>
          <p className="text-gray-600 mb-6">
            Accept an errand from Available Requests to start working.
          </p>
          <Link to="/worker/requests" className="btn btn-primary">
            View Available Requests
          </Link>
        </div>
      ) : (
        <div className="space-y-6 mb-10">
          <div className="card border-2 border-primary-200">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div>
                <span className="badge badge-blue mb-2">
                  {STATUS_LABELS[activeErrand.status] || activeErrand.status}
                </span>
                <h2 className="text-2xl font-bold text-gray-900">{activeErrand.title}</h2>
                <p className="text-sm text-gray-500 capitalize">
                  {activeErrand.category.replace(/_/g, ' ')} • Urgency: {activeErrand.urgency}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-gray-500">Service Fee</p>
                <p className="text-2xl font-bold text-primary-600">
                  ₹{parseFloat(activeErrand.current_service_fee).toFixed(2)}
                </p>
                <p className="text-xs text-green-700">
                  Your Net (90%): ₹{(parseFloat(activeErrand.current_service_fee) * 0.9).toFixed(2)}
                </p>
              </div>
            </div>

            <p className="text-gray-700 mb-6">{activeErrand.description}</p>

            {/* Locations */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {activeErrand.pickup_location && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 mb-1 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Pickup Location</span>
                  </p>
                  <p className="text-sm font-medium text-gray-900">{activeErrand.pickup_location}</p>
                  {activeErrand.pickup_lat && activeErrand.pickup_lng && (
                    <p className="text-xs text-gray-500 mt-1">
                      {activeErrand.pickup_lat}, {activeErrand.pickup_lng}
                    </p>
                  )}
                </div>
              )}

              {activeErrand.destination_location && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 mb-1 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Destination</span>
                  </p>
                  <p className="text-sm font-medium text-gray-900">{activeErrand.destination_location}</p>
                </div>
              )}

              {activeErrand.meeting_location && (
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 mb-1 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Meeting / Handover Location</span>
                  </p>
                  <p className="text-sm font-medium text-gray-900">{activeErrand.meeting_location}</p>
                </div>
              )}

              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 mb-1">Expenses Budget</p>
                <p className="text-sm font-medium text-gray-900">
                  ₹{parseFloat(activeErrand.estimated_expenses).toFixed(2)}
                </p>
              </div>
            </div>

            {/* Customer Contact */}
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-6">
              <h3 className="text-sm font-semibold text-blue-900 mb-2">Customer Contact</h3>
              <div className="flex flex-wrap gap-6 text-sm text-blue-900">
                <div className="flex items-center space-x-2">
                  <User className="w-4 h-4 text-blue-600" />
                  <span className="font-medium">{activeErrand.customer_name}</span>
                </div>
                {activeErrand.customer_phone && (
                  <div className="flex items-center space-x-2">
                    <Phone className="w-4 h-4 text-blue-600" />
                    <span>{activeErrand.customer_phone}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            {activeErrand.allowed_next_statuses?.length > 0 ? (
              <div className="flex flex-wrap gap-3">
                {activeErrand.allowed_next_statuses.map((nextStatus: string) => (
                  <button
                    key={nextStatus}
                    onClick={() => handleStatusUpdate(nextStatus)}
                    disabled={updating}
                    className="btn btn-primary inline-flex items-center space-x-2"
                  >
                    <span>
                      {updating ? 'Updating...' : NEXT_ACTION_LABELS[nextStatus] || nextStatus}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800 flex items-center space-x-2">
                <Clock className="w-5 h-5 text-yellow-600 flex-shrink-0" />
                <span>
                  Waiting for the customer to confirm completion. Once confirmed, your earnings will be recorded.
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Past Errands */}
      {pastErrands.length > 0 && (
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Past Assigned Tasks</h2>
          <div className="space-y-3">
            {pastErrands.map((errand: any) => (
              <div
                key={errand.errand_id}
                className="p-4 border border-gray-200 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{errand.title}</h3>
                  <p className="text-xs text-gray-500">
                    Customer: {errand.customer_name} • {new Date(errand.updated_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="text-sm font-semibold text-gray-900">
                    ₹{parseFloat(errand.current_service_fee).toFixed(2)}
                  </span>
                  <span
                    className={`badge ${
                      errand.status === 'completed'
                        ? 'badge-green'
                        : errand.status === 'cancelled'
                        ? 'badge-red'
                        : 'badge-gray'
                    }`}
                  >
                    {errand.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ActiveErrand;
