import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2, PackageCheck } from 'lucide-react';
import { useAuthStore } from './store/authStore';
import { authAPI } from './lib/api';
import { supabase } from './lib/supabase';
import Login from './pages/auth/Login';
import RegisterCustomer from './pages/auth/RegisterCustomer';
import RegisterWorker from './pages/auth/RegisterWorker';
import AuthCallback from './pages/auth/AuthCallback';
import ResetPassword from './pages/auth/ResetPassword';
import CustomerDashboard from './pages/customer/Dashboard';
import CreateErrand from './pages/customer/CreateErrand';
import MyErrands from './pages/customer/MyErrands';
import ErrandDetails from './pages/customer/ErrandDetails';
import CustomerProfile from './pages/customer/Profile';
import WorkerDashboard from './pages/worker/Dashboard';
import AvailableRequests from './pages/worker/AvailableRequests';
import ActiveErrand from './pages/worker/ActiveErrand';
import WorkerEarnings from './pages/worker/Earnings';
import WorkerProfile from './pages/worker/Profile';
import AdminDashboard from './pages/admin/Dashboard';
import ManageUsers from './pages/admin/ManageUsers';
import ManageErrands from './pages/admin/ManageErrands';
import ManagePayments from './pages/admin/ManagePayments';
import VerifyWorkers from './pages/admin/VerifyWorkers';
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout';

function App() {
  const { user, setAuth, setToken, logout } = useAuthStore();
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    let active = true;
    const initializeAuth = async () => {
      const standaloneAuthPage = ['/auth/callback', '/reset-password'].includes(window.location.pathname);
      if (standaloneAuthPage) {
        setInitializing(false);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (!data.session) {
        logout();
        setInitializing(false);
        return;
      }
      setToken(data.session.access_token);
      try {
        const response = await authAPI.getCurrentUser();
        if (active && response.data?.data) setAuth(response.data.data, data.session.access_token);
      } catch {
        if (active) logout();
      } finally {
        if (active) setInitializing(false);
      }
    };
    void initializeAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') logout();
      if (event === 'TOKEN_REFRESHED' && session) setToken(session.access_token);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [logout, setAuth, setToken]);

  if (initializing) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#f3f6f1]" role="status">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-700 text-white shadow-xl">
            <PackageCheck className="h-7 w-7" />
          </span>
          <Loader2 className="mx-auto mt-5 h-5 w-5 animate-spin text-primary-600" />
          <p className="mt-3 text-sm font-semibold text-primary-900">Opening your workspace…</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={!user ? <Login /> : <Navigate to={`/${user.role}`} />} />
        <Route path="/register/customer" element={!user ? <RegisterCustomer /> : <Navigate to={`/${user.role}`} />} />
        <Route path="/register/worker" element={!user ? <RegisterWorker /> : <Navigate to={`/${user.role}`} />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route path="/customer" element={<PrivateRoute role="customer"><Layout /></PrivateRoute>}>
          <Route index element={<CustomerDashboard />} />
          <Route path="create-errand" element={<CreateErrand />} />
          <Route path="my-errands" element={<MyErrands />} />
          <Route path="errands/:id" element={<ErrandDetails />} />
          <Route path="profile" element={<CustomerProfile />} />
        </Route>

        <Route path="/worker" element={<PrivateRoute role="worker"><Layout /></PrivateRoute>}>
          <Route index element={<WorkerDashboard />} />
          <Route path="requests" element={<AvailableRequests />} />
          <Route path="active-errand" element={<ActiveErrand />} />
          <Route path="earnings" element={<WorkerEarnings />} />
          <Route path="profile" element={<WorkerProfile />} />
        </Route>

        <Route path="/admin" element={<PrivateRoute role="admin"><Layout /></PrivateRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="verify-workers" element={<VerifyWorkers />} />
          <Route path="users" element={<ManageUsers />} />
          <Route path="errands" element={<ManageErrands />} />
          <Route path="payments" element={<ManagePayments />} />
        </Route>

        <Route path="/" element={<Navigate to={user ? `/${user.role}` : '/login'} />} />
        <Route path="*" element={<Navigate to={user ? `/${user.role}` : '/login'} />} />
      </Routes>
    </Router>
  );
}

export default App;
