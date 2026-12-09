# ErrandHub Setup Guide

## Quick Start

Follow these steps to get the ErrandHub platform running on your local machine.

### Prerequisites

Ensure you have the following installed:

- **Node.js** v18 or higher ([Download](https://nodejs.org/))
- **PostgreSQL** v14 or higher ([Download](https://www.postgresql.org/download/))
- **Git** ([Download](https://git-scm.com/downloads))

### Step 1: Install PostgreSQL and PostGIS

#### Windows:
1. Download and install PostgreSQL from the official website
2. During installation, include Stack Builder
3. Use Stack Builder to install PostGIS extension

#### macOS (using Homebrew):
```bash
brew install postgresql@14 postgis
brew services start postgresql@14
```

#### Linux (Ubuntu/Debian):
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib postgis
sudo systemctl start postgresql
```

### Step 2: Create Database

Open PostgreSQL command line:

```bash
# Windows: Use psql from Start Menu or:
psql -U postgres

# macOS/Linux:
sudo -u postgres psql
```

Create the database:

```sql
CREATE DATABASE errandhub;
\c errandhub
CREATE EXTENSION postgis;
\q
```

### Step 3: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 4: Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=errandhub
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Configuration
JWT_SECRET=your_very_secure_random_secret_key_here
JWT_EXPIRES_IN=7d

# Server Configuration
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# Platform Configuration
CUSTOMER_PLATFORM_FEE=50
WORKER_COMMISSION_PERCENTAGE=10
DEFAULT_CURRENCY=INR
```

**Important**: Replace `your_postgres_password` and `JWT_SECRET` with secure values!

### Step 5: Set Up Database Schema

Run the database setup script:

```bash
npm run db:setup
```

This will create all the required tables and indexes.

### Step 6: Start the Backend Server

```bash
npm run dev
```

You should see:

```
╔═══════════════════════════════════════════╗
║                                           ║
║          ErrandHub API Server             ║
║                                           ║
║  Environment: development                 ║
║  Port: 5000                               ║
║  API Version: v1                          ║
║                                           ║
║  🚀 Server is running!                    ║
║  📡 API URL: http://localhost:5000        ║
║  📚 Health: http://localhost:5000/health  ║
║                                           ║
╚═══════════════════════════════════════════╝
```

### Step 7: Test the API

#### Check Health Endpoint:
```bash
curl http://localhost:5000/health
```

#### Register a Customer:
```bash
curl -X POST http://localhost:5000/api/v1/auth/register/customer \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "John Doe",
    "email": "john@example.com",
    "phone_number": "+1234567890",
    "password": "password123"
  }'
```

#### Login:
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "password123"
  }'
```

## Common Issues & Solutions

### Issue: "password authentication failed for user postgres"
**Solution**: Update the `DB_PASSWORD` in your `.env` file with the correct PostgreSQL password.

### Issue: "database 'errandhub' does not exist"
**Solution**: Run the CREATE DATABASE command from Step 2.

### Issue: "PostGIS extension not found"
**Solution**: Install PostGIS and run `CREATE EXTENSION postgis;` in your database.

### Issue: Port 5000 already in use
**Solution**: Change the `PORT` in your `.env` file to another port like 5001.

### Issue: Module not found errors
**Solution**: Run `npm install` again in the backend directory.

## Development Workflow

### Starting the Server
```bash
cd backend
npm run dev
```

### Building for Production
```bash
cd backend
npm run build
npm start
```

### Database Commands

**Reset Database**:
```bash
psql -U postgres
DROP DATABASE errandhub;
CREATE DATABASE errandhub;
\c errandhub
CREATE EXTENSION postgis;
\q
npm run db:setup
```

**Backup Database**:
```bash
pg_dump -U postgres errandhub > backup.sql
```

**Restore Database**:
```bash
psql -U postgres errandhub < backup.sql
```

## Project Structure

```
errandhub/
├── backend/
│   ├── src/
│   │   ├── config/          # Database config
│   │   ├── controllers/     # Business logic
│   │   ├── middleware/      # Auth, validation
│   │   ├── routes/          # API endpoints
│   │   ├── types/           # TypeScript types
│   │   ├── utils/           # Helper functions
│   │   ├── database/        # Schema & migrations
│   │   └── server.ts        # Entry point
│   ├── .env                 # Environment variables
│   ├── package.json
│   └── tsconfig.json
└── README.md
```

## Next Steps

1. **Frontend Development**: Create the React frontend in the `frontend/` directory
2. **Payment Integration**: Integrate with a payment provider (Razorpay, Stripe, etc.)
3. **Real-time Features**: Add WebSocket support for live tracking
4. **SMS/OTP**: Integrate with SMS provider (Twilio, AWS SNS, etc.)
5. **Maps Integration**: Add Google Maps or Mapbox for location features
6. **Worker Verification**: Integrate identity verification service
7. **File Uploads**: Set up cloud storage (AWS S3, Cloudinary, etc.)

## API Documentation

### Authentication Endpoints
- `POST /api/v1/auth/register/customer` - Register as customer
- `POST /api/v1/auth/register/worker` - Register as worker
- `POST /api/v1/auth/login` - Login
- `GET /api/v1/auth/me` - Get current user
- `POST /api/v1/auth/verify-otp` - Verify phone OTP

### Customer Endpoints
- `POST /api/v1/errands` - Create errand
- `GET /api/v1/errands/my-errands` - Get my errands
- `GET /api/v1/errands/:id` - Get errand details
- `POST /api/v1/errands/:id/increase-fee` - Increase service fee
- `POST /api/v1/errands/:id/cancel` - Cancel errand
- `POST /api/v1/errands/:id/confirm` - Confirm completion

### Worker Endpoints
- `GET /api/v1/worker/profile` - Get profile
- `POST /api/v1/worker/availability` - Update availability
- `GET /api/v1/worker/requests` - Get nearby errands
- `POST /api/v1/worker/errands/:id/accept` - Accept errand
- `POST /api/v1/worker/errands/:id/reject` - Reject errand
- `POST /api/v1/worker/location` - Update location
- `POST /api/v1/worker/errands/:id/status` - Update errand status
- `GET /api/v1/worker/earnings` - Get earnings

## Support

For issues or questions, refer to the architecture document or check the code comments.

Happy coding! 🚀
