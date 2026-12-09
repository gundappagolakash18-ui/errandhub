import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database';
import { AuthRequest, JWTPayload, UserRole } from '../types';

const getJwtSecret = () => process.env.JWT_SECRET || 'your_jwt_secret_key';

// Verify JWT token, verify active account in DB, and attach user to request
export const authenticateToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Access token required',
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as JWTPayload;

    const userResult = await pool.query(
      'SELECT user_id, role, email, account_status FROM users WHERE user_id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Account not found',
      });
    }

    const dbUser = userResult.rows[0];
    if (dbUser.account_status === 'suspended') {
      return res.status(403).json({
        success: false,
        error: 'Account is suspended. Please contact support.',
      });
    }

    if (dbUser.account_status === 'deleted') {
      return res.status(401).json({
        success: false,
        error: 'Account is no longer active',
      });
    }

    req.user = {
      userId: dbUser.user_id,
      role: dbUser.role,
      email: dbUser.email,
    };
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired token',
    });
  }
};

// Middleware to check if user has required role
export const requireRole = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Insufficient permissions',
      });
    }

    next();
  };
};

// Middleware to check if user is a customer
export const requireCustomer = requireRole('customer');

// Middleware to check if user is a worker
export const requireWorker = requireRole('worker');

// Middleware to check if user is an admin
export const requireAdmin = requireRole('admin');

// Generate JWT token
export const generateToken = (payload: JWTPayload): string => {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  } as jwt.SignOptions);
};

// Verify token (for manual verification)
export const verifyToken = (token: string): JWTPayload | null => {
  try {
    return jwt.verify(token, getJwtSecret()) as JWTPayload;
  } catch (error) {
    return null;
  }
};
