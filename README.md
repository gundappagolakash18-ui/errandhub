# ErrandHub - On-Demand Errand Marketplace

ErrandHub is a two-sided marketplace platform connecting customers who need legitimate real-world tasks completed with verified nearby runners willing to perform those tasks.

## Project Overview

- **Primary Roles**: Customer, Worker (Runner), Administrator
- **Platform Model**: Two-sided marketplace with geospatial errand matching
- **Authentication**: Supabase Auth (email/password, password recovery, and Google OAuth) with automatic public profile provisioning
- **Revenue Model**: Customer platform fee + 10% worker commission (deferred no-payment mode enabled by default until payment gateway keys are configured)

## Tech Stack

**Backend (`backend/` & `api/`)**:
- Node.js with Express 5 & TypeScript
- PostgreSQL + PostGIS (geospatial distance queries with `ST_DWithin` / `ST_Distance`)
- Supabase Auth token verification (`@supabase/supabase-js`)
- Vercel serverless entrypoint (`api/index.ts` + `vercel.json`)

**Frontend (`frontend/`)**:
- React 18 + TypeScript + Vite
- Tailwind CSS
- React Router v7 + Zustand
- Leaflet / React-Leaflet interactive pickup coordinate picker

## Project Structure

```
errandhub/
├── api/
│   └── index.ts                  # Vercel serverless API entrypoint
├── backend/
│   ├── src/
│   │   ├── config/               # Database pool & Supabase client
│   │   ├── controllers/          # Auth, Errand, Worker, and Admin controllers
│   │   ├── database/             # schema.sql, migrations/, setup, migrate, seedAdmin
│   │   ├── middleware/           # Supabase token auth, RBAC, validation, error handling
│   │   ├── routes/               # Express API routes
│   │   ├── services/             # User provisioning & payment mode config
│   │   ├── types/                # TypeScript interfaces
│   │   ├── utils/                # Response helpers
│   │   ├── app.ts                # Express app configuration
│   │   └── server.ts             # Local HTTP server entrypoint
│   └── .env.example
├── frontend/
│   ├── public/                   # Static assets (favicon, hero image)
│   ├── src/
│   │   ├── components/           # Layout, AuthLayout, Logo, GoogleButton, PrivateRoute
│   │   ├── lib/                  # Axios API client, Supabase client, auth helpers
│   │   ├── pages/                # Auth, Customer, Worker, and Admin portals
│   │   └── store/                # Zustand auth store
│   └── .env.example
├── package.json                  # npm workspaces root scripts
└── vercel.json                   # Vercel build & rewrite config
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher) with PostGIS extension (or Supabase Postgres)
- A Supabase project for authentication

### 1. Install Dependencies

From the repository root:

```bash
npm install
```

### 2. Configure Environment Variables

Copy the example environment files and fill in your values:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**`backend/.env`**:
- `DATABASE_URL` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` for local PostgreSQL)
- `SUPABASE_URL` and `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (required only for `npm run db:seed:admin --workspace=backend`)
- `FRONTEND_URL` (default `http://localhost:3000`)

**`frontend/.env`**:
- `VITE_API_URL` (default `/api/v1`; dev falls back to `http://localhost:5000/api/v1`)
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`

### 3. Set Up the Database

Run the schema and migrations:

```bash
npm run db:setup --workspace=backend
```

Optional — seed an admin user (requires `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`):

```bash
npm run db:seed:admin --workspace=backend
```

### 4. Run Locally

Start both backend and frontend concurrently from the repository root:

Our team is very happy to tell you all that we were successful in the demonstration and we made it production ready to deploy and,also we have done the database management system whcih works exceptionalyy well and we were actually impressed by the work.

```bash
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000`
- Health check: `http://localhost:5000/health`

## Build & Lint

```bash
npm run build
npm run lint --workspace=frontend
```

## Deploy to Render

The root `render.yaml` Blueprint defines a Render PostgreSQL database, an Express API web service, and a React static site. In Render, choose **New > Blueprint** and connect this repository. Enter the Supabase project URL and anon key when prompted for the backend and frontend services.

The Blueprint uses the service URLs `https://errandhub-api.onrender.com` and `https://errandhub-frontend.onrender.com`. If Render assigns different URLs, update `VITE_API_URL` on the static site and `FRONTEND_URL` on the API service to match, then redeploy both services.

After Render creates the database, initialize its schema once from a machine that can connect to the database. Set `DATABASE_URL` to the database's external connection string from the Render dashboard, then run:

```bash
npm run db:setup --workspace=backend
```

This command creates the PostGIS extension, tables, and migrations. Do not run it again against a database that already contains the app schema.

## API Endpoints

### Auth (`/api/v1/auth`)
- `GET /api/v1/auth/me` - Fetch/provision current authenticated user profile
- `PUT /api/v1/auth/profile` - Update current user profile

### Errands (`/api/v1/errands`)
- `POST /api/v1/errands` - Create errand (Customer)
- `GET /api/v1/errands/my-errands` - List customer errands
- `GET /api/v1/errands/:errand_id` - Get errand details
- `POST /api/v1/errands/:errand_id/increase-fee` - Boost service fee while searching
- `POST /api/v1/errands/:errand_id/cancel` - Cancel errand
- `POST /api/v1/errands/:errand_id/confirm` - Confirm errand completion

### Worker (`/api/v1/worker`)
- `GET /api/v1/worker/profile` - Get runner profile & latest verification
- `POST /api/v1/worker/verification` - Submit verification details
- `POST /api/v1/worker/availability` - Toggle `online` / `offline`
- `GET /api/v1/worker/requests` - List nearby errands within configured radius
- `GET /api/v1/worker/active-errand` - Get active errand
- `GET /api/v1/worker/errands` - Get runner errand history
- `POST /api/v1/worker/errands/:errand_id/accept` - Accept errand atomically
- `POST /api/v1/worker/errands/:errand_id/reject` - Reject errand offer
- `POST /api/v1/worker/location` - Update runner GPS coordinates
- `POST /api/v1/worker/errands/:errand_id/status` - Advance errand status
- `GET /api/v1/worker/earnings` - View earnings & commission ledger

### Admin (`/api/v1/admin`)
- `GET /api/v1/admin/stats` - Platform overview metrics
- `GET /api/v1/admin/verifications/pending` - Pending runner verification queue
- `GET /api/v1/admin/workers` - List all runners
- `GET /api/v1/admin/workers/:worker_id` - Runner details & verification history
- `POST /api/v1/admin/workers/:worker_id/approve` - Approve runner
- `POST /api/v1/admin/workers/:worker_id/reject` - Reject runner with reason
- `POST /api/v1/admin/workers/:worker_id/status` - Suspend or reactivate runner
- `GET /api/v1/admin/users` - List users
- `POST /api/v1/admin/users/:user_id/status` - Suspend or activate user
- `GET /api/v1/admin/errands` - Monitor all errands
- `GET /api/v1/admin/payments` - Payment gateway status & earnings overview

## Deployment (Vercel)

The repository is configured for Vercel via `vercel.json` and `api/index.ts`. Set the backend and `VITE_*` environment variables in your Vercel project settings and deploy from the repository root.
