import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { authAPI } from './lib/api';

// Auth pages
import Login from './pages/auth/Login';
import RegisterCustomer from './pages/auth/RegisterCustomer';
import RegisterWorker from './pages/auth/RegisterWorker';

// Customer pages
import CustomerDashboard from './pages/customer/Dashboard';
import CreateErrand from './pages/customer/CreateErrand';
import MyErrands from './pages/customer/MyErrands';
import ErrandDetails from './pages/customer/ErrandDetails';
import CustomerProfile from './pages/customer/Profile';

// Worker pages
import WorkerDashboard from './pages/worker/Dashboard';
import AvailableRequests from './pages/worker/AvailableRequests';
import ActiveErrand from './pages/worker/ActiveErrand';
import WorkerEarnings from './pages/worker/Earnings';
import WorkerProfile from './pages/worker/Profile';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import ManageUsers from './pages/admin/ManageUsers';
import ManageErrands from './pages/admin/ManageErrands';
import ManagePayments from './pages/admin/ManagePayments';
import VerifyWorkers from './pages/admin/VerifyWorkers';

// Components
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout';

function App() {
  const { user, token, setAuth } = useAuthStore();

  useEffect(() => {
    if (!token) return;
    authAPI
      .getCurrentUser()
      .then((res) => {
        if (res.data?.data) {
          setAuth(res.data.data, token);
        }
      })
      .catch(() => {
        // 401 handled by interceptor
      });
  }, [token]);

  return (
    <Router>
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={!user ? <Login /> : <Navigate to={`/${user.role}`} />} />
        <Route path="/register/customer" element={!user ? <RegisterCustomer /> : <Navigate to={`/${user.role}`} />} />
        <Route path="/register/worker" element={!user ? <RegisterWorker /> : <Navigate to={`/${user.role}`} />} />

        {/* Customer routes */}
        <Route path="/customer" element={<PrivateRoute role="customer"><Layout /></PrivateRoute>}>
          <Route index element={<CustomerDashboard />} />
          <Route path="create-errand" element={<CreateErrand />} />
          <Route path="my-errands" element={<MyErrands />} />
          <Route path="errands/:id" element={<ErrandDetails />} />
          <Route path="profile" element={<CustomerProfile />} />
        </Route>

        {/* Worker routes */}
        <Route path="/worker" element={<PrivateRoute role="worker"><Layout /></PrivateRoute>}>
          <Route index element={<WorkerDashboard />} />
          <Route path="requests" element={<AvailableRequests />} />
          <Route path="active-errand" element={<ActiveErrand />} />
          <Route path="earnings" element={<WorkerEarnings />} />
          <Route path="profile" element={<WorkerProfile />} />
        </Route>

        {/* Admin routes */}
        <Route path="/admin" element={<PrivateRoute role="admin"><Layout /></PrivateRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="verify-workers" element={<VerifyWorkers />} />
          <Route path="users" element={<ManageUsers />} />
          <Route path="errands" element={<ManageErrands />} />
          <Route path="payments" element={<ManagePayments />} />
        </Route>

        {/* Default redirect */}
        <Route path="/" element={<Navigate to={user ? `/${user.role}` : '/login'} />} />
        <Route path="*" element={<Navigate to={user ? `/${user.role}` : '/login'} />} />
      </Routes>
    </Router>
  );
}

export default App;
