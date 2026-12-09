import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminAPI, getErrorMessage } from '../../lib/api';
import {
  Users,
  Package,
  DollarSign,
  AlertCircle,
  ShieldCheck,
  CheckCircle,
  Clock,
} from 'lucide-react';

const AdminDashboard = () => {
  const [stats, setStats] = useState<any>(null);
  const [pendingWorkers, setPendingWorkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    setError('');
    try {
      const [statsRes, pendingRes] = await Promise.all([
        adminAPI.getStats(),
        adminAPI.getPendingVerifications(),
      ]);
      setStats(statsRes.data.data);
      setPendingWorkers(pendingRes.data.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to load admin overview'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading admin dashboard...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
          <p className="text-gray-600">Platform overview, worker verification, and operations</p>
        </div>
        <Link to="/admin/verify-workers" className="btn btn-primary inline-flex items-center space-x-2 self-start">
          <ShieldCheck className="w-4 h-4" />
          <span>Verify Workers ({stats?.pending_verifications || 0})</span>
        </Link>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-red-700 text-sm">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
          <button onClick={fetchOverview} className="underline font-medium">
            Retry
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.total_users || 0}</p>
              <p className="text-xs text-gray-500 mt-1">
                {stats?.total_customers || 0} customers • {stats?.total_workers || 0} runners
              </p>
            </div>
            <Users className="w-10 h-10 text-primary-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Pending Verification</p>
              <p className="text-2xl font-bold text-yellow-600">{stats?.pending_verifications || 0}</p>
              <p className="text-xs text-gray-500 mt-1">
                {stats?.verified_workers || 0} verified • {stats?.online_workers || 0} online
              </p>
            </div>
            <AlertCircle className="w-10 h-10 text-yellow-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Errands</p>
              <p className="text-2xl font-bold text-blue-600">{stats?.total_errands || 0}</p>
              <p className="text-xs text-gray-500 mt-1">
                {stats?.searching_errands || 0} searching • {stats?.active_errands || 0} active
              </p>
            </div>
            <Package className="w-10 h-10 text-blue-600" />
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completed &amp; Commission</p>
              <p className="text-2xl font-bold text-green-600">
                ₹{Number(stats?.total_commission_recorded || 0).toFixed(2)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {stats?.completed_errands || 0} completed errands
              </p>
            </div>
            <DollarSign className="w-10 h-10 text-green-600" />
          </div>
        </div>
      </div>

      {/* Payment Mode Banner */}
      <div className="card bg-blue-50 border border-blue-200 mb-8">
        <div className="flex items-start space-x-3">
          <Clock className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-blue-900">
              Payment Gateway Status:{' '}
              {stats?.payment_integration_enabled ? 'Active' : 'Not Yet Integrated (Temporary No-Payment Mode)'}
            </h3>
            <p className="text-sm text-blue-800 mt-1">
              {stats?.payment_integration_enabled
                ? 'Customers complete payment before matching.'
                : 'New errands enter searching_worker immediately so customer-to-runner matching works end-to-end while payment gateway integration is pending.'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick Links & Pending Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900">Pending Worker Verifications</h2>
            <Link to="/admin/verify-workers" className="text-sm text-primary-600 hover:text-primary-700 font-medium">
              Review All →
            </Link>
          </div>

          {pendingWorkers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-2" />
              <p>All runner verification requests have been reviewed.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingWorkers.slice(0, 5).map((w: any) => (
                <div
                  key={w.worker_id}
                  className="p-3 border border-gray-200 rounded-lg flex items-center justify-between"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{w.full_name}</p>
                    <p className="text-xs text-gray-500">
                      {w.operating_area} • {w.email}
                    </p>
                  </div>
                  <Link to="/admin/verify-workers" className="btn btn-outline text-xs py-1 px-3">
                    Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Management Shortcuts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to="/admin/verify-workers"
              className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
            >
              <ShieldCheck className="w-6 h-6 text-primary-600 mb-2" />
              <h3 className="font-semibold text-gray-900">Verify Runners</h3>
              <p className="text-xs text-gray-600">Approve, reject, or suspend workers</p>
            </Link>

            <Link
              to="/admin/users"
              className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
            >
              <Users className="w-6 h-6 text-blue-600 mb-2" />
              <h3 className="font-semibold text-gray-900">Manage Users</h3>
              <p className="text-xs text-gray-600">View customers &amp; runners</p>
            </Link>

            <Link
              to="/admin/errands"
              className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
            >
              <Package className="w-6 h-6 text-indigo-600 mb-2" />
              <h3 className="font-semibold text-gray-900">Manage Errands</h3>
              <p className="text-xs text-gray-600">Monitor all posted errands</p>
            </Link>

            <Link
              to="/admin/payments"
              className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
            >
              <DollarSign className="w-6 h-6 text-green-600 mb-2" />
              <h3 className="font-semibold text-gray-900">Payments &amp; Earnings</h3>
              <p className="text-xs text-gray-600">Gateway status &amp; commission ledger</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
