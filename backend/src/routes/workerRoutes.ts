import express from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation';
import { authenticateToken, requireWorker } from '../middleware/auth';
import {
  getWorkerProfile,
  submitVerification,
  updateAvailability,
  getNearbyErrands,
  acceptErrand,
  rejectErrand,
  updateLocation,
  getActiveErrand,
  getWorkerErrands,
  updateErrandStatus,
  getEarnings,
} from '../controllers/workerController';

const router = express.Router();

// All routes require authentication and worker role
router.use(authenticateToken);
router.use(requireWorker);

// Get worker profile
router.get('/profile', getWorkerProfile);

// Submit or resubmit worker verification details
router.post(
  '/verification',
  validate([
    body('document_type').trim().notEmpty().withMessage('Document type is required'),
    body('document_number').trim().notEmpty().withMessage('Document number is required'),
    body('verification_reference').optional({ values: 'falsy' }).trim().isString(),
    body('full_legal_name').optional({ values: 'falsy' }).trim().isString(),
    body('operating_area').optional({ values: 'falsy' }).trim().isString(),
    body('notes').optional({ values: 'falsy' }).trim().isString(),
  ]),
  submitVerification
);

// Update availability
router.post(
  '/availability',
  validate([
    body('availability_status')
      .isIn(['online', 'offline', 'busy'])
      .withMessage('Invalid availability status'),
  ]),
  updateAvailability
);

// Get nearby available errands
router.get('/requests', getNearbyErrands);

// Get active errand
router.get('/active-errand', getActiveErrand);

// Get worker's errand history
router.get('/errands', getWorkerErrands);

// Accept errand
router.post(
  '/errands/:errand_id/accept',
  validate([param('errand_id').isUUID().withMessage('Invalid errand ID')]),
  acceptErrand
);

// Reject errand
router.post(
  '/errands/:errand_id/reject',
  validate([param('errand_id').isUUID().withMessage('Invalid errand ID')]),
  rejectErrand
);

// Update location
router.post(
  '/location',
  validate([
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
    body('accuracy').optional({ values: 'null' }).isFloat({ min: 0 }),
  ]),
  updateLocation
);

// Update errand status
router.post(
  '/errands/:errand_id/status',
  validate([
    param('errand_id').isUUID().withMessage('Invalid errand ID'),
    body('status')
      .isIn([
        'worker_on_way',
        'worker_arrived',
        'in_progress',
        'awaiting_handover',
        'awaiting_confirmation',
      ])
      .withMessage('Invalid status'),
  ]),
  updateErrandStatus
);

// Get earnings
router.get('/earnings', getEarnings);

export default router;
