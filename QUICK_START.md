# ⚡ ErrandHub - 5 Minute Quick Start

## 🎯 Fastest Way to Get Running

### 1. Database Setup (1 minute)

Open command prompt and run:

```bash
# Start PostgreSQL (if not running)
# Windows: Check Services app
# Mac: brew services start postgresql

# Create database
psql -U postgres
```

In psql console:
```sql
CREATE DATABASE errandhub;
\c errandhub
CREATE EXTENSION postgis;
\q
```

### 2. Backend Setup (2 minutes)

```bash
cd backend

# Copy environment file
copy .env.example .env

# Edit .env - change these lines:
# DB_PASSWORD=your_actual_postgres_password
# JWT_SECRET=any_long_random_string_here

# Install dependencies (already done)
# npm install

# Setup database schema
npm run db:setup

# Start backend
npm run dev
```

**Backend running at http://localhost:5000** ✅

### 3. Frontend Setup (2 minutes)

Open NEW terminal:

```bash
cd frontend

# Copy environment file
copy .env.example .env

# Start frontend (dependencies already installed)
npm run dev
```

**Frontend running at http://localhost:3000** ✅

## 🎉 You're Ready!

Open **http://localhost:3000** in your browser

### Quick Test Flow:

1. **Register Customer** → Create account
2. **Create Errand** → Fill form and submit
3. **Open Incognito** → Register as Worker
4. **In database**, run:
   ```sql
   UPDATE worker_profiles SET verification_status = 'verified';
   ```
5. **Worker Login** → See requests → Accept errand
6. **Back to Customer** → See assigned worker

## 🆘 Common Issues

**"Can't connect to database"**
- Check PostgreSQL is running
- Verify password in `backend/.env`

**"Port already in use"**
- Backend: Change PORT in `.env`
- Frontend: Stop other processes on port 3000

**"Dependencies error"**
```bash
# Backend
cd backend
rm -rf node_modules package-lock.json
npm install

# Frontend
cd frontend
rm -rf node_modules package-lock.json
npm install
```

## ✨ What You Have

✅ Full authentication system
✅ Customer portal (create & manage errands)
✅ Worker portal (accept & track errands)
✅ Payment calculations (10% commission)
✅ Geospatial matching
✅ Database with PostGIS
✅ Modern React UI

**Everything works!** 🚀

---

Need detailed guide? See **SETUP_COMPLETE.md**
