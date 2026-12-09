import { NextFunction, Response } from 'express';
import { getSupabaseClient } from '../config/supabase';
import { findOrCreatePublicUser } from '../services/userProvisioning';
import { AuthRequest, UserRole } from '../types';

export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ success: false, error: 'Access token required' });
  }

  try {
    const { data, error } = await getSupabaseClient().auth.getUser(token);
    if (error || !data.user) {
      return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
    if (!data.user.email_confirmed_at) {
      return res.status(403).json({ success: false, error: 'Please verify your email before continuing' });
    }

    const dbUser = await findOrCreatePublicUser(data.user);
    if (dbUser.account_status === 'suspended') {
      return res.status(403).json({ success: false, error: 'Account is suspended. Please contact support.' });
    }
    if (dbUser.account_status === 'deleted') {
      return res.status(401).json({ success: false, error: 'Account is no longer active' });
    }

    req.user = { userId: dbUser.user_id, role: dbUser.role, email: dbUser.email };
    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Insufficient permissions' });
    }
    next();
  };
};

export const requireCustomer = requireRole('customer');
export const requireWorker = requireRole('worker');
export const requireAdmin = requireRole('admin');
