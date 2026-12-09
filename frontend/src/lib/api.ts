import axios from 'axios';
import { useAuthStore } from '../store/authStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getErrorMessage = (error: any, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (data?.details && Array.isArray(data.details) && data.details.length > 0) {
    return data.details.map((d: any) => d.message || d.msg).filter(Boolean).join(', ');
  }
  return data?.error || data?.message || error?.message || fallback;
};

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthRequest =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (error.response?.status === 401 && !isAuthRequest) {
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),

  registerCustomer: (data: any) =>
    api.post('/auth/register/customer', data),

  registerWorker: (data: any) =>
    api.post('/auth/register/worker', data),

  getCurrentUser: () =>
    api.get('/auth/me'),

  updateProfile: (data: any) =>
    api.put('/auth/profile', data),
};

// Customer API
export const customerAPI = {
  createErrand: (data: any) =>
    api.post('/errands', data),

  getMyErrands: () =>
    api.get('/errands/my-errands'),

  getErrand: (id: string) =>
    api.get(`/errands/${id}`),

  increaseServiceFee: (id: string, newFee: number) =>
    api.post(`/errands/${id}/increase-fee`, { new_service_fee: newFee }),

  cancelErrand: (id: string, reason?: string) =>
    api.post(`/errands/${id}/cancel`, { reason }),

  confirmCompletion: (id: string) =>
    api.post(`/errands/${id}/confirm`),
};

// Worker API
export const workerAPI = {
  getProfile: () =>
    api.get('/worker/profile'),

  submitVerification: (data: {
    document_type: string;
    document_number: string;
    verification_reference?: string;
    full_legal_name?: string;
    operating_area?: string;
    notes?: string;
  }) => api.post('/worker/verification', data),

  updateAvailability: (status: 'online' | 'offline' | 'busy') =>
    api.post('/worker/availability', { availability_status: status }),

  getNearbyErrands: () =>
    api.get('/worker/requests'),

  getActiveErrand: () =>
    api.get('/worker/active-errand'),

  getWorkerErrands: () =>
    api.get('/worker/errands'),

  acceptErrand: (id: string) =>
    api.post(`/worker/errands/${id}/accept`),

  rejectErrand: (id: string) =>
    api.post(`/worker/errands/${id}/reject`),

  updateLocation: (latitude: number, longitude: number, accuracy?: number) =>
    api.post('/worker/location', { latitude, longitude, accuracy }),

  updateErrandStatus: (id: string, status: string) =>
    api.post(`/worker/errands/${id}/status`, { status }),

  getEarnings: () =>
    api.get('/worker/earnings'),
};

// Admin API
export const adminAPI = {
  getStats: () =>
    api.get('/admin/stats'),

  getPendingVerifications: () =>
    api.get('/admin/verifications/pending'),

  getAllWorkers: () =>
    api.get('/admin/workers'),

  getWorkerDetails: (workerId: string) =>
    api.get(`/admin/workers/${workerId}`),

  approveWorker: (workerId: string) =>
    api.post(`/admin/workers/${workerId}/approve`),

  rejectWorker: (workerId: string, reason: string) =>
    api.post(`/admin/workers/${workerId}/reject`, { reason }),

  toggleWorkerStatus: (workerId: string, status: 'verified' | 'suspended', reason?: string) =>
    api.post(`/admin/workers/${workerId}/status`, { status, reason }),

  getAllUsers: (role?: string) =>
    api.get('/admin/users', { params: role && role !== 'all' ? { role } : undefined }),

  updateUserStatus: (userId: string, account_status: 'active' | 'suspended') =>
    api.post(`/admin/users/${userId}/status`, { account_status }),

  getAllErrands: (status?: string) =>
    api.get('/admin/errands', { params: status && status !== 'all' ? { status } : undefined }),

  getPaymentOverview: () =>
    api.get('/admin/payments'),
};

export default api;
