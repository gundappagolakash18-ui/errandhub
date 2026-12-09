import { Response } from 'express';
import { pool } from '../config/database';
import { AuthRequest, CreateErrandRequest } from '../types';
import { sendSuccess, sendError } from '../utils/response';
import { getPaymentConfig, getErrandPaymentSummary } from '../services/paymentModeService';

const ACTIVE_WORKER_ERRAND_STATUSES = [
  'worker_assigned',
  'worker_on_way',
  'worker_arrived',
  'in_progress',
  'awaiting_authorization',
  'awaiting_handover',
  'awaiting_confirmation',
];

const toNullableFloat = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const isValidCoordinatePair = (lat: number | null, lng: number | null): boolean => {
  if (lat === null || lng === null) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};

/**
 * Create new errand
 */
export const createErrand = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const userId = req.user?.userId;

    const customerResult = await client.query(
      'SELECT customer_id FROM customer_profiles WHERE user_id = $1',
      [userId]
    );

    if (customerResult.rows.length === 0) {
      return sendError(res, 'Customer profile not found', 404);
    }

    const customer_id = customerResult.rows[0].customer_id;

    const {
      title,
      description,
      category,
      pickup_location,
      pickup_lat,
      pickup_lng,
      destination_location,
      destination_lat,
      destination_lng,
      meeting_location,
      meeting_lat,
      meeting_lng,
      estimated_expenses,
      initial_service_fee,
      urgency,
      preferred_time,
      handover_required,
    }: CreateErrandRequest = req.body;

    const parsedPickupLat = toNullableFloat(pickup_lat);
    const parsedPickupLng = toNullableFloat(pickup_lng);

    if (!isValidCoordinatePair(parsedPickupLat, parsedPickupLng)) {
      return sendError(
        res,
        'Valid pickup coordinates (pickup_lat and pickup_lng) are required so nearby runners can locate this errand.',
        400
      );
    }

    const parsedDestLat = toNullableFloat(destination_lat);
    const parsedDestLng = toNullableFloat(destination_lng);
    if ((parsedDestLat !== null) !== (parsedDestLng !== null)) {
      return sendError(res, 'Both destination latitude and longitude must be provided together.', 400);
    }
    if (parsedDestLat !== null && !isValidCoordinatePair(parsedDestLat, parsedDestLng)) {
      return sendError(res, 'Invalid destination coordinates.', 400);
    }

    const parsedMeetLat = toNullableFloat(meeting_lat);
    const parsedMeetLng = toNullableFloat(meeting_lng);
    if ((parsedMeetLat !== null) !== (parsedMeetLng !== null)) {
      return sendError(res, 'Both meeting latitude and longitude must be provided together.', 400);
    }
    if (parsedMeetLat !== null && !isValidCoordinatePair(parsedMeetLat, parsedMeetLng)) {
      return sendError(res, 'Invalid meeting coordinates.', 400);
    }

    const settingsResult = await client.query(
      "SELECT setting_value FROM platform_settings WHERE setting_name = 'customer_platform_fee'"
    );
    const customer_platform_fee = parseFloat(settingsResult.rows[0]?.setting_value || '50');
    const paymentConfig = getPaymentConfig();

    await client.query('BEGIN');

    const errandResult = await client.query(
      `INSERT INTO errands (
        customer_id, title, description, category,
        pickup_location, pickup_lat, pickup_lng,
        destination_location, destination_lat, destination_lng,
        meeting_location, meeting_lat, meeting_lng,
        estimated_expenses, initial_service_fee, current_service_fee,
        customer_platform_fee, urgency, preferred_time, handover_required,
        status, payment_mode
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
      RETURNING *`,
      [
        customer_id,
        title.trim(),
        description.trim(),
        category.trim(),
        pickup_location?.trim() || null,
        parsedPickupLat,
        parsedPickupLng,
        destination_location?.trim() || null,
        parsedDestLat,
        parsedDestLng,
        meeting_location?.trim() || null,
        parsedMeetLat,
        parsedMeetLng,
        Number(estimated_expenses),
        Number(initial_service_fee),
        Number(initial_service_fee),
        customer_platform_fee,
        urgency,
        preferred_time ? preferred_time : null,
        handover_required === true || handover_required === 'true',
        paymentConfig.initialErrandStatus,
        paymentConfig.mode,
      ]
    );

    await client.query('COMMIT');

    const errand = errandResult.rows[0];
    const paymentSummary = getErrandPaymentSummary(errand);

    const message = paymentConfig.integrationEnabled
      ? 'Errand created. Please complete payment to start matching.'
      : 'Errand posted and is now searching for nearby runners (temporary no-payment mode).';

    return sendSuccess(
      res,
      {
        errand,
        payment_summary: paymentSummary,
        payment_breakdown: {
          estimated_expenses: paymentSummary.estimated_expenses,
          worker_service_fee: paymentSummary.worker_service_fee,
          customer_platform_fee: paymentSummary.customer_platform_fee,
          total_required: paymentSummary.total_estimated,
        },
      },
      message,
      201
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create errand error:', error);
    return sendError(res, 'Failed to create errand', 500);
  } finally {
    client.release();
  }
};

/**
 * Get customer's errands
 */
export const getMyErrands = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const customerResult = await pool.query(
      'SELECT customer_id FROM customer_profiles WHERE user_id = $1',
      [userId]
    );

    if (customerResult.rows.length === 0) {
      return sendError(res, 'Customer profile not found', 404);
    }

    const customer_id = customerResult.rows[0].customer_id;

    const errandsResult = await pool.query(
      `SELECT e.*, 
              u.full_name as worker_name,
              u.phone_number as worker_phone,
              wp.profile_photo as worker_photo,
              wp.rating_average as worker_rating,
              wp.total_completed_tasks as worker_completed_tasks,
              wp.verification_status as worker_verification
       FROM errands e
       LEFT JOIN worker_profiles wp ON e.assigned_worker_id = wp.worker_id
       LEFT JOIN users u ON wp.user_id = u.user_id
       WHERE e.customer_id = $1
       ORDER BY e.created_at DESC`,
      [customer_id]
    );

    const errands = errandsResult.rows.map((e) => ({
      ...e,
      payment_summary: getErrandPaymentSummary(e),
    }));

    return sendSuccess(res, errands);
  } catch (error) {
    console.error('Get errands error:', error);
    return sendError(res, 'Failed to fetch errands', 500);
  }
};

/**
 * Get single errand details
 */
export const getErrandById = async (req: AuthRequest, res: Response) => {
  try {
    const { errand_id } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    const errandResult = await pool.query(
      `SELECT e.*,
              c.user_id as customer_user_id,
              cu.full_name as customer_name,
              cu.phone_number as customer_phone,
              wp.user_id as worker_user_id,
              wu.full_name as worker_name,
              wu.phone_number as worker_phone,
              wp.profile_photo as worker_photo,
              wp.rating_average as worker_rating,
              wp.total_completed_tasks as worker_completed_tasks,
              wp.verification_status as worker_verification
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       JOIN users cu ON c.user_id = cu.user_id
       LEFT JOIN worker_profiles wp ON e.assigned_worker_id = wp.worker_id
       LEFT JOIN users wu ON wp.user_id = wu.user_id
       WHERE e.errand_id = $1`,
      [errand_id]
    );

    if (errandResult.rows.length === 0) {
      return sendError(res, 'Errand not found', 404);
    }

    const errand = errandResult.rows[0];

    if (userRole === 'customer' && errand.customer_user_id !== userId) {
      return sendError(res, 'Access denied', 403);
    }

    if (userRole === 'worker' && errand.worker_user_id !== userId) {
      return sendError(res, 'Access denied', 403);
    }

    return sendSuccess(res, {
      ...errand,
      payment_summary: getErrandPaymentSummary(errand),
    });
  } catch (error) {
    console.error('Get errand error:', error);
    return sendError(res, 'Failed to fetch errand', 500);
  }
};

/**
 * Increase service fee (dynamic pricing)
 */
export const increaseServiceFee = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const { new_service_fee } = req.body;
    const userId = req.user?.userId;

    await client.query('BEGIN');

    const errandResult = await client.query(
      `SELECT e.*, c.user_id 
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       WHERE e.errand_id = $1
       FOR UPDATE OF e`,
      [errand_id]
    );

    if (errandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found', 404);
    }

    const errand = errandResult.rows[0];

    if (errand.user_id !== userId) {
      await client.query('ROLLBACK');
      return sendError(res, 'Access denied', 403);
    }

    if (errand.status !== 'searching_worker') {
      await client.query('ROLLBACK');
      return sendError(res, 'Can only increase fee while searching for worker', 400);
    }

    if (parseFloat(new_service_fee) <= parseFloat(errand.current_service_fee)) {
      await client.query('ROLLBACK');
      return sendError(res, 'New service fee must be higher than current fee', 400);
    }

    const updatedResult = await client.query(
      `UPDATE errands 
       SET current_service_fee = $1, updated_at = CURRENT_TIMESTAMP
       WHERE errand_id = $2
       RETURNING *`,
      [new_service_fee, errand_id]
    );

    await client.query('COMMIT');

    const updatedErrand = updatedResult.rows[0];
    const paymentSummary = getErrandPaymentSummary(updatedErrand);
    const additional_payment =
      parseFloat(new_service_fee) - parseFloat(errand.current_service_fee);

    return sendSuccess(
      res,
      {
        errand: updatedErrand,
        payment_summary: paymentSummary,
        additional_payment_required: additional_payment,
        new_total_required: paymentSummary.total_estimated,
      },
      paymentSummary.payment_integrated
        ? 'Service fee increased. Please approve additional payment to continue matching.'
        : 'Service fee updated successfully.'
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Increase service fee error:', error);
    return sendError(res, 'Failed to increase service fee', 500);
  } finally {
    client.release();
  }
};

/**
 * Cancel errand (only eligible statuses)
 */
export const cancelErrand = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const { reason } = req.body || {};
    const userId = req.user?.userId;

    await client.query('BEGIN');

    const errandResult = await client.query(
      `SELECT e.*, c.user_id 
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       WHERE e.errand_id = $1
       FOR UPDATE OF e`,
      [errand_id]
    );

    if (errandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found', 404);
    }

    const errand = errandResult.rows[0];

    if (errand.user_id !== userId) {
      await client.query('ROLLBACK');
      return sendError(res, 'Access denied', 403);
    }

    const cancellableStatuses = ['draft', 'awaiting_payment', 'searching_worker', 'worker_assigned'];
    if (!cancellableStatuses.includes(errand.status)) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        `Cannot cancel errand in '${errand.status}' status. Only errands before work starts can be cancelled.`,
        400
      );
    }

    const updatedResult = await client.query(
      `UPDATE errands 
       SET status = 'cancelled',
           cancellation_reason = $1,
           cancelled_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE errand_id = $2
       RETURNING *`,
      [reason?.trim() || null, errand_id]
    );

    // If a worker was assigned, free them back to online if they have no other active errands
    if (errand.assigned_worker_id) {
      const otherActive = await client.query(
        `SELECT 1 FROM errands
         WHERE assigned_worker_id = $1
           AND errand_id != $2
           AND status = ANY($3::text[])
         LIMIT 1`,
        [errand.assigned_worker_id, errand_id, ACTIVE_WORKER_ERRAND_STATUSES]
      );

      if (otherActive.rows.length === 0) {
        await client.query(
          `UPDATE worker_profiles
           SET availability_status = CASE WHEN availability_status = 'busy' THEN 'online' ELSE availability_status END,
               updated_at = CURRENT_TIMESTAMP
           WHERE worker_id = $1`,
          [errand.assigned_worker_id]
        );
      }
    }

    await client.query('COMMIT');

    const paymentConfig = getPaymentConfig();
    const message = paymentConfig.integrationEnabled
      ? 'Errand cancelled successfully. Refund will be processed according to policy.'
      : 'Errand cancelled successfully.';

    return sendSuccess(res, updatedResult.rows[0], message);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel errand error:', error);
    return sendError(res, 'Failed to cancel errand', 500);
  } finally {
    client.release();
  }
};

/**
 * Confirm errand completion
 */
export const confirmCompletion = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const userId = req.user?.userId;

    await client.query('BEGIN');

    const errandResult = await client.query(
      `SELECT e.*, c.user_id 
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       WHERE e.errand_id = $1
       FOR UPDATE OF e`,
      [errand_id]
    );

    if (errandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found', 404);
    }

    const errand = errandResult.rows[0];

    if (errand.user_id !== userId) {
      await client.query('ROLLBACK');
      return sendError(res, 'Access denied', 403);
    }

    if (errand.status !== 'awaiting_confirmation') {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand is not awaiting confirmation', 400);
    }

    if (!errand.assigned_worker_id) {
      await client.query('ROLLBACK');
      return sendError(res, 'No worker assigned to this errand', 400);
    }

    const updatedErrandResult = await client.query(
      `UPDATE errands 
       SET status = 'completed', completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE errand_id = $1
       RETURNING *`,
      [errand_id]
    );

    const settingsResult = await client.query(
      "SELECT setting_value FROM platform_settings WHERE setting_name = 'worker_commission_percentage'"
    );
    const commission_percentage = parseFloat(settingsResult.rows[0]?.setting_value || '10');

    const gross_fee = parseFloat(errand.current_service_fee);
    const commission_amount = Number(((gross_fee * commission_percentage) / 100).toFixed(2));
    const net_earning = Number((gross_fee - commission_amount).toFixed(2));

    await client.query(
      `INSERT INTO worker_earnings (
        worker_id, errand_id, gross_service_fee, commission_percentage,
        commission_amount, net_worker_earning, payout_status
      ) VALUES ($1, $2, $3, $4, $5, $6, 'pending')
      ON CONFLICT (errand_id) DO NOTHING`,
      [
        errand.assigned_worker_id,
        errand_id,
        gross_fee,
        commission_percentage,
        commission_amount,
        net_earning,
      ]
    );

    // Update worker stats & restore availability if no other active errands
    const otherActive = await client.query(
      `SELECT 1 FROM errands
       WHERE assigned_worker_id = $1
         AND errand_id != $2
         AND status = ANY($3::text[])
       LIMIT 1`,
      [errand.assigned_worker_id, errand_id, ACTIVE_WORKER_ERRAND_STATUSES]
    );

    const taskStatsResult = await client.query(
      `SELECT 
         COUNT(*) FILTER (WHERE status = 'completed') as completed_count,
         COUNT(*) FILTER (WHERE status IN ('completed', 'cancelled')) as total_closed
       FROM errands
       WHERE assigned_worker_id = $1`,
      [errand.assigned_worker_id]
    );
    const completedCount = parseInt(taskStatsResult.rows[0]?.completed_count || '0', 10);
    const totalClosed = parseInt(taskStatsResult.rows[0]?.total_closed || '0', 10);
    const completionPct = totalClosed > 0 ? Number(((completedCount / totalClosed) * 100).toFixed(2)) : 100;

    await client.query(
      `UPDATE worker_profiles 
       SET total_completed_tasks = $1,
           completion_percentage = $2,
           availability_status = CASE 
             WHEN $3::boolean THEN availability_status
             WHEN availability_status = 'busy' THEN 'online'
             ELSE availability_status
           END,
           updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $4`,
      [completedCount, completionPct, otherActive.rows.length > 0, errand.assigned_worker_id]
    );

    await client.query('COMMIT');

    const paymentConfig = getPaymentConfig();
    return sendSuccess(
      res,
      {
        errand: updatedErrandResult.rows[0],
        worker_payout: {
          gross_service_fee: gross_fee,
          commission: commission_amount,
          net_earning: net_earning,
          payout_status: 'pending',
          payment_integrated: paymentConfig.integrationEnabled,
        },
      },
      paymentConfig.integrationEnabled
        ? 'Errand completed successfully. Worker payment will be processed.'
        : 'Errand completed! Earnings recorded (payout pending until payment gateway integration).'
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Confirm completion error:', error);
    return sendError(res, 'Failed to confirm completion', 500);
  } finally {
    client.release();
  }
};
