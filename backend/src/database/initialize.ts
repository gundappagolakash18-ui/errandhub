import * as fs from 'fs';
import * as path from 'path';
import { pool } from '../config/database';

const initializeDatabase = async () => {
  const client = await pool.connect();

  try {
    const { rows } = await client.query("SELECT to_regclass('public.users') AS users_table");

    if (!rows[0].users_table) {
      const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
      console.log('Initializing the ErrandHub database schema...');
      await client.query('BEGIN');
      try {
        await client.query(schema);
        await client.query('COMMIT');
        console.log('Database schema initialized.');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    } else {
      console.log('Database schema already exists; preserving existing data.');
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const migrationsDir = path.join(__dirname, 'migrations');
    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const filename of migrationFiles) {
      const alreadyApplied = await client.query(
        'SELECT 1 FROM schema_migrations WHERE filename = $1',
        [filename]
      );
      if (alreadyApplied.rows.length > 0) continue;

      const sql = fs.readFileSync(path.join(migrationsDir, filename), 'utf-8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [filename]
        );
        await client.query('COMMIT');
        console.log(`Applied database migration ${filename}.`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
};

initializeDatabase().catch((error) => {
  console.error('Database initialization failed:', error);
  process.exitCode = 1;
});
