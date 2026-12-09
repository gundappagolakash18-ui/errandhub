-- ErrandHub Database Schema
-- PostgreSQL with PostGIS extension for geospatial features

-- Enable PostGIS extension for location tracking
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- USERS table - Common authentication for all roles
CREATE TABLE users (
    user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_user_id UUID,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255),
    role VARCHAR(20) NOT NULL CHECK (role IN ('customer', 'worker', 'admin')),
    account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
    email_verified BOOLEAN DEFAULT FALSE,
    phone_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_users_auth_user_id ON users(auth_user_id) WHERE auth_user_id IS NOT NULL;

-- CUSTOMER_PROFILES table
CREATE TABLE customer_profiles (
    customer_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    profile_photo VARCHAR(500),
    default_address TEXT,
    emergency_contact VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);

-- WORKER_PROFILES table
CREATE TABLE worker_profiles (
    worker_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    profile_photo VARCHAR(500),
    verification_status VARCHAR(20) NOT NULL DEFAULT 'not_started' 
        CHECK (verification_status IN ('not_started', 'pending', 'under_review', 'verified', 'rejected', 'suspended')),
    rating_average DECIMAL(3,2) DEFAULT 0.00,
    total_completed_tasks INTEGER DEFAULT 0,
    completion_percentage DECIMAL(5,2) DEFAULT 0.00,
    availability_status VARCHAR(20) DEFAULT 'offline' CHECK (availability_status IN ('online', 'offline', 'busy')),
    operating_area TEXT,
    rejection_reason TEXT,
    verified_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);

-- WORKER_VERIFICATIONS table
CREATE TABLE worker_verifications (
    verification_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    worker_id UUID NOT NULL REFERENCES worker_profiles(worker_id) ON DELETE CASCADE,
    provider VARCHAR(100),
    verification_reference VARCHAR(255),
    document_type VARCHAR(50),
    document_number VARCHAR(100),
    full_legal_name VARCHAR(255),
    notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'expired')),
    verified_at TIMESTAMP,
    review_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ERRANDS table
CREATE TABLE errands (
    errand_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customer_profiles(customer_id),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    pickup_location TEXT,
    pickup_lat DECIMAL(10, 8),
    pickup_lng DECIMAL(11, 8),
    destination_location TEXT,
    destination_lat DECIMAL(10, 8),
    destination_lng DECIMAL(11, 8),
    meeting_location TEXT,
    meeting_lat DECIMAL(10, 8),
    meeting_lng DECIMAL(11, 8),
    estimated_expenses DECIMAL(10, 2) DEFAULT 0.00,
    initial_service_fee DECIMAL(10, 2) NOT NULL,
    current_service_fee DECIMAL(10, 2) NOT NULL,
    customer_platform_fee DECIMAL(10, 2) NOT NULL,
    urgency VARCHAR(20) DEFAULT 'normal' CHECK (urgency IN ('normal', 'urgent')),
    preferred_time TIMESTAMP,
    status VARCHAR(50) NOT NULL DEFAULT 'draft' 
        CHECK (status IN ('draft', 'awaiting_payment', 'searching_worker', 'worker_assigned', 
                         'worker_on_way', 'worker_arrived', 'in_progress', 
                         'awaiting_authorization', 'awaiting_handover', 'awaiting_confirmation', 
                         'completed', 'cancelled', 'disputed', 'refund_processing')),
    assigned_worker_id UUID REFERENCES worker_profiles(worker_id),
    handover_required BOOLEAN DEFAULT FALSE,
    payment_mode VARCHAR(30) DEFAULT 'deferred_no_payment',
    cancellation_reason TEXT,
    cancelled_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

-- ERRAND_ATTACHMENTS table
CREATE TABLE errand_attachments (
    attachment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id) ON DELETE CASCADE,
    uploaded_by UUID NOT NULL REFERENCES users(user_id),
    private_file_reference VARCHAR(500) NOT NULL,
    file_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expiration_at TIMESTAMP
);

-- ERRAND_ASSIGNMENTS table
CREATE TABLE errand_assignments (
    assignment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id) ON DELETE CASCADE,
    worker_id UUID NOT NULL REFERENCES worker_profiles(worker_id),
    offered_fee DECIMAL(10, 2) NOT NULL,
    assignment_status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (assignment_status IN ('pending', 'accepted', 'rejected', 'expired')),
    accepted_at TIMESTAMP,
    rejected_at TIMESTAMP,
    offer_expiration_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- WORKER_LOCATIONS table with PostGIS geometry
CREATE TABLE worker_locations (
    location_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    worker_id UUID NOT NULL REFERENCES worker_profiles(worker_id) ON DELETE CASCADE,
    location GEOGRAPHY(POINT, 4326),
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    accuracy DECIMAL(10, 2),
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    active_errand_id UUID REFERENCES errands(errand_id)
);

-- Create spatial index for efficient location queries
CREATE INDEX idx_worker_locations_geography ON worker_locations USING GIST(location);

-- PAYMENTS table
CREATE TABLE payments (
    payment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    customer_id UUID NOT NULL REFERENCES customer_profiles(customer_id),
    provider_reference VARCHAR(255),
    total_amount DECIMAL(10, 2) NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded', 'partially_refunded')),
    currency VARCHAR(3) DEFAULT 'INR',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- TRANSACTIONS table - append-only ledger
CREATE TABLE transactions (
    transaction_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID REFERENCES errands(errand_id),
    transaction_type VARCHAR(50) NOT NULL 
        CHECK (transaction_type IN ('customer_payment', 'worker_payout', 'platform_fee', 
                                    'commission', 'expense_payment', 'refund', 'adjustment')),
    amount DECIMAL(10, 2) NOT NULL,
    payer_id UUID REFERENCES users(user_id),
    payee_reference VARCHAR(255),
    transaction_status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (transaction_status IN ('pending', 'completed', 'failed', 'cancelled')),
    provider_reference VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- EXPENSE_AUTHORIZATIONS table
CREATE TABLE expense_authorizations (
    authorization_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    worker_id UUID NOT NULL REFERENCES worker_profiles(worker_id),
    requested_amount DECIMAL(10, 2) NOT NULL,
    approved_amount DECIMAL(10, 2),
    purpose TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
    customer_approval_timestamp TIMESTAMP,
    receipt_reference VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- WORKER_EARNINGS table
CREATE TABLE worker_earnings (
    earning_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    worker_id UUID NOT NULL REFERENCES worker_profiles(worker_id),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    gross_service_fee DECIMAL(10, 2) NOT NULL,
    commission_percentage DECIMAL(5, 2) NOT NULL,
    commission_amount DECIMAL(10, 2) NOT NULL,
    net_worker_earning DECIMAL(10, 2) NOT NULL,
    payout_status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (payout_status IN ('pending', 'processing', 'completed', 'failed')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- RATINGS table
CREATE TABLE ratings (
    rating_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    reviewer_id UUID NOT NULL REFERENCES users(user_id),
    reviewed_user_id UUID NOT NULL REFERENCES users(user_id),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(errand_id, reviewer_id)
);

-- MESSAGES table
CREATE TABLE messages (
    message_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    sender_id UUID NOT NULL REFERENCES users(user_id),
    receiver_id UUID NOT NULL REFERENCES users(user_id),
    message_content TEXT NOT NULL,
    attachment_reference VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- DISPUTES table
CREATE TABLE disputes (
    dispute_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    errand_id UUID NOT NULL REFERENCES errands(errand_id),
    raised_by UUID NOT NULL REFERENCES users(user_id),
    category VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    evidence_reference VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'open' 
        CHECK (status IN ('open', 'investigating', 'resolved', 'closed')),
    assigned_admin_id UUID REFERENCES users(user_id),
    resolution TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

-- NOTIFICATIONS table
CREATE TABLE notifications (
    notification_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    read_status BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ADMIN_AUDIT_LOGS table
CREATE TABLE admin_audit_logs (
    log_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID NOT NULL REFERENCES users(user_id),
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(50),
    target_id UUID,
    details JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- PLATFORM_SETTINGS table
CREATE TABLE platform_settings (
    setting_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_name VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone_number);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_errands_customer ON errands(customer_id);
CREATE INDEX idx_errands_worker ON errands(assigned_worker_id);
CREATE INDEX idx_errands_status ON errands(status);
CREATE INDEX idx_errands_created ON errands(created_at DESC);
CREATE INDEX idx_worker_profiles_verification ON worker_profiles(verification_status);
CREATE INDEX idx_worker_profiles_availability ON worker_profiles(availability_status);
CREATE INDEX idx_errand_assignments_worker ON errand_assignments(worker_id);
CREATE INDEX idx_errand_assignments_errand ON errand_assignments(errand_id);
CREATE INDEX idx_errand_assignments_status ON errand_assignments(assignment_status);
CREATE INDEX idx_payments_errand ON payments(errand_id);
CREATE INDEX idx_transactions_errand ON transactions(errand_id);
CREATE INDEX idx_transactions_type ON transactions(transaction_type);
CREATE INDEX idx_expense_auth_errand ON expense_authorizations(errand_id);
CREATE INDEX idx_worker_earnings_worker ON worker_earnings(worker_id);
CREATE INDEX idx_ratings_reviewed_user ON ratings(reviewed_user_id);
CREATE INDEX idx_messages_errand ON messages(errand_id);
CREATE INDEX idx_disputes_errand ON disputes(errand_id);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read_status);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_worker_profiles_updated_at BEFORE UPDATE ON worker_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_errands_updated_at BEFORE UPDATE ON errands
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default platform settings
INSERT INTO platform_settings (setting_name, setting_value) VALUES
    ('customer_platform_fee', '50'),
    ('worker_commission_percentage', '10'),
    ('default_currency', 'INR'),
    ('max_service_fee_increases', '5'),
    ('offer_expiration_minutes', '5'),
    ('location_update_interval_seconds', '10'),
    ('nearby_search_radius_km', '10'),
    ('payment_integration_enabled', 'false');
