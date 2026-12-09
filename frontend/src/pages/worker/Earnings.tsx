import { useEffect, useState } from 'react';
import { workerAPI, getErrorMessage } from '../../lib/api';
import { DollarSign, TrendingUp, Clock, CheckCircle, AlertCircle } from 'lucide-react';

const WorkerEarnings = () => {
  const [earnings, setEarnings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchEarnings();
  }, []);

  const fetchEarnings = async () => {
    try {
      const response = await workerAPI.getEarnings();
      setEarnings(response.data.data);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch earnings'));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading earnings...</p>
      </div>
    );
  }

  const totals = earnings?.totals || {};

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Earnings</h1>
        <p className="text-gray-600">Track your completed task earnings and payout status</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card bg-primary-50 border border-primary-200">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-primary-700">Total Net Earnings</h3>
            <TrendingUp className="w-5 h-5 text-primary-600" />
          </div>
          <p className="text-3xl font-bold text-primary-900">
            ₹{parseFloat(totals.total_net || 0).toFixed(2)}
          </p>
          <p className="text-xs text-primary-600 mt-1">After 10% commission</p>
        </div>

        <div className="card bg-yellow-50 border border-yellow-200">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-yellow-700">Pending Payout</h3>
            <Clock className="w-5 h-5 text-yellow-600" />
          </div>
          <p className="text-3xl font-bold text-yellow-900">
            ₹{parseFloat(totals.pending_payout || 0).toFixed(2)}
          </p>
          <p className="text-xs text-yellow-600 mt-1">Awaiting payout integration</p>
        </div>

        <div className="card bg-green-50 border border-green-200">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-green-700">Completed Payouts</h3>
            <CheckCircle className="w-5 h-5 text-green-600" />
          </div>
          <p className="text-3xl font-bold text-green-900">
            ₹{parseFloat(totals.completed_payout || 0).toFixed(2)}
          </p>
          <p className="text-xs text-green-600 mt-1">Disbursed</p>
        </div>
      </div>

      {/* Commission Info */}
      <div className="card bg-blue-50 border border-blue-200 mb-8">
        <div className="flex items-start space-x-3">
          <DollarSign className="w-6 h-6 text-blue-600 flex-shrink-0" />
          <div>
            <h3 className="font-semibold text-blue-900 mb-1">Commission &amp; Payout Notice</h3>
            <p className="text-sm text-blue-800">
              ErrandHub charges a 10% platform commission on each completed errand. You earn 90% of the service fee. Online payout gateway integration is not yet active, so recorded earnings remain in pending status until payouts are enabled.
            </p>
            <p className="text-xs text-blue-700 mt-2">
              Total Commission Deducted: ₹{parseFloat(totals.total_commission || 0).toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Earnings History */}
      <div className="card">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Earnings History</h2>

        {!earnings?.earnings || earnings.earnings.length === 0 ? (
          <div className="text-center py-8 text-gray-600">
            <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p>No earnings yet</p>
            <p className="text-sm text-gray-500 mt-1">Complete errands to start earning</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Errand</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Gross Fee</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Commission</th>
                  <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Net Earnings</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Date</th>
                </tr>
              </thead>
              <tbody>
                {earnings.earnings.map((earning: any) => (
                  <tr key={earning.earning_id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-gray-900">{earning.errand_title}</p>
                    </td>
                    <td className="py-3 px-4 text-right text-sm text-gray-900">
                      ₹{parseFloat(earning.gross_service_fee).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-sm text-red-600">
                      -₹{parseFloat(earning.commission_amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-sm font-semibold text-green-600">
                      ₹{parseFloat(earning.net_worker_earning).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                          earning.payout_status === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : earning.payout_status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {earning.payout_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {earning.completed_at ? new Date(earning.completed_at).toLocaleDateString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkerEarnings;
