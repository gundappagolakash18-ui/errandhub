import express from 'express';
import { body } from 'express-validator';
import { getCurrentUser, updateProfile } from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';
import { validate } from '../middleware/validation';

const router = express.Router();

router.get('/me', authenticateToken, getCurrentUser);

router.put(
  '/profile',
  authenticateToken,
  validate([
    body('full_name').optional().trim().notEmpty().withMessage('Full name cannot be empty'),
    body('phone_number').optional({ values: 'falsy' }).trim().isLength({ min: 7, max: 20 }).withMessage('Valid phone number is required'),
    body('default_address').optional().isString(),
    body('emergency_contact').optional().isString(),
    body('operating_area').optional().trim().notEmpty().withMessage('Operating area cannot be empty'),
    body('profile_photo').optional({ values: 'falsy' }).isURL().withMessage('Profile photo must be a valid URL'),
  ]),
  updateProfile
);

export default router;
