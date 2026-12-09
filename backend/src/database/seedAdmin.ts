import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { pool } from '../config/database';

dotenv.config();

const required = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const seedAdmin = async () => {
  const email = required('ADMIN_EMAIL').toLowerCase();
  const password = required('ADMIN_PASSWORD');
  const fullName = required('ADMIN_NAME');
  const phoneNumber = process.env.ADMIN_PHONE?.trim() || null;
  const supabase = createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let authUserId: string;
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, phone_number: phoneNumber, role: 'admin' },
  });

  if (error) {
    if (!/already|exists|registered/i.test(error.message)) throw error;
    const { data: users, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) throw listError;
    const existingAuthUser = users.users.find((user) => user.email?.toLowerCase() === email);
    if (!existingAuthUser) throw new Error('The admin already exists but could not be found in Supabase Auth');
    authUserId = existingAuthUser.id;
    const { error: updateError } = await supabase.auth.admin.updateUserById(authUserId, { password });
    if (updateError) throw updateError;
  } else {
    authUserId = data.user.id;
  }

  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT user_id, role FROM users WHERE LOWER(email) = $1', [email]);
    if (existing.rows.length > 0 && existing.rows[0].role !== 'admin') {
      throw new Error(`User ${email} already exists with role '${existing.rows[0].role}'`);
    }
    if (existing.rows.length > 0) {
      await client.query(
        `UPDATE users SET auth_user_id = $1, full_name = $2, phone_number = $3,
         email_verified = true, updated_at = CURRENT_TIMESTAMP WHERE user_id = $4`,
        [authUserId, fullName, phoneNumber, existing.rows[0].user_id]
      );
    } else {
      await client.query(
        `INSERT INTO users (auth_user_id, full_name, email, phone_number, role, account_status, email_verified)
         VALUES ($1, $2, $3, $4, 'admin', 'active', true)`,
        [authUserId, fullName, email, phoneNumber]
      );
    }
    console.log(`Admin user ready: ${email}`);
  } finally {
    client.release();
  }
};

seedAdmin()
  .catch((error) => {
    console.error('Admin seed error:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
