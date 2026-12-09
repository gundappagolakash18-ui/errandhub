import express from 'express';
import { param, body } from 'express-validator';
import { validate } from '../middleware/validation';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import {
  getDashboardStats,
  getPendingVerifications,
  getAllWorkers,
  getWorkerById,
  approveWorker,
  rejectWorker,
  toggleWorkerStatus,
  getAllUsers,
  updateUserStatus,
  getAllErrands,
  getPaymentOverview,
} from '../controllers/adminController';

const router = express.Router();

// All routes require authentication and admin role
router.use(authenticateToken);
router.use(requireAdmin);

// Dashboard stats
router.get('/stats', getDashboardStats);

// Get pending worker verifications
router.get('/verifications/pending', getPendingVerifications);

// Get all workers
router.get('/workers', getAllWorkers);

// Get worker details
router.get(
  '/workers/:worker_id',
  validate([param('worker_id').isUUID().withMessage('Invalid worker ID')]),
  getWorkerById
);

// Approve worker
router.post(
  '/workers/:worker_id/approve',
  validate([param('worker_id').isUUID().withMessage('Invalid worker ID')]),
  approveWorker
);

// Reject worker
router.post(
  '/workers/:worker_id/reject',
  validate([
    param('worker_id').isUUID().withMessage('Invalid worker ID'),
    body('reason').trim().notEmpty().withMessage('Rejection reason is required'),
  ]),
  rejectWorker
);

// Toggle worker status (suspend/unsuspend)
router.post(
  '/workers/:worker_id/status',
  validate([
    param('worker_id').isUUID().withMessage('Invalid worker ID'),
    body('status').isIn(['verified', 'suspended']).withMessage('Invalid status'),
    body('reason').optional({ values: 'falsy' }).isString(),
  ]),
  toggleWorkerStatus
);

// Get all users
router.get('/users', getAllUsers);

// Suspend/activate user
router.post(
  '/users/:user_id/status',
  validate([
    param('user_id').isUUID().withMessage('Invalid user ID'),
    body('account_status').isIn(['active', 'suspended']).withMessage('Invalid account status'),
  ]),
  updateUserStatus
);

// Get all errands
router.get('/errands', getAllErrands);

// Get payment overview
router.get('/payments', getPaymentOverview);

export default router;
