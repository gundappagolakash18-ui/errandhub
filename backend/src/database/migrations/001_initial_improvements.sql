-- Migration 001: ErrandHub schema enhancements, constraints, indexes, and settings
-- Safe and idempotent for existing databases; preserves all existing records.

-- 1. Worker profile enhancements for verification transparency
ALTER TABLE worker_profiles
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP;

-- 2. Worker verifications enhancements
ALTER TABLE worker_verifications
  ADD COLUMN IF NOT EXISTS document_number VARCHAR(100),
  ADD COLUMN IF NOT EXISTS full_legal_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 3. Errands enhancements for cancellation tracking and payment-mode isolation
ALTER TABLE errands
  ADD COLUMN IF NOT EXISTS payment_mode VARCHAR(30) DEFAULT 'deferred_no_payment',
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;

-- 4. Errand assignments safety: default expiration and single accepted worker guarantee
ALTER TABLE errand_assignments
  ALTER COLUMN offer_expiration_at SET DEFAULT (CURRENT_TIMESTAMP + INTERVAL '5 minutes');

CREATE UNIQUE INDEX IF NOT EXISTS idx_errand_assignments_unique_accepted
  ON errand_assignments(errand_id)
  WHERE assignment_status = 'accepted';

-- 5. Spatial & performance indexes
CREATE INDEX IF NOT EXISTS idx_worker_locations_worker_recorded
  ON worker_locations(worker_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_errands_pickup_geog
  ON errands USING GIST ((ST_SetSRID(ST_MakePoint(pickup_lng, pickup_lat), 4326)::geography))
  WHERE pickup_lng IS NOT NULL AND pickup_lat IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_worker_earnings_errand_unique
  ON worker_earnings(errand_id);

-- 6. Default platform settings for matching radius and payment integration mode
INSERT INTO platform_settings (setting_name, setting_value)
VALUES
  ('nearby_search_radius_km', '10'),
  ('payment_integration_enabled', 'false')
ON CONFLICT (setting_name) DO NOTHING;
