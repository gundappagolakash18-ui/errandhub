import { useEffect, useState } from 'react';
import { adminAPI, getErrorMessage } from '../../lib/api';
import { DollarSign, AlertCircle, Clock } from 'lucide-react';

const ManagePayments = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminAPI
      .getPaymentOverview()
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err, 'Failed to load payment overview')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="text-gray-600 mt-4">Loading payment overview...</p>
      </div>
    );
  }

  const config = data?.payment_config || {};
  const summary = data?.summary || {};
  const earnings = data?.worker_earnings || [];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Payments &amp; Earnings</h1>
        <p className="text-gray-600">Payment gateway integration status and runner earnings ledger</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
          <AlertCircle className="w-5 h-5" />
          <span>{error}</span>
        </div>
      )}

      {/* Integration Status Banner */}
      <div
        className={`card mb-8 border ${
          config.integrationEnabled
            ? 'bg-green-50 border-green-200'
            : 'bg-yellow-50 border-yellow-200'
        }`}
      >
        <div className="flex items-start space-x-3">
          <Clock
            className={`w-6 h-6 flex-shrink-0 mt-0.5 ${
              config.integrationEnabled ? 'text-green-600' : 'text-yellow-600'
            }`}
          />
          <div>
            <h2 className="font-bold text-gray-900">
              {config.integrationEnabled
                ? `Payment Gateway Active (${config.provider})`
                : 'Payment Gateway Not Yet Integrated'}
            </h2>
            <p className="text-sm text-gray-700 mt-1">{config.message}</p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Completed Errands Service Fees</p>
          <p className="text-2xl font-bold text-gray-900">
            ₹{Number(summary.completed_service_fees || 0).toFixed(2)}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Recorded Platform Commission (10%)</p>
          <p className="text-2xl font-bold text-primary-600">
            ₹{Number(summary.total_commission || 0).toFixed(2)}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-600 mb-1">Pending Runner Payouts</p>
          <p className="text-2xl font-bold text-yellow-600">
            ₹{Number(summary.pending_worker_payouts || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Worker Earnings Ledger */}
      <div className="card">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Runner Earnings Ledger</h2>
        {earnings.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-2" />
            <p>No completed errand earnings recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-left text-gray-700">
                  <th className="py-3 px-4">Errand</th>
                  <th className="py-3 px-4">Runner</th>
                  <th className="py-3 px-4 text-right">Gross Fee</th>
                  <th className="py-3 px-4 text-right">Commission</th>
                  <th className="py-3 px-4 text-right">Net Runner</th>
                  <th className="py-3 px-4">Payout Status</th>
                </tr>
              </thead>
              <tbody>
                {earnings.map((row: any) => (
                  <tr key={row.earning_id} className="border-b border-gray-100">
                    <td className="py-3 px-4 font-medium text-gray-900">{row.errand_title}</td>
                    <td className="py-3 px-4">
                      <p className="text-gray-900">{row.worker_name}</p>
                      <p className="text-xs text-gray-500">{row.worker_email}</p>
                    </td>
                    <td className="py-3 px-4 text-right">
                      ₹{parseFloat(row.gross_service_fee).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-red-600">
                      -₹{parseFloat(row.commission_amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-green-600">
                      ₹{parseFloat(row.net_worker_earning).toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="badge badge-yellow capitalize">{row.payout_status}</span>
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

export default ManagePayments;
