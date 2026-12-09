import { pool } from '../config/database';
import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Database setup script
 * Run this to create all tables and initialize the database
 */
const setupDatabase = async () => {
  const client = await pool.connect();
  
  try {
    console.log('Starting database setup...\n');

    // Read the schema file
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    console.log('Executing schema...');
    await client.query(schema);
    
    console.log('✓ Schema created successfully\n');

    // Verify tables were created
    const tablesResult = await client.query(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename
    `);

    console.log('Created tables:');
    tablesResult.rows.forEach((row, index) => {
      console.log(`  ${index + 1}. ${row.tablename}`);
    });

    console.log('\n✓ Database setup completed successfully!\n');
    console.log('You can now start the server with: npm run dev\n');

  } catch (error) {
    console.error('Database setup failed:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
};

// Run the setup
setupDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Setup error:', error);
    process.exit(1);
  });
