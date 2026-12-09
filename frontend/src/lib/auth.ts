import { authAPI } from './api';
import { supabase } from './supabase';
import { useAuthStore, type User } from '../store/authStore';

export const PENDING_PROFILE_KEY = 'errandhub-pending-profile';

export interface PendingProfile {
  full_name?: string;
  phone_number?: string;
  role: 'customer' | 'worker';
  operating_area?: string;
  document_type?: string;
  document_number?: string;
}

export const syncUserFromSession = async (accessToken: string): Promise<User> => {
  const { setAuth, setToken } = useAuthStore.getState();
  setToken(accessToken);
  const response = await authAPI.getCurrentUser();
  const user = response.data.data as User;
  setAuth(user, accessToken);
  return user;
};

export const signOut = async () => {
  await supabase.auth.signOut();
  useAuthStore.getState().logout();
};
