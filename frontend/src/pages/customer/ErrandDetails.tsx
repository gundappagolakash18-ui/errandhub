import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { customerAPI, getErrorMessage } from '../../lib/api';
import {
  MapPin,
  DollarSign,
  Clock,
  User,
  Phone,
  Star,
  ArrowLeft,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

const TIMELINE_STEPS = [
  { key: 'searching_worker', label: 'Searching Runner' },
  { key: 'worker_assigned', label: 'Runner Assigned' },
  { key: 'worker_on_way', label: 'On the Way' },
  { key: 'worker_arrived', label: 'Arrived' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'awaiting_handover', label: 'Awaiting Handover' },
  { key: 'awaiting_confirmation', label: 'Awaiting Confirmation' },
  { key: 'completed', label: 'Completed' },
];

const ErrandDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [errand, setErrand] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [newFee, setNewFee] = useState('');

  useEffect(() => {
    fetchErrand();
    const interval = setInterval(fetchErrand, 10000);
    return () => clearInterval(interval);
  }, [id]);

  const fetchErrand = async () => {
    try {
      const response = await customerAPI.getErrand(id!);
      setErrand(response.data.data);
      setError('');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch errand details'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmCompletion = async () => {
    if (!confirm('Confirm that this errand has been completed successfully?')) return;

    setActionLoading(true);
    setFeedback('');
    try {
      const res = await customerAPI.confirmCompletion(id!);
      await fetchErrand();
      setFeedback(res.data?.message || 'Errand marked as completed!');
    } catch (err: any) {
      alert(getErrorMessage(err, 'Failed to confirm completion'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelErrand = async () => {
    const reason = prompt('Optional reason for cancelling this errand:') || undefined;
    setActionLoading(true);
    setFeedback('');
    try {
      const res = await customerAPI.cancelErrand(id!, reason);
      await fetchErrand();
      setFeedback(res.data?.message || 'Errand cancelled successfully');
    } catch (err: any) {
      alert(getErrorMessage(err, 'Failed to cancel errand'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleIncreaseFee = async (e: React.FormEvent) => {
    e.preventDefault();
    const feeVal = parseFloat(newFee);
    if (!Number.isFinite(feeVal) || feeVal <= parseFloat(errand.current_service_fee)) {
      alert('Please enter a fee higher than the current service fee.');
      return;
    }
    setActionLoading(true);
    try {
      const res = await customerAPI.increaseServiceFee(id!, feeVal);
      setNewFee('');
      await fetchErrand();
      setFeedback(res.data?.message || 'Service fee increased');
    } catch (err: any) {
      alert(getErrorMessage(err, 'Failed to update service fee'));
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      searching_worker: 'badge-yellow',
      worker_assigned: 'badge-blue',
      worker_on_way: 'badge-blue',
      worker_arrived: 'badge-blue',
      in_progress: 'badge-blue',
      awaiting_handover: 'badge-yellow',
      awaiting_confirmation: 'badge-yellow',
      completed: 'badge-green',
      cancelled: 'badge-red',
    };
    return badges[status] || 'badge-gray';
  };

  const getStatusText = (status: string) => {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading errand details...</p>
      </div>
    );
  }

  if (!errand) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <p className="text-gray-600">{error || 'Errand not found'}</p>
        <button onClick={() => navigate(-1)} className="btn btn-primary mt-4">
          Go Back
        </button>
      </div>
    );
  }

  const visibleSteps = TIMELINE_STEPS.filter(
    (s) => s.key !== 'awaiting_handover' || errand.handover_required
  );
  const currentStepIndex = visibleSteps.findIndex((s) => s.key === errand.status);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(-1)} className="btn btn-secondary">
            <ArrowLeft className="w-4 h-4 inline mr-2" />
            Back
          </button>
          <button onClick={fetchErrand} className="btn btn-secondary text-sm inline-flex items-center space-x-1">
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{errand.title}</h1>
            <span className={`badge ${getStatusBadge(errand.status)} text-sm`}>
              {getStatusText(errand.status)}
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
          {feedback}
        </div>
      )}

      {/* Status Timeline */}
      {errand.status !== 'cancelled' && (
        <div className="card mb-6 overflow-x-auto">
          <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wider mb-4">
            Errand Progress
          </h2>
          <div className="flex items-center justify-between min-w-[540px]">
            {visibleSteps.map((step, index) => {
              const reached = currentStepIndex >= index;
              return (
                <div key={step.key} className="flex-1 flex flex-col items-center text-center relative">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                      reached
                        ? 'bg-primary-600 text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {index + 1}
                  </div>
                  <span
                    className={`text-xs mt-1.5 ${
                      reached ? 'text-primary-700 font-medium' : 'text-gray-500'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Details */}
      <div className="card mb-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Errand Details</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-gray-600">Description</label>
            <p className="text-gray-900">{errand.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-600">Category</label>
              <p className="text-gray-900 capitalize">{errand.category.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <label className="text-sm text-gray-600">Urgency</label>
              <p className="text-gray-900 capitalize">{errand.urgency}</p>
            </div>
          </div>

          {errand.pickup_location && (
            <div>
              <label className="text-sm text-gray-600 flex items-center space-x-1 mb-1">
                <MapPin className="w-4 h-4" />
                <span>Pickup Location</span>
              </label>
              <p className="text-gray-900">{errand.pickup_location}</p>
              {errand.pickup_lat && errand.pickup_lng && (
                <p className="text-xs text-gray-500 mt-0.5">
                  Coordinates: {errand.pickup_lat}, {errand.pickup_lng}
                </p>
              )}
            </div>
          )}

          {errand.destination_location && (
            <div>
              <label className="text-sm text-gray-600 flex items-center space-x-1 mb-1">
                <MapPin className="w-4 h-4" />
                <span>Destination</span>
              </label>
              <p className="text-gray-900">{errand.destination_location}</p>
            </div>
          )}

          {errand.meeting_location && (
            <div>
              <label className="text-sm text-gray-600 flex items-center space-x-1 mb-1">
                <MapPin className="w-4 h-4" />
                <span>Meeting Location</span>
              </label>
              <p className="text-gray-900">{errand.meeting_location}</p>
            </div>
          )}

          {errand.cancellation_reason && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-xs text-red-700 font-medium">Cancellation Reason</p>
              <p className="text-sm text-red-900">{errand.cancellation_reason}</p>
            </div>
          )}
        </div>
      </div>

      {/* Worker Details */}
      {errand.worker_name && (
        <div className="card mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Assigned Runner</h2>
          <div className="flex items-start space-x-4">
            <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-primary-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 text-lg">{errand.worker_name}</h3>
              {errand.worker_rating !== null && errand.worker_rating !== undefined && (
                <div className="flex items-center space-x-1 mt-1">
                  <Star className="w-4 h-4 text-yellow-500 fill-current" />
                  <span className="text-sm text-gray-600">
                    {parseFloat(errand.worker_rating).toFixed(1)}
                    {errand.worker_completed_tasks !== undefined &&
                      ` • ${errand.worker_completed_tasks} tasks completed`}
                  </span>
                </div>
              )}
              {errand.worker_phone && (
                <div className="flex items-center space-x-2 mt-2">
                  <Phone className="w-4 h-4 text-gray-500" />
                  <span className="text-sm text-gray-600">{errand.worker_phone}</span>
                </div>
              )}
              {errand.worker_verification === 'verified' && (
                <span className="inline-flex items-center mt-2 px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Verified Runner
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payment Details */}
      <div className="card mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center space-x-2">
            <DollarSign className="w-6 h-6 text-primary-600" />
            <span>Fee &amp; Payment Breakdown</span>
          </h2>
          <span className="badge badge-yellow">
            {errand.payment_summary?.payment_integrated
              ? errand.payment_summary.payment_status
              : 'Payment Gateway Not Integrated'}
          </span>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Estimated Expenses:</span>
            <span className="font-medium">₹{parseFloat(errand.estimated_expenses).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Worker Service Fee:</span>
            <span className="font-medium">₹{parseFloat(errand.current_service_fee).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Platform Fee:</span>
            <span className="font-medium">₹{parseFloat(errand.customer_platform_fee).toFixed(2)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-gray-200">
            <span className="font-semibold">Estimated Total:</span>
            <span className="font-bold text-primary-600">
              ₹
              {(
                parseFloat(errand.estimated_expenses) +
                parseFloat(errand.current_service_fee) +
                parseFloat(errand.customer_platform_fee)
              ).toFixed(2)}
            </span>
          </div>
        </div>
        {!errand.payment_summary?.payment_integrated && (
          <p className="text-xs text-gray-600 mt-3 bg-gray-50 border border-gray-200 rounded p-2">
            Online payment processing is not yet integrated. Fee amounts shown are agreed task estimates under temporary no-payment mode.
          </p>
        )}
      </div>

      {/* Increase Fee while searching */}
      {errand.status === 'searching_worker' && (
        <div className="card mb-6">
          <h3 className="font-semibold text-gray-900 mb-2">Boost Service Fee</h3>
          <p className="text-sm text-gray-600 mb-3">
            Increase the worker service fee to attract nearby runners faster.
          </p>
          <form onSubmit={handleIncreaseFee} className="flex flex-col sm:flex-row gap-3">
            <input
              type="number"
              min={parseFloat(errand.current_service_fee) + 1}
              step="1"
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              placeholder={`Current: ₹${parseFloat(errand.current_service_fee).toFixed(0)}`}
              className="input flex-1"
              required
            />
            <button type="submit" disabled={actionLoading} className="btn btn-outline">
              Update Fee
            </button>
          </form>
        </div>
      )}

      {/* Actions */}
      {errand.status === 'awaiting_confirmation' && (
        <div className="card bg-primary-50 border border-primary-200 mb-6">
          <h3 className="font-semibold text-primary-900 mb-2">Action Required</h3>
          <p className="text-sm text-primary-800 mb-4">
            The runner has marked this errand as complete. Please confirm completion to finalize the task.
          </p>
          <button
            onClick={handleConfirmCompletion}
            disabled={actionLoading}
            className="btn btn-primary"
          >
            <CheckCircle className="w-5 h-5 inline mr-2" />
            {actionLoading ? 'Processing...' : 'Confirm Completion'}
          </button>
        </div>
      )}

      {['draft', 'awaiting_payment', 'searching_worker', 'worker_assigned'].includes(errand.status) && (
        <div className="flex justify-end">
          <button
            onClick={handleCancelErrand}
            disabled={actionLoading}
            className="btn bg-red-600 hover:bg-red-700 text-white"
          >
            <XCircle className="w-5 h-5 inline mr-2" />
            {actionLoading ? 'Cancelling...' : 'Cancel Errand'}
          </button>
        </div>
      )}

      {/* Timestamps */}
      <div className="card mt-6 bg-gray-50">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <label className="text-gray-600 flex items-center space-x-1 mb-1">
              <Clock className="w-4 h-4" />
              <span>Created</span>
            </label>
            <p className="text-gray-900">{new Date(errand.created_at).toLocaleString()}</p>
          </div>
          {errand.completed_at && (
            <div>
              <label className="text-gray-600 flex items-center space-x-1 mb-1">
                <CheckCircle className="w-4 h-4" />
                <span>Completed</span>
              </label>
              <p className="text-gray-900">{new Date(errand.completed_at).toLocaleString()}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ErrandDetails;
