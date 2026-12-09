import { Response } from 'express';
import { pool } from '../config/database';
import {
  AuthRequest,
  CustomerRegistrationRequest,
  WorkerRegistrationRequest,
  LoginRequest,
} from '../types';
import { hashPassword, comparePassword } from '../utils/password';
import { generateToken } from '../middleware/auth';
import { sendSuccess, sendError } from '../utils/response';

const formatUserProfileResponse = (user: any) => {
  const userData: any = {
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    phone_number: user.phone_number,
    role: user.role,
    account_status: user.account_status,
    email_verified: user.email_verified,
    phone_verified: user.phone_verified,
    created_at: user.created_at,
  };

  if (user.role === 'customer') {
    userData.customer_id = user.customer_id;
    userData.profile = {
      customer_id: user.customer_id,
      profile_photo: user.customer_photo,
      default_address: user.default_address,
      emergency_contact: user.emergency_contact,
    };
  } else if (user.role === 'worker') {
    userData.worker_id = user.worker_id;
    userData.verification_status = user.verification_status;
    userData.availability_status = user.availability_status;
    userData.profile = {
      worker_id: user.worker_id,
      profile_photo: user.worker_photo,
      verification_status: user.verification_status,
      rejection_reason: user.rejection_reason,
      verified_at: user.verified_at,
      rating_average: parseFloat(user.rating_average || '0'),
      total_completed_tasks: user.total_completed_tasks || 0,
      completion_percentage: parseFloat(user.completion_percentage || '0'),
      availability_status: user.availability_status,
      operating_area: user.operating_area,
    };
  }

  return userData;
};

/**
 * Customer Registration
 */
export const registerCustomer = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const {
      full_name,
      email,
      phone_number,
      password,
      default_address,
      emergency_contact,
    }: CustomerRegistrationRequest & {
      default_address?: string;
      emergency_contact?: string;
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone_number.trim();

    await client.query('BEGIN');

    const existingUser = await client.query(
      'SELECT user_id FROM users WHERE LOWER(email) = $1 OR phone_number = $2',
      [normalizedEmail, normalizedPhone]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Email or phone number already registered', 409);
    }

    const password_hash = await hashPassword(password);

    const userResult = await client.query(
      `INSERT INTO users (full_name, email, phone_number, password_hash, role, phone_verified)
       VALUES ($1, $2, $3, $4, 'customer', false)
       RETURNING user_id, full_name, email, phone_number, role, account_status, email_verified, phone_verified, created_at`,
      [full_name.trim(), normalizedEmail, normalizedPhone, password_hash]
    );

    const user = userResult.rows[0];

    const profileResult = await client.query(
      `INSERT INTO customer_profiles (user_id, default_address, emergency_contact)
       VALUES ($1, $2, $3)
       RETURNING customer_id, profile_photo, default_address, emergency_contact`,
      [user.user_id, default_address?.trim() || null, emergency_contact?.trim() || null]
    );

    await client.query('COMMIT');

    const token = generateToken({
      userId: user.user_id,
      role: 'customer',
      email: user.email,
    });

    return sendSuccess(
      res,
      {
        user: {
          ...user,
          customer_id: profileResult.rows[0].customer_id,
          profile: profileResult.rows[0],
        },
        token,
      },
      'Customer registered successfully',
      201
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Customer registration error:', error);
    return sendError(res, 'Registration failed', 500);
  } finally {
    client.release();
  }
};

/**
 * Worker Registration
 */
export const registerWorker = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const {
      full_name,
      email,
      phone_number,
      password,
      operating_area,
      profile_photo,
      document_type,
      document_number,
      verification_reference,
    }: WorkerRegistrationRequest & {
      document_type?: string;
      document_number?: string;
      verification_reference?: string;
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone_number.trim();

    await client.query('BEGIN');

    const existingUser = await client.query(
      'SELECT user_id FROM users WHERE LOWER(email) = $1 OR phone_number = $2',
      [normalizedEmail, normalizedPhone]
    );

    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Email or phone number already registered', 409);
    }

    const password_hash = await hashPassword(password);

    const userResult = await client.query(
      `INSERT INTO users (full_name, email, phone_number, password_hash, role, phone_verified)
       VALUES ($1, $2, $3, $4, 'worker', false)
       RETURNING user_id, full_name, email, phone_number, role, account_status, email_verified, phone_verified, created_at`,
      [full_name.trim(), normalizedEmail, normalizedPhone, password_hash]
    );

    const user = userResult.rows[0];

    const profileResult = await client.query(
      `INSERT INTO worker_profiles (user_id, profile_photo, operating_area, verification_status, availability_status)
       VALUES ($1, $2, $3, 'pending', 'offline')
       RETURNING worker_id, profile_photo, verification_status, availability_status, operating_area, rating_average, total_completed_tasks, completion_percentage`,
      [user.user_id, profile_photo || null, operating_area.trim()]
    );

    const workerProfile = profileResult.rows[0];

    if (document_type || document_number || verification_reference) {
      await client.query(
        `INSERT INTO worker_verifications (worker_id, provider, verification_reference, document_type, document_number, full_legal_name, status)
         VALUES ($1, 'manual_submission', $2, $3, $4, $5, 'pending')`,
        [
          workerProfile.worker_id,
          verification_reference?.trim() || null,
          document_type?.trim() || 'government_id',
          document_number?.trim() || null,
          full_name.trim(),
        ]
      );
    }

    await client.query('COMMIT');

    const token = generateToken({
      userId: user.user_id,
      role: 'worker',
      email: user.email,
    });

    return sendSuccess(
      res,
      {
        user: {
          ...user,
          worker_id: workerProfile.worker_id,
          verification_status: workerProfile.verification_status,
          availability_status: workerProfile.availability_status,
          profile: {
            ...workerProfile,
            rating_average: parseFloat(workerProfile.rating_average || '0'),
            completion_percentage: parseFloat(workerProfile.completion_percentage || '0'),
          },
        },
        token,
      },
      'Worker registered successfully. Verification is pending.',
      201
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Worker registration error:', error);
    return sendError(res, 'Registration failed', 500);
  } finally {
    client.release();
  }
};

/**
 * Login
 */
export const login = async (req: AuthRequest, res: Response) => {
  try {
    const { email, password }: LoginRequest = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const userResult = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.password_hash, u.role, 
              u.account_status, u.email_verified, u.phone_verified, u.created_at,
              cp.customer_id, cp.profile_photo as customer_photo, cp.default_address, cp.emergency_contact,
              wp.worker_id, wp.profile_photo as worker_photo, wp.verification_status, wp.rejection_reason,
              wp.verified_at, wp.rating_average, wp.total_completed_tasks, wp.completion_percentage,
              wp.availability_status, wp.operating_area
       FROM users u
       LEFT JOIN customer_profiles cp ON u.user_id = cp.user_id
       LEFT JOIN worker_profiles wp ON u.user_id = wp.user_id
       WHERE LOWER(u.email) = $1`,
      [normalizedEmail]
    );

    if (userResult.rows.length === 0) {
      return sendError(res, 'Invalid email or password', 401);
    }

    const user = userResult.rows[0];

    if (user.account_status === 'suspended') {
      return sendError(res, 'Account is suspended. Please contact support.', 403);
    }

    if (user.account_status === 'deleted') {
      return sendError(res, 'Account not found', 404);
    }

    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      return sendError(res, 'Invalid email or password', 401);
    }

    const token = generateToken({
      userId: user.user_id,
      role: user.role,
      email: user.email,
    });

    return sendSuccess(
      res,
      {
        user: formatUserProfileResponse(user),
        token,
      },
      'Login successful'
    );
  } catch (error) {
    console.error('Login error:', error);
    return sendError(res, 'Login failed', 500);
  }
};

/**
 * Get Current User Profile
 */
export const getCurrentUser = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const userResult = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.role, 
              u.account_status, u.email_verified, u.phone_verified, u.created_at,
              cp.customer_id, cp.profile_photo as customer_photo, cp.default_address, cp.emergency_contact,
              wp.worker_id, wp.profile_photo as worker_photo, wp.verification_status, wp.rejection_reason,
              wp.verified_at, wp.rating_average, wp.total_completed_tasks, wp.completion_percentage,
              wp.availability_status, wp.operating_area
       FROM users u
       LEFT JOIN customer_profiles cp ON u.user_id = cp.user_id
       LEFT JOIN worker_profiles wp ON u.user_id = wp.user_id
       WHERE u.user_id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return sendError(res, 'User not found', 404);
    }

    return sendSuccess(res, formatUserProfileResponse(userResult.rows[0]));
  } catch (error) {
    console.error('Get current user error:', error);
    return sendError(res, 'Failed to fetch user profile', 500);
  }
};

/**
 * Update Current User Profile (customer, worker, or admin)
 */
export const updateProfile = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    const {
      full_name,
      phone_number,
      default_address,
      emergency_contact,
      operating_area,
      profile_photo,
    } = req.body;

    await client.query('BEGIN');

    if (phone_number) {
      const existingPhone = await client.query(
        'SELECT user_id FROM users WHERE phone_number = $1 AND user_id != $2',
        [phone_number.trim(), userId]
      );
      if (existingPhone.rows.length > 0) {
        await client.query('ROLLBACK');
        return sendError(res, 'Phone number is already registered to another account', 409);
      }
    }

    if (full_name !== undefined || phone_number !== undefined) {
      await client.query(
        `UPDATE users
         SET full_name = COALESCE($1, full_name),
             phone_number = COALESCE($2, phone_number),
             updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $3`,
        [full_name?.trim() || null, phone_number?.trim() || null, userId]
      );
    }

    if (role === 'customer') {
      await client.query(
        `UPDATE customer_profiles
         SET default_address = COALESCE($1, default_address),
             emergency_contact = COALESCE($2, emergency_contact),
             profile_photo = COALESCE($3, profile_photo)
         WHERE user_id = $4`,
        [
          default_address !== undefined ? default_address?.trim() || null : null,
          emergency_contact !== undefined ? emergency_contact?.trim() || null : null,
          profile_photo !== undefined ? profile_photo || null : null,
          userId,
        ]
      );
    } else if (role === 'worker') {
      await client.query(
        `UPDATE worker_profiles
         SET operating_area = COALESCE($1, operating_area),
             profile_photo = COALESCE($2, profile_photo),
             updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $3`,
        [
          operating_area !== undefined ? operating_area?.trim() || null : null,
          profile_photo !== undefined ? profile_photo || null : null,
          userId,
        ]
      );
    }

    const updatedResult = await client.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.role, 
              u.account_status, u.email_verified, u.phone_verified, u.created_at,
              cp.customer_id, cp.profile_photo as customer_photo, cp.default_address, cp.emergency_contact,
              wp.worker_id, wp.profile_photo as worker_photo, wp.verification_status, wp.rejection_reason,
              wp.verified_at, wp.rating_average, wp.total_completed_tasks, wp.completion_percentage,
              wp.availability_status, wp.operating_area
       FROM users u
       LEFT JOIN customer_profiles cp ON u.user_id = cp.user_id
       LEFT JOIN worker_profiles wp ON u.user_id = wp.user_id
       WHERE u.user_id = $1`,
      [userId]
    );

    await client.query('COMMIT');

    return sendSuccess(
      res,
      formatUserProfileResponse(updatedResult.rows[0]),
      'Profile updated successfully'
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update profile error:', error);
    return sendError(res, 'Failed to update profile', 500);
  } finally {
    client.release();
  }
};

/**
 * Verify OTP (Placeholder - integrate with SMS provider)
 */
export const verifyOTP = async (req: AuthRequest, res: Response) => {
  try {
    const { otp } = req.body;
    const userId = req.user?.userId;

    // Placeholder until SMS/OTP provider is integrated
    if (!/^\d{6}$/.test(otp)) {
      return sendError(res, 'Invalid OTP format', 400);
    }

    await pool.query(
      'UPDATE users SET phone_verified = true WHERE user_id = $1',
      [userId]
    );

    return sendSuccess(res, null, 'Phone number verified successfully');
  } catch (error) {
    console.error('OTP verification error:', error);
    return sendError(res, 'OTP verification failed', 500);
  }
};
