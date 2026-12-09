import express from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validation';
import { authenticateToken, requireCustomer } from '../middleware/auth';
import {
  createErrand,
  getMyErrands,
  getErrandById,
  increaseServiceFee,
  cancelErrand,
  confirmCompletion,
} from '../controllers/errandController';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Create errand (customers only)
router.post(
  '/',
  requireCustomer,
  validate([
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('category').trim().notEmpty().withMessage('Category is required'),
    body('pickup_location').trim().notEmpty().withMessage('Pickup location is required'),
    body('pickup_lat')
      .notEmpty()
      .withMessage('Pickup latitude is required')
      .isFloat({ min: -90, max: 90 })
      .withMessage('Valid pickup latitude (-90 to 90) is required'),
    body('pickup_lng')
      .notEmpty()
      .withMessage('Pickup longitude is required')
      .isFloat({ min: -180, max: 180 })
      .withMessage('Valid pickup longitude (-180 to 180) is required'),
    body('destination_lat')
      .optional({ values: 'falsy' })
      .isFloat({ min: -90, max: 90 })
      .withMessage('Invalid destination latitude'),
    body('destination_lng')
      .optional({ values: 'falsy' })
      .isFloat({ min: -180, max: 180 })
      .withMessage('Invalid destination longitude'),
    body('meeting_lat')
      .optional({ values: 'falsy' })
      .isFloat({ min: -90, max: 90 })
      .withMessage('Invalid meeting latitude'),
    body('meeting_lng')
      .optional({ values: 'falsy' })
      .isFloat({ min: -180, max: 180 })
      .withMessage('Invalid meeting longitude'),
    body('estimated_expenses')
      .isFloat({ min: 0 })
      .withMessage('Estimated expenses must be a non-negative number'),
    body('initial_service_fee')
      .isFloat({ min: 1 })
      .withMessage('Initial service fee must be at least 1'),
    body('urgency').isIn(['normal', 'urgent']).withMessage('Urgency must be normal or urgent'),
    body('handover_required').isBoolean().withMessage('Handover required must be true or false'),
  ]),
  createErrand
);

// Get my errands (customers only)
router.get('/my-errands', requireCustomer, getMyErrands);

// Get errand by ID
router.get(
  '/:errand_id',
  validate([param('errand_id').isUUID().withMessage('Invalid errand ID')]),
  getErrandById
);

// Increase service fee (customers only)
router.post(
  '/:errand_id/increase-fee',
  requireCustomer,
  validate([
    param('errand_id').isUUID().withMessage('Invalid errand ID'),
    body('new_service_fee').isFloat({ min: 1 }).withMessage('New service fee must be a positive number'),
  ]),
  increaseServiceFee
);

// Cancel errand (customers only)
router.post(
  '/:errand_id/cancel',
  requireCustomer,
  validate([
    param('errand_id').isUUID().withMessage('Invalid errand ID'),
    body('reason').optional({ values: 'falsy' }).isString(),
  ]),
  cancelErrand
);

// Confirm completion (customers only)
router.post(
  '/:errand_id/confirm',
  requireCustomer,
  validate([param('errand_id').isUUID().withMessage('Invalid errand ID')]),
  confirmCompletion
);

export default router;
