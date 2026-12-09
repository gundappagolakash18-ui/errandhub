import express from 'express';
import { body } from 'express-validator';
import { validate } from '../middleware/validation';
import { authenticateToken } from '../middleware/auth';
import {
  registerCustomer,
  registerWorker,
  login,
  getCurrentUser,
  updateProfile,
  verifyOTP,
} from '../controllers/authController';

const router = express.Router();

// Customer Registration
router.post(
  '/register/customer',
  validate([
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('phone_number')
      .trim()
      .isLength({ min: 7, max: 20 })
      .withMessage('Valid phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('default_address').optional({ values: 'falsy' }).trim().isString(),
    body('emergency_contact').optional({ values: 'falsy' }).trim().isString(),
  ]),
  registerCustomer
);

// Worker Registration
router.post(
  '/register/worker',
  validate([
    body('full_name').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('phone_number')
      .trim()
      .isLength({ min: 7, max: 20 })
      .withMessage('Valid phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('operating_area').trim().notEmpty().withMessage('Operating area is required'),
    body('document_type').optional({ values: 'falsy' }).trim().isString(),
    body('document_number').optional({ values: 'falsy' }).trim().isString(),
    body('verification_reference').optional({ values: 'falsy' }).trim().isString(),
  ]),
  registerWorker
);

// Login
router.post(
  '/login',
  validate([
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ]),
  login
);

// Get Current User
router.get('/me', authenticateToken, getCurrentUser);

// Update Profile
router.put(
  '/profile',
  authenticateToken,
  validate([
    body('full_name').optional().trim().notEmpty().withMessage('Full name cannot be empty'),
    body('phone_number')
      .optional()
      .trim()
      .isLength({ min: 7, max: 20 })
      .withMessage('Valid phone number is required'),
    body('default_address').optional().isString(),
    body('emergency_contact').optional().isString(),
    body('operating_area').optional().trim().notEmpty().withMessage('Operating area cannot be empty'),
  ]),
  updateProfile
);

// Verify OTP
router.post(
  '/verify-otp',
  authenticateToken,
  validate([
    body('phone_number').trim().notEmpty().withMessage('Phone number is required'),
    body('otp').trim().isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
  ]),
  verifyOTP
);

export default router;
