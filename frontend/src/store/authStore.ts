import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface User {
  user_id: string;
  full_name: string;
  email: string;
  phone_number: string;
  role: 'customer' | 'worker' | 'admin';
  account_status?: string;
  customer_id?: string;
  worker_id?: string;
  verification_status?: string;
  availability_status?: string;
  profile?: any;
}

interface AuthState {
  user: User | null;
  token: string | null;
  setAuth: (user: User, token: string) => void;
  setToken: (token: string | null) => void;
  updateUser: (user: Partial<User>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => set({ user, token }),
      setToken: (token) => set({ token }),
      updateUser: (partial) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partial } : null,
        })),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: 'errandhub-auth',
    }
  )
);
