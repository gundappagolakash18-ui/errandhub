import { useEffect, useState } from 'react';
import { adminAPI, getErrorMessage } from '../../lib/api';
import { Package, Search, MapPin, AlertCircle } from 'lucide-react';

const ManageErrands = () => {
  const [errands, setErrands] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchErrands();
  }, [statusFilter]);

  const fetchErrands = async () => {
    setError('');
    try {
      const res = await adminAPI.getAllErrands(statusFilter);
      setErrands(res.data.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load errands'));
    } finally {
      setLoading(false);
    }
  };

  const getBadge = (status: string) => {
    if (status === 'completed') return 'badge-green';
    if (status === 'cancelled') return 'badge-red';
    if (['searching_worker', 'awaiting_confirmation', 'awaiting_handover'].includes(status))
      return 'badge-yellow';
    return 'badge-blue';
  };

  const filtered = errands.filter((e) => {
    const q = searchTerm.toLowerCase();
    return (
      e.title.toLowerCase().includes(q) ||
      (e.customer_name || '').toLowerCase().includes(q) ||
      (e.worker_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Manage Errands</h1>
        <p className="text-gray-600">Monitor all customer errands, statuses, and runner assignments</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      <div className="card mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by errand title, customer, or runner..."
              className="input pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input md:w-64"
          >
            <option value="all">All Statuses</option>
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

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading errands...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <Package className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600">No errands match your filters</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((e) => (
            <div key={e.errand_id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-gray-900">{e.title}</h3>
                    <span className={`badge ${getBadge(e.status)} capitalize`}>
                      {e.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">{e.description}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-lg font-bold text-primary-600">
                    ₹{parseFloat(e.current_service_fee).toFixed(2)}
                  </p>
                  <p className="text-xs text-gray-500">Service Fee</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm pt-3 border-t border-gray-100">
                <div>
                  <p className="text-xs text-gray-500">Customer</p>
                  <p className="font-medium text-gray-900">{e.customer_name}</p>
                  <p className="text-xs text-gray-500">{e.customer_phone}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Assigned Runner</p>
                  <p className="font-medium text-gray-900">{e.worker_name || 'Unassigned'}</p>
                  {e.worker_phone && <p className="text-xs text-gray-500">{e.worker_phone}</p>}
                </div>
                <div>
                  <p className="text-xs text-gray-500 flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Pickup</span>
                  </p>
                  <p className="text-gray-900">{e.pickup_location || 'Not specified'}</p>
                  {e.pickup_lat && e.pickup_lng && (
                    <p className="text-xs text-gray-500">
                      ({e.pickup_lat}, {e.pickup_lng})
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ManageErrands;
