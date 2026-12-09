require('dotenv').config();
const { Pool } = require('pg');

const poolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'errandhub',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
};

console.log('Testing database connection with:');
console.log('Host:', poolConfig.host);
console.log('Port:', poolConfig.port);
console.log('Database:', poolConfig.database);
console.log('User:', poolConfig.user);
console.log('Password provided:', !!poolConfig.password);
console.log('Password length:', poolConfig.password?.length);
console.log('\nAttempting connection...\n');

const pool = new Pool(poolConfig);

pool.query('SELECT NOW()')
  .then(result => {
    console.log('✓ Connection successful!');
    console.log('Server time:', result.rows[0].now);
    pool.end();
    process.exit(0);
  })
  .catch(err => {
    console.error('✗ Connection failed!');
    console.error('Error code:', err.code);
    console.error('Error message:', err.message);
    if (err.code === '28P01') {
      console.error('\n⚠️  AUTHENTICATION FAILED');
      console.error('This means the password is incorrect or the user does not exist.');
      console.error('Please verify:');
      console.error('1. The password in backend/.env matches your PostgreSQL password');
      console.error('2. The user "postgres" exists and has the correct password');
    }
    pool.end();
    process.exit(1);
  });
