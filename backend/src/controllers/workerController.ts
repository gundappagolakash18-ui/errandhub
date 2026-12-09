import { Response } from 'express';
import { pool } from '../config/database';
import { AuthRequest } from '../types';
import { sendSuccess, sendError } from '../utils/response';
import { getErrandPaymentSummary } from '../services/paymentModeService';

const ACTIVE_ERRAND_STATUSES = [
  'worker_assigned',
  'worker_on_way',
  'worker_arrived',
  'in_progress',
  'awaiting_authorization',
  'awaiting_handover',
  'awaiting_confirmation',
];

const getAllowedWorkerTransitions = (
  currentStatus: string,
  handoverRequired: boolean
): string[] => {
  switch (currentStatus) {
    case 'worker_assigned':
      return ['worker_on_way'];
    case 'worker_on_way':
      return ['worker_arrived'];
    case 'worker_arrived':
      return ['in_progress'];
    case 'in_progress':
      return handoverRequired ? ['awaiting_handover'] : ['awaiting_confirmation'];
    case 'awaiting_handover':
      return ['awaiting_confirmation'];
    default:
      return [];
  }
};

/**
 * Get worker profile (with latest verification & latest location)
 */
export const getWorkerProfile = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const profileResult = await pool.query(
      `SELECT wp.*, u.full_name, u.email, u.phone_number, u.account_status,
              lv.document_type, lv.document_number, lv.verification_reference,
              lv.status as submission_status, lv.review_notes, lv.created_at as verification_submitted_at,
              ll.latitude as last_latitude, ll.longitude as last_longitude, ll.recorded_at as last_location_at
       FROM worker_profiles wp
       JOIN users u ON wp.user_id = u.user_id
       LEFT JOIN LATERAL (
         SELECT document_type, document_number, verification_reference, status, review_notes, created_at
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
       WHERE wp.user_id = $1`,
      [userId]
    );

    if (profileResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    return sendSuccess(res, profileResult.rows[0]);
  } catch (error) {
    console.error('Get worker profile error:', error);
    return sendError(res, 'Failed to fetch worker profile', 500);
  }
};

/**
 * Submit or resubmit worker verification details
 */
export const submitVerification = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const userId = req.user?.userId;
    const {
      document_type,
      document_number,
      verification_reference,
      full_legal_name,
      operating_area,
      notes,
    } = req.body;

    await client.query('BEGIN');

    const workerResult = await client.query(
      `SELECT wp.worker_id, wp.verification_status, u.full_name
       FROM worker_profiles wp
       JOIN users u ON wp.user_id = u.user_id
       WHERE wp.user_id = $1
       FOR UPDATE OF wp`,
      [userId]
    );

    if (workerResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker = workerResult.rows[0];

    if (worker.verification_status === 'suspended') {
      await client.query('ROLLBACK');
      return sendError(res, 'Suspended accounts cannot submit verification', 403);
    }

    if (worker.verification_status === 'verified') {
      await client.query('ROLLBACK');
      return sendError(res, 'Your account is already verified', 400);
    }

    const verificationResult = await client.query(
      `INSERT INTO worker_verifications (
         worker_id, provider, verification_reference, document_type,
         document_number, full_legal_name, notes, status
       ) VALUES ($1, 'manual_submission', $2, $3, $4, $5, $6, 'pending')
       RETURNING *`,
      [
        worker.worker_id,
        verification_reference?.trim() || null,
        document_type.trim(),
        document_number.trim(),
        full_legal_name?.trim() || worker.full_name,
        notes?.trim() || null,
      ]
    );

    const updatedProfile = await client.query(
      `UPDATE worker_profiles
       SET verification_status = 'under_review',
           rejection_reason = NULL,
           operating_area = COALESCE($1, operating_area),
           updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $2
       RETURNING *`,
      [operating_area?.trim() || null, worker.worker_id]
    );

    await client.query('COMMIT');

    return sendSuccess(
      res,
      {
        profile: updatedProfile.rows[0],
        verification: verificationResult.rows[0],
      },
      'Verification details submitted for admin review',
      201
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Submit verification error:', error);
    return sendError(res, 'Failed to submit verification details', 500);
  } finally {
    client.release();
  }
};

/**
 * Update worker availability
 */
export const updateAvailability = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const userId = req.user?.userId;
    const { availability_status } = req.body;

    if (!['online', 'offline', 'busy'].includes(availability_status)) {
      return sendError(res, 'Invalid availability status', 400);
    }

    await client.query('BEGIN');

    const workerResult = await client.query(
      'SELECT worker_id, verification_status, availability_status FROM worker_profiles WHERE user_id = $1 FOR UPDATE',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker = workerResult.rows[0];

    if (worker.verification_status !== 'verified') {
      await client.query('ROLLBACK');
      return sendError(
        res,
        'Only verified workers can change availability status',
        403
      );
    }

    // Prevent switching away from busy while an active errand is assigned
    const activeErrandResult = await client.query(
      `SELECT errand_id FROM errands
       WHERE assigned_worker_id = $1 AND status = ANY($2::text[])
       LIMIT 1`,
      [worker.worker_id, ACTIVE_ERRAND_STATUSES]
    );

    if (activeErrandResult.rows.length > 0 && availability_status !== 'busy') {
      await client.query('ROLLBACK');
      return sendError(
        res,
        'Complete your active errand before changing availability',
        400
      );
    }

    const result = await client.query(
      `UPDATE worker_profiles 
       SET availability_status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $2
       RETURNING *`,
      [availability_status, worker.worker_id]
    );

    await client.query('COMMIT');

    return sendSuccess(res, result.rows[0], 'Availability updated successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update availability error:', error);
    return sendError(res, 'Failed to update availability', 500);
  } finally {
    client.release();
  }
};

/**
 * Get nearby available errands for worker
 */
export const getNearbyErrands = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const workerResult = await pool.query(
      'SELECT worker_id, verification_status, availability_status, rejection_reason FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker = workerResult.rows[0];

    if (worker.verification_status !== 'verified') {
      const msg =
        worker.verification_status === 'rejected'
          ? `Verification rejected${worker.rejection_reason ? `: ${worker.rejection_reason}` : ''}`
          : worker.verification_status === 'suspended'
          ? 'Your worker account is suspended'
          : 'Complete verification to receive errand requests';
      return sendSuccess(res, [], msg, 200, {
        reason: 'unverified',
        verification_status: worker.verification_status,
      });
    }

    if (worker.availability_status === 'busy') {
      return sendSuccess(
        res,
        [],
        'You currently have an active errand. Complete it before taking new requests.',
        200,
        { reason: 'busy', availability_status: worker.availability_status }
      );
    }

    if (worker.availability_status !== 'online') {
      return sendSuccess(res, [], 'Set availability to online to receive requests', 200, {
        reason: 'offline',
        availability_status: worker.availability_status,
      });
    }

    // Get worker's latest location
    const locationResult = await pool.query(
      `SELECT latitude, longitude, recorded_at 
       FROM worker_locations 
       WHERE worker_id = $1 
       ORDER BY recorded_at DESC 
       LIMIT 1`,
      [worker.worker_id]
    );

    if (locationResult.rows.length === 0) {
      return sendSuccess(
        res,
        [],
        'Location not available. Please enable location sharing.',
        200,
        { reason: 'location_missing' }
      );
    }

    const latitude = parseFloat(locationResult.rows[0].latitude);
    const longitude = parseFloat(locationResult.rows[0].longitude);

    // Get search radius in km from platform_settings (default 10km)
    const radiusSetting = await pool.query(
      "SELECT setting_value FROM platform_settings WHERE setting_name = 'nearby_search_radius_km'"
    );
    const radiusKm = parseFloat(radiusSetting.rows[0]?.setting_value || '10');
    const radiusMeters = radiusKm * 1000;

    // PostGIS uses (longitude, latitude) order for ST_MakePoint(x, y)
    const errandsResult = await pool.query(
      `SELECT e.*, 
              cu.full_name as customer_name,
              ROUND((ST_Distance(
                ST_SetSRID(ST_MakePoint($1::double precision, $2::double precision), 4326)::geography,
                ST_SetSRID(ST_MakePoint(e.pickup_lng::double precision, e.pickup_lat::double precision), 4326)::geography
              ) / 1000.0)::numeric, 2)::float as distance_km
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       JOIN users cu ON c.user_id = cu.user_id
       WHERE e.status = 'searching_worker'
         AND e.assigned_worker_id IS NULL
         AND e.pickup_lat IS NOT NULL
         AND e.pickup_lng IS NOT NULL
         AND ST_DWithin(
           ST_SetSRID(ST_MakePoint($1::double precision, $2::double precision), 4326)::geography,
           ST_SetSRID(ST_MakePoint(e.pickup_lng::double precision, e.pickup_lat::double precision), 4326)::geography,
           $4
         )
         AND NOT EXISTS (
           SELECT 1 FROM errand_assignments ea
           WHERE ea.errand_id = e.errand_id
             AND ea.worker_id = $3
             AND ea.assignment_status IN ('rejected', 'expired')
         )
       ORDER BY distance_km ASC, e.created_at DESC
       LIMIT 20`,
      [longitude, latitude, worker.worker_id, radiusMeters]
    );

    const formatted = errandsResult.rows.map((e) => ({
      ...e,
      payment_summary: getErrandPaymentSummary(e),
    }));

    return sendSuccess(res, formatted, undefined, 200, {
      reason: 'ok',
      radius_km: radiusKm,
      worker_location: {
        latitude,
        longitude,
        recorded_at: locationResult.rows[0].recorded_at,
      },
    });
  } catch (error) {
    console.error('Get nearby errands error:', error);
    return sendError(res, 'Failed to fetch nearby errands', 500);
  }
};

/**
 * Accept errand offer
 */
export const acceptErrand = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const userId = req.user?.userId;

    await client.query('BEGIN');

    const workerResult = await client.query(
      `SELECT worker_id, verification_status, availability_status
       FROM worker_profiles
       WHERE user_id = $1
       FOR UPDATE`,
      [userId]
    );

    if (workerResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker profile not found', 404);
    }

    const { worker_id, verification_status, availability_status } = workerResult.rows[0];

    if (verification_status !== 'verified') {
      await client.query('ROLLBACK');
      return sendError(res, 'Only verified workers can accept errands', 403);
    }

    if (availability_status !== 'online') {
      await client.query('ROLLBACK');
      return sendError(
        res,
        availability_status === 'busy'
          ? 'Complete your active errand before accepting another'
          : 'You must be online to accept errands',
        400
      );
    }

    // Ensure worker does not already have an active incompatible errand
    const existingActiveResult = await client.query(
      `SELECT errand_id FROM errands
       WHERE assigned_worker_id = $1 AND status = ANY($2::text[])
       LIMIT 1`,
      [worker_id, ACTIVE_ERRAND_STATUSES]
    );

    if (existingActiveResult.rows.length > 0) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        'You already have an active errand. Complete it before accepting another.',
        409
      );
    }

    // Lock errand and check existence and state
    const existingErrandResult = await client.query(
      'SELECT * FROM errands WHERE errand_id = $1 FOR UPDATE',
      [errand_id]
    );

    if (existingErrandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found', 404);
    }

    const targetErrand = existingErrandResult.rows[0];
    if (targetErrand.status !== 'searching_worker' || targetErrand.assigned_worker_id !== null) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand is no longer available', 409);
    }

    // Ensure worker has not already rejected or expired this errand
    const priorAssignment = await client.query(
      `SELECT assignment_status FROM errand_assignments
       WHERE errand_id = $1 AND worker_id = $2
         AND assignment_status IN ('rejected', 'expired')
       LIMIT 1`,
      [errand_id, worker_id]
    );

    if (priorAssignment.rows.length > 0) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        `Cannot accept an errand that was previously ${priorAssignment.rows[0].assignment_status}`,
        409
      );
    }

    // Assign errand atomically
    const errandResult = await client.query(
      `UPDATE errands 
       SET assigned_worker_id = $1, status = 'worker_assigned', updated_at = CURRENT_TIMESTAMP
       WHERE errand_id = $2 
         AND status = 'searching_worker' 
         AND assigned_worker_id IS NULL
       RETURNING *`,
      [worker_id, errand_id]
    );

    if (errandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand is no longer available', 409);
    }

    // Record assignment with offer_expiration_at populated
    await client.query(
      `INSERT INTO errand_assignments (
         errand_id, worker_id, offered_fee, assignment_status, accepted_at, offer_expiration_at
       ) VALUES ($1, $2, $3, 'accepted', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '5 minutes')`,
      [errand_id, worker_id, errandResult.rows[0].current_service_fee]
    );

    // Update worker availability to busy
    await client.query(
      `UPDATE worker_profiles 
       SET availability_status = 'busy', updated_at = CURRENT_TIMESTAMP
       WHERE worker_id = $1`,
      [worker_id]
    );

    await client.query('COMMIT');

    return sendSuccess(res, errandResult.rows[0], 'Errand accepted successfully');
  } catch (error: any) {
    await client.query('ROLLBACK');
    if (error?.code === '23505') {
      return sendError(res, 'Errand has already been accepted by another worker', 409);
    }
    console.error('Accept errand error:', error);
    return sendError(res, 'Failed to accept errand', 500);
  } finally {
    client.release();
  }
};

/**
 * Reject errand offer
 */
export const rejectErrand = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const userId = req.user?.userId;

    await client.query('BEGIN');

    const workerResult = await client.query(
      'SELECT worker_id, verification_status FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker profile not found', 404);
    }

    const { worker_id, verification_status } = workerResult.rows[0];
    if (verification_status !== 'verified') {
      await client.query('ROLLBACK');
      return sendError(res, 'Only verified workers can respond to errands', 403);
    }

    const errandResult = await client.query(
      'SELECT current_service_fee, status FROM errands WHERE errand_id = $1',
      [errand_id]
    );

    if (errandResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found', 404);
    }

    // Avoid duplicate rejection rows
    const existing = await client.query(
      `SELECT 1 FROM errand_assignments
       WHERE errand_id = $1 AND worker_id = $2 AND assignment_status = 'rejected'
       LIMIT 1`,
      [errand_id, worker_id]
    );

    if (existing.rows.length === 0) {
      await client.query(
        `INSERT INTO errand_assignments (
           errand_id, worker_id, offered_fee, assignment_status, rejected_at, offer_expiration_at
         ) VALUES ($1, $2, $3, 'rejected', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '5 minutes')`,
        [errand_id, worker_id, errandResult.rows[0].current_service_fee]
      );
    }

    await client.query('COMMIT');

    return sendSuccess(res, null, 'Errand rejected');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Reject errand error:', error);
    return sendError(res, 'Failed to reject errand', 500);
  } finally {
    client.release();
  }
};

/**
 * Update worker location (only when worker is online or busy)
 */
export const updateLocation = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    const accuracy =
      req.body.accuracy !== undefined && req.body.accuracy !== null
        ? Number(req.body.accuracy)
        : null;

    const workerResult = await pool.query(
      `SELECT wp.worker_id, wp.verification_status, wp.availability_status, e.errand_id
       FROM worker_profiles wp
       LEFT JOIN errands e ON e.assigned_worker_id = wp.worker_id 
         AND e.status = ANY($2::text[])
       WHERE wp.user_id = $1
       LIMIT 1`,
      [userId, ACTIVE_ERRAND_STATUSES]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    const { worker_id, verification_status, availability_status, errand_id } =
      workerResult.rows[0];

    if (verification_status !== 'verified') {
      return sendError(res, 'Only verified workers can share working location', 403);
    }

    if (availability_status === 'offline') {
      return sendError(
        res,
        'Location is not recorded while offline. Go online to share your location.',
        400
      );
    }

    // ST_MakePoint takes (longitude, latitude)
    const insertResult = await pool.query(
      `INSERT INTO worker_locations (worker_id, latitude, longitude, accuracy, active_errand_id, location)
       VALUES ($1, $2::numeric, $3::numeric, $4, $5, ST_SetSRID(ST_MakePoint($3::double precision, $2::double precision), 4326)::geography)
       RETURNING location_id, latitude, longitude, accuracy, recorded_at, active_errand_id`,
      [worker_id, latitude, longitude, accuracy, errand_id || null]
    );

    return sendSuccess(res, insertResult.rows[0], 'Location updated');
  } catch (error) {
    console.error('Update location error:', error);
    return sendError(res, 'Failed to update location', 500);
  }
};

/**
 * Get worker's currently active errand
 */
export const getActiveErrand = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const workerResult = await pool.query(
      'SELECT worker_id FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker_id = workerResult.rows[0].worker_id;

    const errandResult = await pool.query(
      `SELECT e.*,
              cu.full_name as customer_name,
              cu.phone_number as customer_phone,
              cu.email as customer_email
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       JOIN users cu ON c.user_id = cu.user_id
       WHERE e.assigned_worker_id = $1
         AND e.status = ANY($2::text[])
       ORDER BY e.updated_at DESC
       LIMIT 1`,
      [worker_id, ACTIVE_ERRAND_STATUSES]
    );

    if (errandResult.rows.length === 0) {
      return sendSuccess(res, null);
    }

    const errand = errandResult.rows[0];
    return sendSuccess(res, {
      ...errand,
      payment_summary: getErrandPaymentSummary(errand),
      allowed_next_statuses: getAllowedWorkerTransitions(
        errand.status,
        Boolean(errand.handover_required)
      ),
    });
  } catch (error) {
    console.error('Get active errand error:', error);
    return sendError(res, 'Failed to fetch active errand', 500);
  }
};

/**
 * Get worker's errand history (assigned, completed, cancelled)
 */
export const getWorkerErrands = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const workerResult = await pool.query(
      'SELECT worker_id FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker_id = workerResult.rows[0].worker_id;

    const errandsResult = await pool.query(
      `SELECT e.*, cu.full_name as customer_name
       FROM errands e
       JOIN customer_profiles c ON e.customer_id = c.customer_id
       JOIN users cu ON c.user_id = cu.user_id
       WHERE e.assigned_worker_id = $1
       ORDER BY e.updated_at DESC`,
      [worker_id]
    );

    return sendSuccess(res, errandsResult.rows);
  } catch (error) {
    console.error('Get worker errands error:', error);
    return sendError(res, 'Failed to fetch worker errands', 500);
  }
};

/**
 * Update errand status (worker actions with validated transitions)
 */
export const updateErrandStatus = async (req: AuthRequest, res: Response) => {
  const client = await pool.connect();

  try {
    const { errand_id } = req.params;
    const { status } = req.body;
    const userId = req.user?.userId;

    const validStatuses = [
      'worker_on_way',
      'worker_arrived',
      'in_progress',
      'awaiting_handover',
      'awaiting_confirmation',
    ];

    if (!validStatuses.includes(status)) {
      return sendError(res, 'Invalid status', 400);
    }

    await client.query('BEGIN');

    const workerResult = await client.query(
      'SELECT worker_id, verification_status FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Worker profile not found', 404);
    }

    const { worker_id, verification_status } = workerResult.rows[0];
    if (verification_status !== 'verified') {
      await client.query('ROLLBACK');
      return sendError(res, 'Only verified workers can update errand status', 403);
    }

    const currentResult = await client.query(
      `SELECT * FROM errands
       WHERE errand_id = $1 AND assigned_worker_id = $2
       FOR UPDATE`,
      [errand_id, worker_id]
    );

    if (currentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return sendError(res, 'Errand not found or access denied', 404);
    }

    const currentErrand = currentResult.rows[0];
    const allowedNext = getAllowedWorkerTransitions(
      currentErrand.status,
      Boolean(currentErrand.handover_required)
    );

    if (!allowedNext.includes(status)) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        `Invalid status transition from '${currentErrand.status}' to '${status}'. Allowed: ${
          allowedNext.length ? allowedNext.join(', ') : 'none'
        }`,
        400
      );
    }

    const result = await client.query(
      `UPDATE errands 
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE errand_id = $2 AND assigned_worker_id = $3
       RETURNING *`,
      [status, errand_id, worker_id]
    );

    await client.query('COMMIT');

    const updatedErrand = result.rows[0];
    return sendSuccess(
      res,
      {
        ...updatedErrand,
        allowed_next_statuses: getAllowedWorkerTransitions(
          updatedErrand.status,
          Boolean(updatedErrand.handover_required)
        ),
      },
      'Status updated successfully'
    );
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update errand status error:', error);
    return sendError(res, 'Failed to update status', 500);
  } finally {
    client.release();
  }
};

/**
 * Get worker earnings
 */
export const getEarnings = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;

    const workerResult = await pool.query(
      'SELECT worker_id FROM worker_profiles WHERE user_id = $1',
      [userId]
    );

    if (workerResult.rows.length === 0) {
      return sendError(res, 'Worker profile not found', 404);
    }

    const worker_id = workerResult.rows[0].worker_id;

    const earningsResult = await pool.query(
      `SELECT we.*, e.title as errand_title, e.completed_at
       FROM worker_earnings we
       JOIN errands e ON we.errand_id = e.errand_id
       WHERE we.worker_id = $1
       ORDER BY we.created_at DESC`,
      [worker_id]
    );

    const totals = await pool.query(
      `SELECT 
         COALESCE(SUM(gross_service_fee), 0) as total_gross,
         COALESCE(SUM(commission_amount), 0) as total_commission,
         COALESCE(SUM(net_worker_earning), 0) as total_net,
         COALESCE(SUM(CASE WHEN payout_status = 'pending' THEN net_worker_earning ELSE 0 END), 0) as pending_payout,
         COALESCE(SUM(CASE WHEN payout_status = 'completed' THEN net_worker_earning ELSE 0 END), 0) as completed_payout
       FROM worker_earnings
       WHERE worker_id = $1`,
      [worker_id]
    );

    return sendSuccess(res, {
      earnings: earningsResult.rows,
      totals: totals.rows[0],
    });
  } catch (error) {
    console.error('Get earnings error:', error);
    return sendError(res, 'Failed to fetch earnings', 500);
  }
};
