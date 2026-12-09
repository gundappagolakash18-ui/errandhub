import dotenv from 'dotenv';
import { pool } from '../config/database';
import { hashPassword } from '../utils/password';

dotenv.config();

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || 'admin@errandhub.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@123456';
  const fullName = process.env.ADMIN_NAME || 'Platform Admin';
  const phoneNumber = process.env.ADMIN_PHONE || '+919999999999';

  const client = await pool.connect();
  try {
    const existing = await client.query(
      'SELECT user_id, email, role FROM users WHERE email = $1',
      [email]
    );

    if (existing.rows.length > 0) {
      const user = existing.rows[0];
      if (user.role !== 'admin') {
        throw new Error(`User ${email} already exists with role '${user.role}'`);
      }
      console.log(`Admin user already exists: ${email}`);
      return;
    }

    const passwordHash = await hashPassword(password);
    const result = await client.query(
      `INSERT INTO users (full_name, email, phone_number, password_hash, role, account_status, email_verified, phone_verified)
       VALUES ($1, $2, $3, $4, 'admin', 'active', true, true)
       RETURNING user_id, full_name, email, role`,
      [fullName, email, phoneNumber, passwordHash]
    );

    console.log('Admin user created successfully:', result.rows[0]);
  } finally {
    client.release();
    await pool.end();
  }
};

seedAdmin()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Admin seed error:', error);
    process.exit(1);
  });
