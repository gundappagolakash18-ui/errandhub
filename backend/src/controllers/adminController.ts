import { Response } from 'express';
import { pool } from '../config/database';
import { AuthRequest } from '../types';
import { sendSuccess, sendError } from '../utils/response';
import { getPaymentConfig, getErrandPaymentSummary } from '../services/paymentModeService';

const logAdminAction = async (
  client: any,
  adminId: string | undefined,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, any> = {}
) => {
  if (!adminId) return;
  await client.query(
    `INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [adminId, action, targetType, targetId, JSON.stringify(details)]
  );
};

/**
 * Admin dashboard overview stats
 */
export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  try {
    const statsResult = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM users WHERE account_status != 'deleted') as total_users,
        (SELECT COUNT(*)::int FROM users WHERE role = 'customer' AND account_status != 'deleted') as total_customers,
        (SELECT COUNT(*)::int FROM users WHERE role = 'worker' AND account_status != 'deleted') as total_workers,
        (SELECT COUNT(*)::int FROM worker_profiles WHERE verification_status IN ('pending', 'under_review')) as pending_verifications,
        (SELECT COUNT(*)::int FROM worker_profiles WHERE verification_status = 'verified') as verified_workers,
        (SELECT COUNT(*)::int FROM worker_profiles WHERE availability_status = 'online') as online_workers,
        (SELECT COUNT(*)::int FROM errands) as total_errands,
        (SELECT COUNT(*)::int FROM errands WHERE status = 'searching_worker') as searching_errands,
        (SELECT COUNT(*)::int FROM errands WHERE status IN ('worker_assigned', 'worker_on_way', 'worker_arrived', 'in_progress', 'awaiting_handover', 'awaiting_confirmation')) as active_errands,
        (SELECT COUNT(*)::int FROM errands WHERE status = 'completed') as completed_errands,
        (SELECT COUNT(*)::int FROM errands WHERE status = 'cancelled') as cancelled_errands,
        (SELECT COALESCE(SUM(commission_amount), 0)::float FROM worker_earnings) as total_commission_recorded,
        (SELECT COALESCE(SUM(net_worker_earning), 0)::float FROM worker_earnings) as total_worker_earnings_recorded
    `);

    const paymentConfig = getPaymentConfig();

    return sendSuccess(res, {
      ...statsResult.rows[0],
      payment_integration_enabled: paymentConfig.integrationEnabled,
      payment_mode: paymentConfig.mode,
    });
  } catch (error) {
    console.error('Get admin stats error:', error);
    return sendError(res, 'Failed to fetch dashboard stats', 500);
  }
};

/**
 * Get pending worker verifications
 */
export const getPendingVerifications = async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT wp.worker_id, wp.verification_status, wp.availability_status, wp.operating_area,
              wp.created_at, wp.updated_at,
              u.user_id, u.full_name, u.email, u.phone_number, u.account_status,
              lv.verification_id, lv.document_type, lv.document_number,
              lv.verification_reference, lv.full_legal_name, lv.notes, lv.created_at as submitted_at
       FROM worker_profiles wp
       JOIN users u ON wp.user_id = u.user_id
       LEFT JOIN LATERAL (
         SELECT verification_id, document_type, document_number, verification_reference,
                full_legal_name, notes, created_at
         FROM worker_verifications wv
         WHERE wv.worker_id = wp.worker_id
         ORDER BY wv.created_at DESC
         LIMIT 1
       ) lv ON true
       WHERE wp.verification_status IN ('pending', 'under_review')
       ORDER BY wp.created_at ASC`
    );

    return sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Get pending verifications error:', error);
    return sendError(res, 'Failed to fetch pending verifications', 500);
  }
};

/**
 * Get all workers (for admin management)
 */
export const getAllWorkers = async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT wp.*, u.full_name, u.email, u.phone_number, u.account_status,
              lv.document_type, lv.document_number, lv.verification_reference,
              lv.full_legal_name, lv.notes, lv.notes as submission_notes, lv.review_notes,
              ll.latitude as last_latitude, ll.longitude as last_longitude, ll.recorded_at as last_location_at
       FROM worker_profiles wp
       JOIN users u ON wp.user_id = u.user_id
       LEFT JOIN LATERAL (
         SELECT document_type, document_number, verification_reference, full_legal_name, notes, review_notes
         FROM worker_verifications wv
         WHERE wv.worker_id = wp.worker_id
         ORDER BY wv.created_at DESC
         LIMIT 1
       ) lv ON true
       LEFT JOIN LATERAL (
         SELECT latitude, longitude, recorded_at
         FROM worker_locations wl
         WHERE wl.worker_id = wp.worker_id
         ORDER BY wl.recorded_at DESC
         LIMIT 1
       ) ll ON true
       ORDER BY wp.created_at DESC`
    );

    return sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Get all workers error:', error);
    return sendError(res, 'Failed to fetch workers', 500);
  }
};

/**
 * Get single worker details
 */
export const getWorkerById = async (req: AuthRequest, res: Response) => {
  try {
    const { worker_id } = req.params;

    const workerResult = await pool.query(
      `SELECT wp.*, u.full_name, u.email, u.phone_number, u.account_status, u.created_at as user_created_at
       FROM worker_profiles wp
       JOIN users u ON wp.user_id = u.user_id
       WHERE wp.worker_id = $1`,
      [worker_id]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker not found', 404);
    }

    const verificationsResult = await pool.query(
      `SELECT * FROM worker_verifications
       WHERE worker_id = $1
       ORDER BY created_at DESC`,
      [worker_id]
    );

    return sendSuccess(res, {
      ...workerResult.rows[0],
      verifications: verificationsResult.rows,
    });
  } catch (error) {
    console.error('Get worker details error:', error);
    return sendError(res, 'Failed to fetch worker details', 500);
  }
};

/**
 * Approve worker verification
 */
export const approveWorker = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { worker_id } = req.params;
    const adminId = req.user?.userId;

    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE worker_profiles 
       SET verification_status = 'verified',
           rejection_reason = NULL,
           verified_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $1
       RETURNING *`,
      [worker_id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker not found', 404);
    }

    const worker = result.rows[0];

    // Mark any pending verification submissions as verified
    await client.query(
      `UPDATE worker_verifications
       SET status = 'verified', verified_at = CURRENT_TIMESTAMP
       WHERE worker_id = $1 AND status = 'pending'`,
      [worker_id]
    );

    await client.query(
      `INSERT INTO notifications (user_id, type, title, message)
       VALUES ($1, 'verification_approved', 'Verification Approved', 'Your runner profile has been verified! You can now go online and accept errands.')`,
      [worker.user_id]
    );

    await logAdminAction(client, adminId, 'approve_worker', 'worker_profile', String(worker_id), {
      user_id: worker.user_id,
    });

    await client.query('COMMIT');

    return sendSuccess(res, worker, 'Worker approved successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Approve worker error:', error);
    return sendError(res, 'Failed to approve worker', 500);
  } finally {
    client.release();
  }
};

/**
 * Reject worker verification with reason
 */
export const rejectWorker = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { worker_id } = req.params;
    const { reason } = req.body;
    const adminId = req.user?.userId;
    const cleanReason = reason?.trim() || 'Verification details did not meet requirements';

    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE worker_profiles 
       SET verification_status = 'rejected',
           availability_status = 'offline',
           rejection_reason = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $2
       RETURNING *`,
      [cleanReason, worker_id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker not found', 404);
    }

    const worker = result.rows[0];

    await client.query(
      `UPDATE worker_verifications
       SET status = 'rejected', review_notes = $1
       WHERE worker_id = $2 AND status = 'pending'`,
      [cleanReason, worker_id]
    );

    await client.query(
      `INSERT INTO notifications (user_id, type, title, message)
       VALUES ($1, 'verification_rejected', 'Verification Rejected', $2)`,
      [worker.user_id, `Your verification was rejected: ${cleanReason}`]
    );

    await logAdminAction(client, adminId, 'reject_worker', 'worker_profile', String(worker_id), {
      reason: cleanReason,
    });

    await client.query('COMMIT');

    return sendSuccess(res, worker, 'Worker verification rejected');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Reject worker error:', error);
    return sendError(res, 'Failed to reject worker', 500);
  } finally {
    client.release();
  }
};

/**
 * Suspend or reactivate worker
 */
export const toggleWorkerStatus = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { worker_id } = req.params;
    const { status, reason } = req.body; // 'verified' or 'suspended'
    const adminId = req.user?.userId;

    if (!['verified', 'suspended'].includes(status)) {
      return sendError(res, 'Invalid status. Use "verified" or "suspended"', 400);
    }

    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE worker_profiles 
       SET verification_status = $1::varchar,
           availability_status = CASE WHEN $1::text = 'suspended' THEN 'offline' ELSE availability_status END,
           rejection_reason = CASE WHEN $1::text = 'suspended' THEN COALESCE($2::text, rejection_reason) ELSE NULL END,
           updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $3
       RETURNING *`,
      [status, reason?.trim() || null, worker_id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker not found', 404);
    }

    const worker = result.rows[0];

    await client.query(
      `INSERT INTO notifications (user_id, type, title, message)
       VALUES ($1, $2, $3, $4)`,
      [
        worker.user_id,
        status === 'suspended' ? 'worker_suspended' : 'worker_reactivated',
        status === 'suspended' ? 'Runner Account Suspended' : 'Runner Account Reactivated',
        status === 'suspended'
          ? `Your runner privileges have been suspended.${reason ? ` Reason: ${reason}` : ''}`
          : 'Your runner privileges have been reactivated. You can now go online.',
      ]
    );

    await logAdminAction(
      client,
      adminId,
      status === 'suspended' ? 'suspend_worker' : 'reactivate_worker',
      'worker_profile',
      String(worker_id),
      { status, reason: reason || null }
    );

    await client.query('COMMIT');

    return sendSuccess(res, worker, `Worker ${status} successfully`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Toggle worker status error:', error);
    return sendError(res, 'Failed to update worker status', 500);
  } finally {
    client.release();
  }
};

/**
 * Get all registered users (customers, workers, admins)
 */
export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    const { role } = req.query;

    const params: any[] = [];
    let roleFilter = '';
    if (role && ['customer', 'worker', 'admin'].includes(String(role))) {
      params.push(String(role));
      roleFilter = `AND u.role = $1`;
    }

    const result = await pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.phone_number, u.role, u.account_status,
              u.email_verified, u.phone_verified, u.created_at,
              cp.customer_id, cp.default_address,
              wp.worker_id, wp.verification_status, wp.availability_status, wp.operating_area,
              wp.total_completed_tasks, wp.rating_average
       FROM users u
       LEFT JOIN customer_profiles cp ON u.user_id = cp.user_id
       LEFT JOIN worker_profiles wp ON u.user_id = wp.user_id
       WHERE u.account_status != 'deleted' ${roleFilter}
       ORDER BY u.created_at DESC`,
      params
    );

    return sendSuccess(res, result.rows);
  } catch (error) {
    console.error('Get all users error:', error);
    return sendError(res, 'Failed to fetch users', 500);
  }
};

/**
 * Suspend or activate a user account
 */
export const updateUserStatus = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { user_id } = req.params;
    const { account_status } = req.body;
    const adminId = req.user?.userId;

    if (user_id === adminId) {
      return sendError(res, 'You cannot change your own admin account status', 400);
    }

    if (!['active', 'suspended'].includes(account_status)) {
      return sendError(res, 'Invalid account status. Use "active" or "suspended"', 400);
    }

    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE users
       SET account_status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = $2 AND account_status != 'deleted'
       RETURNING user_id, full_name, email, phone_number, role, account_status`,
      [account_status, user_id]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'User not found', 404);
    }

    const updatedUser = result.rows[0];

    if (updatedUser.role === 'worker' && account_status === 'suspended') {
      await client.query(
        `UPDATE worker_profiles
         SET availability_status = 'offline', updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $1`,
        [user_id]
      );
    }

    await logAdminAction(
      client,
      adminId,
      account_status === 'suspended' ? 'suspend_user' : 'activate_user',
      'user',
      String(user_id),
      { account_status }
    );

    await client.query('COMMIT');

    return sendSuccess(res, updatedUser, `User account ${account_status}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update user status error:', error);
    return sendError(res, 'Failed to update user status', 500);
  } finally {
    client.release();
  }
};

/**
 * Get all posted errands for admin monitoring
 */
export const getAllErrands = async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.query;
    const params: any[] = [];
    let statusFilter = '';

    if (status && status !== 'all') {
      params.push(String(status));
      statusFilter = 'WHERE e.status = $1';
    }

    const result = await pool.query(
      `SELECT e.*,
              cu.full_name as customer_name,
              cu.email as customer_email,
              cu.phone_number as customer_phone,
              wu.full_name as worker_name,
              wu.email as worker_email,
              wu.phone_number as worker_phone,
              wp.verification_status as worker_verification
       FROM errands e
       JOIN customer_profiles cp ON e.customer_id = cp.customer_id
       JOIN users cu ON cp.user_id = cu.user_id
       LEFT JOIN worker_profiles wp ON e.assigned_worker_id = wp.worker_id
       LEFT JOIN users wu ON wp.user_id = wu.user_id
       ${statusFilter}
       ORDER BY e.created_at DESC`,
      params
    );

    const errands = result.rows.map((e) => ({
      ...e,
      payment_summary: getErrandPaymentSummary(e),
    }));

    return sendSuccess(res, errands);
  } catch (error) {
    console.error('Get all errands error:', error);
    return sendError(res, 'Failed to fetch errands', 500);
  }
};

/**
 * Get payment integration status & earnings/fee overview
 */
export const getPaymentOverview = async (req: AuthRequest, res: Response) => {
  try {
    const paymentConfig = getPaymentConfig();

    const summaryResult = await pool.query(`
      SELECT
        COUNT(*)::int as total_errands,
        COUNT(*) FILTER (WHERE status = 'completed')::int as completed_errands,
        COALESCE(SUM(current_service_fee) FILTER (WHERE status = 'completed'), 0)::float as completed_service_fees,
        COALESCE(SUM(customer_platform_fee) FILTER (WHERE status = 'completed'), 0)::float as completed_platform_fees,
        COALESCE((SELECT SUM(commission_amount) FROM worker_earnings), 0)::float as total_commission,
        COALESCE((SELECT SUM(net_worker_earning) FROM worker_earnings), 0)::float as total_worker_net,
        COALESCE((SELECT SUM(net_worker_earning) FROM worker_earnings WHERE payout_status = 'pending'), 0)::float as pending_worker_payouts
      FROM errands
    `);

    const earningsResult = await pool.query(`
      SELECT we.*, e.title as errand_title, e.status as errand_status,
             wu.full_name as worker_name, wu.email as worker_email
      FROM worker_earnings we
      JOIN errands e ON we.errand_id = e.errand_id
      JOIN worker_profiles wp ON we.worker_id = wp.worker_id
      JOIN users wu ON wp.user_id = wu.user_id
      ORDER BY we.created_at DESC
      LIMIT 100
    `);

    return sendSuccess(res, {
      payment_config: {
        ...paymentConfig,
        message: paymentConfig.integrationEnabled
          ? 'Payment gateway is active.'
          : 'Payment gateway is not yet integrated. Errands run in temporary no-payment development mode.',
      },
      summary: summaryResult.rows[0],
      worker_earnings: earningsResult.rows,
    });
  } catch (error) {
    console.error('Get payment overview error:', error);
    return sendError(res, 'Failed to fetch payment overview', 500);
  }
};
