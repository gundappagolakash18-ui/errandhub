import { useEffect, useState } from 'react';
import { adminAPI, getErrorMessage } from '../../lib/api';
import {
  CheckCircle,
  XCircle,
  User,
  Phone,
  Mail,
  MapPin,
  Clock,
  AlertCircle,
  ShieldOff,
  ShieldCheck,
  FileText,
} from 'lucide-react';

const VerifyWorkers = () => {
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [pendingWorkers, setPendingWorkers] = useState<any[]>([]);
  const [allWorkers, setAllWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    setError('');
    try {
      const [pendingRes, allRes] = await Promise.all([
        adminAPI.getPendingVerifications(),
        adminAPI.getAllWorkers(),
      ]);
      setPendingWorkers(pendingRes.data.data || []);
      setAllWorkers(allRes.data.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch workers'));
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (workerId: string) => {
    setActionLoading(workerId);
    setError('');
    setFeedback('');
    try {
      await adminAPI.approveWorker(workerId);
      setFeedback('Worker approved successfully!');
      await fetchWorkers();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to approve worker'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (workerId: string) => {
    const reason = prompt('Enter rejection reason (required):');
    if (!reason || !reason.trim()) {
      alert('Please provide a rejection reason.');
      return;
    }

    setActionLoading(workerId);
    setError('');
    setFeedback('');
    try {
      await adminAPI.rejectWorker(workerId, reason.trim());
      setFeedback('Worker verification rejected.');
      await fetchWorkers();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to reject worker'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleStatus = async (workerId: string, nextStatus: 'verified' | 'suspended') => {
    const reason =
      nextStatus === 'suspended'
        ? prompt('Optional reason for suspending this runner:') || undefined
        : undefined;

    setActionLoading(workerId);
    setError('');
    setFeedback('');
    try {
      await adminAPI.toggleWorkerStatus(workerId, nextStatus, reason);
      setFeedback(`Worker status updated to ${nextStatus}.`);
      await fetchWorkers();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update worker status'));
    } finally {
      setActionLoading(null);
    }
  };

  const getBadge = (status: string) => {
    switch (status) {
      case 'verified':
        return 'badge-green';
      case 'rejected':
      case 'suspended':
        return 'badge-red';
      default:
        return 'badge-yellow';
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading workers...</p>
      </div>
    );
  }

  const displayed = tab === 'pending' ? pendingWorkers : allWorkers;

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Worker Verifications</h1>
          <p className="text-gray-600">Review, approve, reject, suspend, or reactivate runners</p>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => setTab('pending')}
            className={`btn text-sm ${tab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Pending ({pendingWorkers.length})
          </button>
          <button
            onClick={() => setTab('all')}
            className={`btn text-sm ${tab === 'all' ? 'btn-primary' : 'btn-secondary'}`}
          >
            All Runners ({allWorkers.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-2 text-green-800 text-sm">
          <CheckCircle className="w-5 h-5" />
          <span>{feedback}</span>
        </div>
      )}

      {displayed.length === 0 ? (
        <div className="card text-center py-12">
          <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">
            {tab === 'pending' ? 'No pending verifications' : 'No registered runners found'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {displayed.map((worker) => (
            <div key={worker.worker_id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-primary-100 rounded-full flex items-center justify-center">
                    <User className="w-7 h-7 text-primary-600" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">{worker.full_name}</h3>
                    <div className="flex flex-wrap gap-2 mt-1">
                      <span className={`badge ${getBadge(worker.verification_status)} capitalize`}>
                        {String(worker.verification_status).replace(/_/g, ' ')}
                      </span>
                      {worker.availability_status && (
                        <span className="badge badge-gray capitalize">
                          {worker.availability_status}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4 text-sm">
                <div className="flex items-center space-x-2 text-gray-600">
                  <Mail className="w-4 h-4" />
                  <span>{worker.email}</span>
                </div>
                <div className="flex items-center space-x-2 text-gray-600">
                  <Phone className="w-4 h-4" />
                  <span>{worker.phone_number}</span>
                </div>
                <div className="flex items-center space-x-2 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  <span>{worker.operating_area || 'Not specified'}</span>
                </div>
                <div className="flex items-center space-x-2 text-gray-600">
                  <Clock className="w-4 h-4" />
                  <span>Registered: {new Date(worker.created_at).toLocaleDateString()}</span>
                </div>
              </div>

              {(worker.document_type || worker.document_number) && (
                <div className="p-3 bg-gray-50 rounded-lg mb-4 text-sm">
                  <p className="font-medium text-gray-800 flex items-center space-x-1.5">
                    <FileText className="w-4 h-4 text-primary-600" />
                    <span>
                      Submitted Document: {String(worker.document_type || '').replace(/_/g, ' ')}
                      {worker.document_number ? ` — ${worker.document_number}` : ''}
                    </span>
                  </p>
                  {worker.notes && <p className="text-xs text-gray-600 mt-1">Notes: {worker.notes}</p>}
                </div>
              )}

              {worker.rejection_reason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg mb-4 text-xs text-red-800">
                  Reason: {worker.rejection_reason}
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200">
                {['pending', 'under_review', 'not_started', 'rejected'].includes(
                  worker.verification_status
                ) && (
                  <>
                    <button
                      onClick={() => handleReject(worker.worker_id)}
                      disabled={actionLoading === worker.worker_id}
                      className="btn bg-red-600 hover:bg-red-700 text-white flex-1"
                    >
                      <XCircle className="w-4 h-4 inline mr-1.5" />
                      Reject
                    </button>
                    <button
                      onClick={() => handleApprove(worker.worker_id)}
                      disabled={actionLoading === worker.worker_id}
                      className="btn btn-primary flex-1"
                    >
                      <CheckCircle className="w-4 h-4 inline mr-1.5" />
                      {actionLoading === worker.worker_id ? 'Processing...' : 'Approve Runner'}
                    </button>
                  </>
                )}

                {worker.verification_status === 'verified' && (
                  <button
                    onClick={() => handleToggleStatus(worker.worker_id, 'suspended')}
                    disabled={actionLoading === worker.worker_id}
                    className="btn bg-red-600 hover:bg-red-700 text-white"
                  >
                    <ShieldOff className="w-4 h-4 inline mr-1.5" />
                    Suspend Runner
                  </button>
                )}

                {worker.verification_status === 'suspended' && (
                  <button
                    onClick={() => handleToggleStatus(worker.worker_id, 'verified')}
                    disabled={actionLoading === worker.worker_id}
                    className="btn bg-green-600 hover:bg-green-700 text-white"
                  >
                    <ShieldCheck className="w-4 h-4 inline mr-1.5" />
                    Reactivate Runner
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default VerifyWorkers;
