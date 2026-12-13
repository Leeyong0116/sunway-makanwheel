# Deploying SpinEat Sunway ($0 Production Stack)

SpinEat Sunway runs 100% on a **$0/month** production stack:
- **PostgreSQL**: Supabase Free Tier (Singapore `ap-southeast-1`) via Prisma 6
- **Redis**: Upstash Free Tier (rate limiting + atomic seat locks)
- **Hosting & Edge RBAC**: Vercel Hobby Tier (Next.js 16 + `src/proxy.ts`)

> **Zero-friction local preview**: If `DATABASE_URL` is not set yet, the backend automatically boots in `memory-preview` mode with all 15 Sunway eateries and 3 demo accounts so you can test every API and RBAC route immediately. The moment `DATABASE_URL` is set, every endpoint runs on Supabase PostgreSQL.

---

## Step 1: Create a Free Supabase PostgreSQL Database
1. Go to [supabase.com](https://supabase.com) and create a new project in **Singapore (`ap-southeast-1`)**.
2. Open **Project Settings → Database → Connection string → URI**.
3. Copy two connection strings:
   - **`DATABASE_URL`**: Transaction Pooler (port `6543`, append `?pgbouncer=true`).
   - **`DIRECT_URL`**: Session / Direct connection (port `5432`, used by Prisma migrations).
4. Push the schema and seed the 15 Sunway eateries + 3 demo accounts:
   ```bash
   npx prisma db push
   npm run db:seed
   ```

## Step 2: Create a Free Upstash Redis Database
1. Go to [upstash.com](https://upstash.com) and create a Redis database in **Singapore (`ap-southeast-1`)**.
2. Copy **REST URL** (`UPSTASH_REDIS_REST_URL`) and **REST Token** (`UPSTASH_REDIS_REST_TOKEN`).
   - Powers `checkSpinRateLimit` (15 spins/min per student) and `acquireSeatLock` (prevents overselling the last table).

## Step 3: Deploy to Vercel
1. Push this repository to GitHub and import it at [vercel.com/new](https://vercel.com/new).
2. Add these Environment Variables in **Project Settings → Environment Variables**:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   - `JWT_SECRET` (generate with `openssl rand -base64 32`)
   - `CRON_SECRET` (generate with `openssl rand -hex 24`)
3. Deploy! `package.json` includes `"postinstall": "prisma generate"`, so Vercel automatically generates Prisma Client during build.

## Step 4: Verify Cron Auto-Expiry
- `vercel.json` registers `/api/cron/expire-bookings` (daily on Hobby tier; change schedule to `*/5 * * * *` on Vercel Pro or trigger every 5 minutes from a free GitHub Action / cron-job.org with header `Authorization: Bearer <CRON_SECRET>`).
- Overdue `ACTIVE` bookings (>15 minutes past `arriveBy`) are automatically marked `NO_SHOW` with `-10` Trust Score.

## Ready-to-Test Demo Accounts
| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Student** | `student@imail.sunway.edu.my` | `Sunway123!` | `/` |
| **Vendor** | `vendor@sunwaygeo.my` | `Vendor123!` | `/vendor` |
| **Admin** | `admin@makanwheel.my` | `Admin123!` | `/admin` |
