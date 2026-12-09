import { useEffect, useState } from 'react';
import { adminAPI, getErrorMessage } from '../../lib/api';
import { Users, Search, AlertCircle, CheckCircle } from 'lucide-react';

const ManageUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const fetchUsers = async () => {
    setError('');
    try {
      const res = await adminAPI.getAllUsers(roleFilter);
      setUsers(res.data.data || []);
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to fetch users'));
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (userId: string, nextStatus: 'active' | 'suspended') => {
    setActionLoading(userId);
    setError('');
    setFeedback('');
    try {
      await adminAPI.updateUserStatus(userId, nextStatus);
      setFeedback(`User status updated to ${nextStatus}.`);
      await fetchUsers();
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to update user status'));
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone_number || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Manage Users</h1>
        <p className="text-gray-600">View registered customers, runners, and account statuses</p>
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

      <div className="card mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name, email, or phone..."
              className="input pl-10"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input md:w-56"
          >
            <option value="all">All Roles</option>
            <option value="customer">Customers</option>
            <option value="worker">Runners</option>
            <option value="admin">Admins</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading users...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-12">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600">No users found</p>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 text-left text-sm font-semibold text-gray-700">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.user_id} className="border-b border-gray-100 hover:bg-gray-50 text-sm">
                  <td className="py-3 px-4">
                    <p className="font-medium text-gray-900">{u.full_name}</p>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <span className="badge badge-blue capitalize">{u.role}</span>
                  </td>
                  <td className="py-3 px-4 text-gray-700">{u.phone_number || '—'}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`badge ${
                        u.account_status === 'active' ? 'badge-green' : 'badge-red'
                      } capitalize`}
                    >
                      {u.account_status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-600">
                    {u.role === 'worker' ? (
                      <span>
                        {u.verification_status} • {u.operating_area || 'No area'}
                      </span>
                    ) : u.role === 'customer' ? (
                      <span>{u.default_address || 'No default address'}</span>
                    ) : (
                      <span>Administrator</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {u.role !== 'admin' && (
                      <button
                        onClick={() =>
                          handleStatusChange(
                            u.user_id,
                            u.account_status === 'active' ? 'suspended' : 'active'
                          )
                        }
                        disabled={actionLoading === u.user_id}
                        className={`btn text-xs py-1 px-3 ${
                          u.account_status === 'active'
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        {u.account_status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ManageUsers;
