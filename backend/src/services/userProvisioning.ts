import type { User as SupabaseUser } from '@supabase/supabase-js';
import { pool } from '../config/database';

export const findOrCreatePublicUser = async (authUser: SupabaseUser) => {
  const email = authUser.email?.trim().toLowerCase();
  if (!email) throw new Error('The Supabase account does not have an email address');

  const linked = await pool.query(
    'SELECT user_id, role, email, account_status FROM users WHERE auth_user_id = $1',
    [authUser.id]
  );
  if (linked.rows.length > 0) {
    await pool.query(
      'UPDATE users SET email_verified = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
      [Boolean(authUser.email_confirmed_at), linked.rows[0].user_id]
    );
    return linked.rows[0];
  }

  const existing = await pool.query(
    'SELECT user_id, role, email, account_status FROM users WHERE LOWER(email) = $1',
    [email]
  );
  if (existing.rows.length > 0) {
    await pool.query(
      'UPDATE users SET auth_user_id = $1, email_verified = $2, updated_at = CURRENT_TIMESTAMP WHERE user_id = $3',
      [authUser.id, Boolean(authUser.email_confirmed_at), existing.rows[0].user_id]
    );
    return existing.rows[0];
  }

  const metadata = authUser.user_metadata || {};
  const role = metadata.role === 'worker' ? 'worker' : 'customer';
  const fullName = String(metadata.full_name || metadata.name || email.split('@')[0]).trim() || email.split('@')[0];
  const rawPhone = metadata.phone_number ? String(metadata.phone_number).trim() : null;
  let phoneNumber = rawPhone || null;
  const operatingArea = metadata.operating_area ? String(metadata.operating_area).trim() : null;
  const profilePhoto = metadata.avatar_url || metadata.picture || null;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (phoneNumber) {
      const phoneConflict = await client.query(
        'SELECT user_id FROM users WHERE phone_number = $1 LIMIT 1',
        [phoneNumber]
      );
      if (phoneConflict.rows.length > 0) {
        phoneNumber = null;
      }
    }

    const inserted = await client.query(
      `INSERT INTO users (auth_user_id, full_name, email, phone_number, role, email_verified)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING user_id, role, email, account_status`,
      [authUser.id, fullName, email, phoneNumber, role, Boolean(authUser.email_confirmed_at)]
    );
    const user = inserted.rows[0];

    if (role === 'worker') {
      const worker = await client.query(
        `INSERT INTO worker_profiles (user_id, profile_photo, operating_area, verification_status, availability_status)
         VALUES ($1, $2, $3, 'pending', 'offline')
         RETURNING worker_id`,
        [user.user_id, profilePhoto, operatingArea]
      );
      if (metadata.document_number || metadata.document_type || metadata.verification_reference) {
        await client.query(
          `INSERT INTO worker_verifications
             (worker_id, provider, verification_reference, document_type, document_number, full_legal_name, status)
           VALUES ($1, 'manual_submission', $2, $3, $4, $5, 'pending')`,
          [
            worker.rows[0].worker_id,
            metadata.verification_reference || null,
            metadata.document_type || 'government_id',
            metadata.document_number || null,
            fullName,
          ]
        );
      }
    } else {
      await client.query('INSERT INTO customer_profiles (user_id, profile_photo) VALUES ($1, $2)', [user.user_id, profilePhoto]);
    }

    await client.query('COMMIT');
    return user;
  } catch (error: any) {
    await client.query('ROLLBACK');
    if (error?.code === '23505') {
      const raceUser = await pool.query(
        'SELECT user_id, role, email, account_status FROM users WHERE auth_user_id = $1 OR LOWER(email) = $2 LIMIT 1',
        [authUser.id, email]
      );
      if (raceUser.rows.length > 0) {
        return raceUser.rows[0];
      }
    }
    throw error;
  } finally {
    client.release();
  }
};
