import { Response } from 'express';
import type { PoolClient } from 'pg';
import { pool } from '../config/database';
import { AuthRequest } from '../types';
import { sendError, sendSuccess } from '../utils/response';

const userProfileQuery = `
  SELECT u.user_id, u.full_name, u.email, u.phone_number, u.role,
         u.account_status, u.email_verified, u.phone_verified, u.created_at,
         cp.customer_id, cp.profile_photo as customer_photo, cp.default_address, cp.emergency_contact,
         wp.worker_id, wp.profile_photo as worker_photo, wp.verification_status, wp.rejection_reason,
         wp.verified_at, wp.rating_average, wp.total_completed_tasks, wp.completion_percentage,
         wp.availability_status, wp.operating_area
  FROM users u
  LEFT JOIN customer_profiles cp ON u.user_id = cp.user_id
  LEFT JOIN worker_profiles wp ON u.user_id = wp.user_id
  WHERE u.user_id = $1
`;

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

export const getCurrentUser = async (req: AuthRequest, res: Response) => {
  try {
    const userResult = await pool.query(userProfileQuery, [req.user?.userId]);
    if (userResult.rows.length === 0) return sendError(res, 'User not found', 404);
    return sendSuccess(res, formatUserProfileResponse(userResult.rows[0]));
  } catch (error) {
    console.error('Get current user error:', error);
    return sendError(res, 'Failed to fetch user profile', 500);
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    const userId = req.user?.userId;
    const role = req.user?.role;
    const { full_name, phone_number, default_address, emergency_contact, operating_area, profile_photo } = req.body;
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
         SET default_address = CASE WHEN $1::boolean THEN $2 ELSE default_address END,
             emergency_contact = CASE WHEN $3::boolean THEN $4 ELSE emergency_contact END,
             profile_photo = COALESCE($5, profile_photo)
         WHERE user_id = $6`,
        [
          default_address !== undefined,
          default_address !== undefined ? default_address?.trim() || null : null,
          emergency_contact !== undefined,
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

    const updatedResult = await client.query(userProfileQuery, [userId]);
    if (updatedResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'User not found', 404);
    }
    await client.query('COMMIT');
    return sendSuccess(res, formatUserProfileResponse(updatedResult.rows[0]), 'Profile updated successfully');
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    console.error('Update profile error:', error);
    return sendError(res, 'Failed to update profile', 500);
  } finally {
    client?.release();
  }
};
