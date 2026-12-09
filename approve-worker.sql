-- ErrandHub - Quick Worker Approval Script
-- Run this in PostgreSQL to approve pending workers

-- Option 1: Approve ALL pending workers
UPDATE worker_profiles 
SET verification_status = 'verified' 
WHERE verification_status = 'pending';

-- Option 2: Approve specific worker by email
-- UPDATE worker_profiles 
-- SET verification_status = 'verified' 
-- WHERE user_id = (SELECT user_id FROM users WHERE email = 'worker@example.com');

-- Option 3: Approve specific worker by name
-- UPDATE worker_profiles 
-- SET verification_status = 'verified' 
-- WHERE user_id = (SELECT user_id FROM users WHERE full_name = 'Worker Name');

-- Check verification status of all workers
SELECT 
    u.full_name,
    u.email,
    wp.verification_status,
    wp.created_at
FROM worker_profiles wp
JOIN users u ON wp.user_id = u.user_id
ORDER BY wp.created_at DESC;
