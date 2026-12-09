import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { customerAPI, getErrorMessage } from '../../lib/api';
import { Package, Search, Filter, AlertCircle } from 'lucide-react';

const MyErrands = () => {
  const [errands, setErrands] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    fetchErrands();
  }, []);

  const fetchErrands = async () => {
    setError('');
    try {
      const response = await customerAPI.getMyErrands();
      setErrands(response.data.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch errands'));
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      draft: 'badge-gray',
      awaiting_payment: 'badge-yellow',
      searching_worker: 'badge-yellow',
      worker_assigned: 'badge-blue',
      worker_on_way: 'badge-blue',
      worker_arrived: 'badge-blue',
      in_progress: 'badge-blue',
      awaiting_handover: 'badge-yellow',
      awaiting_confirmation: 'badge-yellow',
      completed: 'badge-green',
      cancelled: 'badge-red',
      disputed: 'badge-red',
    };
    return badges[status] || 'badge-gray';
  };

  const getStatusText = (status: string) => {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const filteredErrands = errands.filter((errand: any) => {
    const matchesSearch =
      errand.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      errand.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || errand.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">My Errands</h1>
          <p className="text-gray-600">View and manage all your errands</p>
        </div>
        <Link to="/customer/create-errand" className="btn btn-primary self-start">
          + Create Errand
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

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search errands..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>
          <div className="w-full md:w-64">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="input pl-10"
              >
                <option value="all">All Status</option>
                <option value="searching_worker">Searching Worker</option>
                <option value="worker_assigned">Worker Assigned</option>
                <option value="worker_on_way">Worker On Way</option>
                <option value="worker_arrived">Worker Arrived</option>
                <option value="in_progress">In Progress</option>
                <option value="awaiting_handover">Awaiting Handover</option>
                <option value="awaiting_confirmation">Awaiting Confirmation</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Errands List */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading errands...</p>
        </div>
      ) : filteredErrands.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 mb-4">
            {searchTerm || filterStatus !== 'all' ? 'No errands match your filters' : 'No errands yet'}
          </p>
          {!searchTerm && filterStatus === 'all' && (
            <Link to="/customer/create-errand" className="btn btn-primary">
              Create Your First Errand
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredErrands.map((errand: any) => (
            <Link
              key={errand.errand_id}
              to={`/customer/errands/${errand.errand_id}`}
              className="block card hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900 text-lg">{errand.title}</h3>
                    <span className={`badge ${getStatusBadge(errand.status)}`}>
                      {getStatusText(errand.status)}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-3">{errand.description}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-500 mb-1">Category</p>
                  <p className="font-medium text-gray-900 capitalize">{errand.category.replace(/_/g, ' ')}</p>
                </div>
                <div>
                  <p className="text-gray-500 mb-1">Service Fee</p>
                  <p className="font-medium text-gray-900">₹{parseFloat(errand.current_service_fee).toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-gray-500 mb-1">Urgency</p>
                  <p className="font-medium text-gray-900 capitalize">{errand.urgency}</p>
                </div>
                <div>
                  <p className="text-gray-500 mb-1">Created</p>
                  <p className="font-medium text-gray-900">
                    {new Date(errand.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {errand.worker_name && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Assigned Runner:</span>
                    <span className="text-sm font-medium text-gray-900">{errand.worker_name}</span>
                    {errand.worker_rating !== null && errand.worker_rating !== undefined && (
                      <span className="text-sm text-yellow-600">★ {parseFloat(errand.worker_rating).toFixed(1)}</span>
                    )}
                  </div>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyErrands;
