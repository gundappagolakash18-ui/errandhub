import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { customerAPI, getErrorMessage } from '../../lib/api';
import { Package, Plus, Clock, CheckCircle, XCircle, AlertCircle, User } from 'lucide-react';

const ACTIVE_STATUSES = [
  'searching_worker',
  'worker_assigned',
  'worker_on_way',
  'worker_arrived',
  'in_progress',
  'awaiting_handover',
  'awaiting_confirmation',
];

const CustomerDashboard = () => {
  const [errands, setErrands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  });

  useEffect(() => {
    fetchErrands();
  }, []);

  const fetchErrands = async () => {
    setError('');
    try {
      const response = await customerAPI.getMyErrands();
      const errandData = response.data.data || [];
      setErrands(errandData);

      setStats({
        total: errandData.length,
        active: errandData.filter((e: any) => ACTIVE_STATUSES.includes(e.status)).length,
        completed: errandData.filter((e: any) => e.status === 'completed').length,
        cancelled: errandData.filter((e: any) => e.status === 'cancelled').length,
      });
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch errands'));
    } finally {
      setLoading(false);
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

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Customer Dashboard</h1>
          <p className="text-gray-600">Manage your errands and track progress</p>
        </div>
        <Link
          to="/customer/profile"
          className="btn btn-secondary inline-flex items-center space-x-2 self-start"
        >
          <User className="w-4 h-4" />
          <span>Edit Profile</span>
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between">
          <div className="flex items-center space-x-2 text-red-700 text-sm">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
          <button onClick={fetchErrands} className="text-sm font-medium text-red-700 underline">
            Retry
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Errands</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
            <Package className="w-10 h-10 text-primary-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Active</p>
              <p className="text-2xl font-bold text-blue-600">{stats.active}</p>
            </div>
            <Clock className="w-10 h-10 text-blue-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completed</p>
              <p className="text-2xl font-bold text-green-600">{stats.completed}</p>
            </div>
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Cancelled</p>
              <p className="text-2xl font-bold text-red-600">{stats.cancelled}</p>
            </div>
            <XCircle className="w-10 h-10 text-red-600" />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-8">
        <Link to="/customer/create-errand" className="btn btn-primary inline-flex items-center space-x-2">
          <Plus className="w-5 h-5" />
          <span>Create New Errand</span>
        </Link>
      </div>

      {/* Recent Errands */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Recent Errands</h2>
          <Link to="/customer/my-errands" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
            View All →
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            <p className="text-gray-600 mt-4">Loading errands...</p>
          </div>
        ) : errands.length === 0 ? (
          <div className="text-center py-12">
            <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">No errands yet</p>
            <Link to="/customer/create-errand" className="btn btn-primary">
              Create Your First Errand
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {errands.slice(0, 5).map((errand: any) => (
              <Link
                key={errand.errand_id}
                to={`/customer/errands/${errand.errand_id}`}
                className="block p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">{errand.title}</h3>
                    <p className="text-sm text-gray-600 line-clamp-2">{errand.description}</p>
                  </div>
                  <span className={`badge ${getStatusBadge(errand.status)} ml-4`}>
                    {getStatusText(errand.status)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span className="capitalize">{errand.category.replace(/_/g, ' ')}</span>
                  <span>₹{parseFloat(errand.current_service_fee).toFixed(2)}</span>
                </div>
                {errand.worker_name && (
                  <div className="mt-2 text-sm text-gray-600">
                    Runner: <span className="font-medium">{errand.worker_name}</span>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerDashboard;
