import { Request } from 'express';

// User roles
export type UserRole = 'customer' | 'worker' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'deleted';

export type VerificationStatus = 
  | 'not_started' 
  | 'pending' 
  | 'under_review' 
  | 'verified' 
  | 'rejected' 
  | 'suspended';

export type AvailabilityStatus = 'online' | 'offline' | 'busy';

export type ErrandStatus = 
  | 'draft'
  | 'awaiting_payment'
  | 'searching_worker'
  | 'worker_assigned'
  | 'worker_on_way'
  | 'worker_arrived'
  | 'in_progress'
  | 'awaiting_authorization'
  | 'awaiting_handover'
  | 'awaiting_confirmation'
  | 'completed'
  | 'cancelled'
  | 'disputed'
  | 'refund_processing';

export type AssignmentStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export type PaymentStatus = 
  | 'pending' 
  | 'completed' 
  | 'failed' 
  | 'refunded' 
  | 'partially_refunded';

export type TransactionType = 
  | 'customer_payment'
  | 'worker_payout'
  | 'platform_fee'
  | 'commission'
  | 'expense_payment'
  | 'refund'
  | 'adjustment';

export type ExpenseAuthStatus = 'pending' | 'approved' | 'rejected' | 'paid';

export type PayoutStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type DisputeStatus = 'open' | 'investigating' | 'resolved' | 'closed';

// User interface
export interface User {
  user_id: string;
  auth_user_id?: string | null;
  full_name: string;
  email: string;
  phone_number?: string | null;
  password_hash?: string | null;
  role: UserRole;
  account_status: AccountStatus;
  email_verified: boolean;
  phone_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

// Customer profile
export interface CustomerProfile {
  customer_id: string;
  user_id: string;
  profile_photo?: string;
  default_address?: string;
  emergency_contact?: string;
  created_at: Date;
}

// Worker profile
export interface WorkerProfile {
  worker_id: string;
  user_id: string;
  profile_photo?: string;
  verification_status: VerificationStatus;
  rating_average: number;
  total_completed_tasks: number;
  completion_percentage: number;
  availability_status: AvailabilityStatus;
  operating_area?: string;
  created_at: Date;
  updated_at: Date;
}

// Errand
export interface Errand {
  errand_id: string;
  customer_id: string;
  title: string;
  description: string;
  category: string;
  pickup_location?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  destination_location?: string;
  destination_lat?: number;
  destination_lng?: number;
  meeting_location?: string;
  meeting_lat?: number;
  meeting_lng?: number;
  estimated_expenses: number;
  initial_service_fee: number;
  current_service_fee: number;
  customer_platform_fee: number;
  urgency: 'normal' | 'urgent';
  preferred_time?: Date;
  status: ErrandStatus;
  assigned_worker_id?: string;
  handover_required: boolean;
  created_at: Date;
  updated_at: Date;
  completed_at?: Date;
}

// Location
export interface WorkerLocation {
  location_id: string;
  worker_id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  recorded_at: Date;
  active_errand_id?: string;
}

// Payment
export interface Payment {
  payment_id: string;
  errand_id: string;
  customer_id: string;
  provider_reference?: string;
  total_amount: number;
  payment_status: PaymentStatus;
  currency: string;
  created_at: Date;
}

// Transaction
export interface Transaction {
  transaction_id: string;
  errand_id?: string;
  transaction_type: TransactionType;
  amount: number;
  payer_id?: string;
  payee_reference?: string;
  transaction_status: string;
  provider_reference?: string;
  created_at: Date;
}

// Expense Authorization
export interface ExpenseAuthorization {
  authorization_id: string;
  errand_id: string;
  worker_id: string;
  requested_amount: number;
  approved_amount?: number;
  purpose: string;
  status: ExpenseAuthStatus;
  customer_approval_timestamp?: Date;
  receipt_reference?: string;
  created_at: Date;
}

// Worker Earnings
export interface WorkerEarning {
  earning_id: string;
  worker_id: string;
  errand_id: string;
  gross_service_fee: number;
  commission_percentage: number;
  commission_amount: number;
  net_worker_earning: number;
  payout_status: PayoutStatus;
  created_at: Date;
}

// Rating
export interface Rating {
  rating_id: string;
  errand_id: string;
  reviewer_id: string;
  reviewed_user_id: string;
  rating: number;
  review_text?: string;
  created_at: Date;
}

// Message
export interface Message {
  message_id: string;
  errand_id: string;
  sender_id: string;
  receiver_id: string;
  message_content: string;
  attachment_reference?: string;
  created_at: Date;
}

// Dispute
export interface Dispute {
  dispute_id: string;
  errand_id: string;
  raised_by: string;
  category: string;
  description: string;
  evidence_reference?: string;
  status: DisputeStatus;
  assigned_admin_id?: string;
  resolution?: string;
  created_at: Date;
  resolved_at?: Date;
}

// Notification
export interface Notification {
  notification_id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  read_status: boolean;
  created_at: Date;
}

// JWT Payload
export interface JWTPayload {
  userId: string;
  role: UserRole;
  email: string;
}

// Extended Express Request with user
export interface AuthRequest extends Request {
  user?: JWTPayload;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

// Registration request types
export interface CustomerRegistrationRequest {
  full_name: string;
  email: string;
  phone_number: string;
  password: string;
}

export interface WorkerRegistrationRequest {
  full_name: string;
  email: string;
  phone_number: string;
  password: string;
  operating_area: string;
  profile_photo?: string;
}

// Login request
export interface LoginRequest {
  email: string;
  password: string;
}

// Errand creation request
export interface CreateErrandRequest {
  title: string;
  description: string;
  category: string;
  pickup_location?: string;
  pickup_lat?: number;
  pickup_lng?: number;
  destination_location?: string;
  destination_lat?: number;
  destination_lng?: number;
  meeting_location?: string;
  meeting_lat?: number;
  meeting_lng?: number;
  estimated_expenses: number;
  initial_service_fee: number;
  urgency: 'normal' | 'urgent';
  preferred_time?: string;
  handover_required: boolean | 'true' | 'false';
}

// Nearby worker search
export interface NearbyWorkerQuery {
  latitude: number;
  longitude: number;
  radius_km: number;
  category?: string;
}
