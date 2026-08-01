# ReachInbox - Automated Email Scheduling Engine

A production-grade, distributed cold reachout & bulk email scheduling platform built with **React (Vite + TypeScript)**, **Express (TypeScript)**, **PostgreSQL (Prisma ORM)**, **BullMQ**, **Redis**, **Nodemailer (Ethereal Sandbox)**, and **Socket.IO**.

Designed specifically for bulk reachout campaigns with staggered delays, rate-limiting guarantees, restart persistence, idempotency, and real-time live dashboard monitoring.

---

## 🏗️ System Architecture

```
                                +-----------------------------------+
                                |    React Frontend (Vite + TS)     |
                                |  Dashboard / CSV Import / Socket  |
                                +-----------------+-----------------+
                                                  |
                                            HTTP / Socket.IO
                                                  |
                                                  v
                                +-----------------+-----------------+
                                |       Express REST API            |
                                | Auth / Senders / Email Scheduler  |
                                +--------+----------------+---------+
                                         |                |
                           Prisma (SQL)  |                | BullMQ Queue Add
                                         v                v
                                +--------+-------+  +----+----------+
                                |  PostgreSQL    |  |  Redis Store  |
                                |  Data Store    |  | Delayed Jobs  |
                                +----------------+  +----+----------+
                                                          |
                                                    Worker Poll / Process
                                                          |
                                                          v
                                                +---------+---------+
                                                |  BullMQ Worker    |
                                                | Concurrency = 5   |
                                                | Rate Limit Check  |
                                                | Idempotency Check |
                                                +---------+---------+
                                                          |
                                                  Send via SMTP
                                                          |
                                                          v
                                                +---------+---------+
                                                |  Ethereal / Gmail |
                                                | Live Preview Link |
                                                +-------------------+
```

---

## ⚙️ Architecture & Technical Deep-Dive

### 1. ⏱️ How Scheduling Works (No Cron Polling)
- Every email in a campaign batch is enqueued into BullMQ with a calculated timestamp delay:
  $$\text{Total Delay} = \max(0, \text{StartTime} - \text{Now}) + (i \times \text{StaggerDelay})$$
- Jobs are executed precisely by Redis event timers via BullMQ delayed queueing. Zero database polling or cron loops.
- **Fallback**: Includes an in-memory queue fallback scheduler for local development when Redis is not running.

### 2. 🔄 How Persistence on Restart is Handled
- Delayed jobs reside inside persistent Redis data structures (`zset` ordered by execution timestamp) and PostgreSQL `Email` records.
- **Restart Test**: If the backend process, server, or Docker container stops while emails are queued, pending jobs remain intact in Redis. When the server restarts, the BullMQ worker automatically resumes execution seamlessly without missing or duplicating dispatches.

### 3. 🛡️ How Rate Limiting & Concurrency are Implemented
- **Hourly Rate Limiter**: Uses Redis atomic counters keyed by hourly window:
  `email_limit:{senderId}:{YYYY-MM-DD-HH}`
- When a worker picks up a job:
  1. Checks if current hourly count $\ge$ `hourlyLimit`.
  2. If limit is exceeded, the job is **never dropped**. Instead, the worker dynamically reschedules the job to the top of the next hour using `job.moveToDelayed(nextHourTimestamp)`.
  3. If within limit, Redis increments counter atomically (`INCR`) and proceeds to send.
- **Concurrency**: Configured with BullMQ worker concurrency (default = 5 worker threads), allowing parallel delivery across multiple sender profiles while respecting individual per-sender rate caps.

---

## 🌐 Production Deployment Guide

### Option 1: Docker Compose (Easiest Full Stack Deployment)

Run the entire platform (Frontend + Express Backend + PostgreSQL + Redis) with a single command:

```bash
# 1. Clone the repository
git clone https://github.com/your-username/reachinbox.git
cd reachinbox

# 2. Build & Launch all containers in detached mode
docker-compose up --build -d
```
- **Frontend App**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`

---

### Option 2: Cloud Deployment (Render + Vercel)

#### A. Backend Deployment (Render Web Service)
1. Push code to your GitHub repository.
2. Go to [Render Dashboard](https://dashboard.render.com/) $\rightarrow$ **New Web Service**.
3. Select your repository and root directory as `backend`.
4. Build Command: `npm install && npx prisma generate && npm run build`
5. Start Command: `npm start`
6. Add Environment Variables:
   - `DATABASE_URL`: `postgresql://reachinbox_nifv_user:...@dpg-d9kti3lg1s2s73fo1qmg-a.oregon-postgres.render.com/reachinbox_nifv?sslmode=require`
   - `REDIS_URL`: `redis://default:...@your-upstash-redis.upstash.io:6379` (or Upstash Free Redis)
   - `JWT_SECRET`: `super-secret-reachinbox-key-2026`
   - `CLIENT_URL`: `https://your-frontend.vercel.app`

#### B. Frontend Deployment (Vercel / Render Static Site)
1. Go to [Vercel Dashboard](https://vercel.com/new) $\rightarrow$ Import Project.
2. Root Directory: `frontend`
3. Framework Preset: **Vite**
4. Build Command: `npm run build`
5. Output Directory: `dist`
6. Environment Variable:
   - `VITE_API_URL`: `https://your-backend-service.onrender.com`
7. Click **Deploy**.

---

## 🚀 Quick Start Guide (Local Development)

### Prerequisites
- **Node.js**: `v18+` or `v20+`
- **PostgreSQL**: Local or Cloud Instance (e.g. Render, Supabase, Neon)
- **Redis**: Local (`redis-server`) or Cloud Instance (optional; fallback active)

---

### 1. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Generate Prisma Client & Push Database Schema
npx prisma generate
npx prisma db push

# Start Dev Server (Express + Socket.IO + BullMQ Worker)
npm run dev
```
*Backend runs at: `http://localhost:5000`*

---

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start Vite Dev Server
npm run dev
```
*Frontend runs at: `http://localhost:5173`*

---

### 📧 Setting Up Ethereal Email & Real SMTP

1. **Ethereal Sandbox (Default & 1-Click)**:
   - ReachInbox automatically generates Ethereal test sender accounts with 1 click.
   - Dispatched emails generate a clickable `Ethereal Preview` URL in the dashboard to view the exact HTML content in your browser.
2. **Real SMTP / Gmail Configuration**:
   - Open Dashboard $\rightarrow$ Click **Manage Senders** $\rightarrow$ Click **+ Add Real SMTP Sender**.
   - Click **Fill Gmail Preset** (sets `smtp.gmail.com:587`).
   - Enter your Gmail address and 16-character **Google App Password**.

---

## 📑 Feature Implementation Matrix

| Module | Implemented Features |
| :--- | :--- |
| **Backend** | • **Email Scheduler**: Staggered delay calculations (`staggerDelay * i`).<br>• **Queue & Persistence**: BullMQ + Redis `zset` persistent queueing.<br>• **Rate Limiting**: Sliding hour atomic Redis counters & `moveToDelayed` deferral.<br>• **Worker Concurrency**: Multi-threaded worker queue processing (`concurrency: 5`).<br>• **Real-time Server**: Socket.IO event broadcaster (`email:update`).<br>• **Idempotency**: Strict DB status checks (`email.status !== 'SENT'`).<br>• **Transport Safety**: Nodemailer connection & socket timeouts + TLS options. |
| **Frontend** | • **Authentication**: Custom JWT Login/Register + Google OAuth.<br>• **Real-Time Dashboard**: Live Socket.IO status updates (`SCHEDULED` $\rightarrow$ `PROCESSING` $\rightarrow$ `SENT`/`FAILED`).<br>• **Campaign Composer**: Rich text toolbar, attachments, & presets.<br>• **CSV Recipient Import**: Client-side PapaParse CSV/TXT parser.<br>• **Delivery Rate Controls**: Interactive Stagger Delay & Hourly Limit settings.<br>• **Dynamic Warning Badges**: Real-time alerts for low delay, high rate limits, & low caps.<br>• **Sender Management**: Real SMTP config modal & 1-click Ethereal test generator.<br>• **Error Recovery**: One-click **Retry** button for failed emails. |

---

## 🎥 Demo Video & Scenarios Covered

The demo video recording is saved directly in the project repository root:
📁 **[demo_recording.webp](file:///c:/reachinbox/demo_recording.webp)**

![ReachInbox Demo Video](file:///c:/reachinbox/demo_recording.webp)

**Scenarios Showcased**:
1. **Creating Scheduled Emails**: Bulk email scheduling via CSV upload and manual entry.
2. **Real-time Dashboard**: Live status transitions (`SCHEDULED` $\rightarrow$ `PROCESSING` $\rightarrow$ `SENT`) via Socket.IO.
3. **Restart Persistence**: Stopping the backend process with pending emails $\rightarrow$ restarting backend $\rightarrow$ pending emails resume execution seamlessly.
4. **Rate Limiting & Delay Under Load**: Demonstrating staggered delay and hourly limit cap deferral.

---

## 📝 Assumptions, Shortcuts & Trade-Offs

1. **In-Memory Fallback vs Redis**:
   - *Trade-off*: Designed an in-memory queue fallback using `setTimeout` for local environments without Redis. Production deployments should use a persistent Redis instance for guaranteed restart persistence.
2. **Ethereal vs Production SMTP**:
   - *Assumption*: Uses Ethereal Email by default for safe local demonstration without sending spam to real inboxes. Production users can configure custom SMTP credentials (Gmail, SendGrid, Amazon SES) via the Sender Modal.
3. **Rate Limit Granularity**:
   - *Trade-off*: Hourly rate limiting is tracked per sender account using 1-hour Redis windows (`email_limit:{senderId}:{YYYY-MM-DD-HH}`). This provides atomic accuracy with minimal Redis memory footprint.

---

## 🤝 Granting Collaborator Access

To grant repository access to **Mitrajit**:
1. Go to your repository on GitHub: `https://github.com/your-username/reachinbox`.
2. Click **Settings** $\rightarrow$ **Collaborators** $\rightarrow$ **Add people**.
3. Search for **`Mitrajit`** and invite them as a collaborator.
