# ReachInbox - Bulk Email Scheduling System

An automated cold email campaign dispatcher featuring staggered dispatch delays, rate-limiting controls, restart persistence, and real-time status monitoring.

---

## 🏗️ Architecture Overview

### 1. How Scheduling Works
- Email dispatches are scheduled with staggered time offsets calculated as:  
  $$\text{Delay} = \max(0, \text{StartTime} - \text{Now}) + (i \times \text{StaggerDelay})$$
- Each message is enqueued into BullMQ using Redis delayed data structures (`zset`). Execution is driven directly by Redis event timers without database polling loops or cron jobs.

### 2. How Persistence on Restart is Handled
- Pending email tasks are saved in PostgreSQL (`Email` table with status `SCHEDULED`) and maintained in persistent Redis BullMQ queues.
- If the backend server is stopped or restarted while emails are queued, jobs remain stored in Redis and PostgreSQL. Upon backend startup, the BullMQ worker automatically resumes queue processing without missing or duplicating emails.

### 3. How Rate Limiting & Concurrency are Implemented
- **Rate Limiting**: Managed per sender profile using atomic hourly Redis keys (`email_limit:{senderId}:{YYYY-MM-DD-HH}`). If a sender hits their configured hourly quota, the worker dynamically reschedules the job to the start of the next hourly window via `job.moveToDelayed()` instead of dropping it.
- **Worker Concurrency**: The BullMQ worker operates with multi-thread concurrency (default = 5), enabling parallel dispatches across sender profiles while honoring rate caps.

---

## ⚙️ Environment Variables & Setup

### Environment Variables

#### Backend (`backend/.env`)
```env
PORT=5000
DATABASE_URL="postgresql://user:password@localhost:5432/reachinbox?sslmode=disable"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your_jwt_secret_key"
CLIENT_URL="http://localhost:5173"
WORKER_CONCURRENCY=5
```

#### Frontend (`frontend/.env`)
```env
VITE_API_URL="http://localhost:5000"
```

### Setting Up Ethereal Email
1. Ethereal Email acts as a sandbox SMTP server for testing email dispatches without delivering spam to real inboxes.
2. ReachInbox provides 1-click automatic Ethereal test account generation inside the **Manage Senders** dashboard view.
3. Dispatched emails generate a clickable **Ethereal Preview URL** in the frontend dashboard to view the rendered HTML email in your browser.

---

## 🚀 Running the Application

### 1. How to Run the Backend
Ensure PostgreSQL and Redis services are running locally or accessible via network URL.

```bash
cd backend

# Install dependencies
npm install

# Setup database schema
npx prisma generate
npx prisma db push

# Start Express API server & BullMQ worker
npm run dev
```
*Backend server will start at: `http://localhost:5000`*

### 2. How to Run the Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start Vite React development server
npm run dev
```
*Frontend application will start at: `http://localhost:5173`*

---

## 📑 Implemented Features Matrix

| Module | Implemented Features |
| :--- | :--- |
| **Backend** | • **Scheduler**: Staggered delay logic with BullMQ delayed queues.<br>• **Persistence**: Durable queueing in Redis + PostgreSQL state tracking.<br>• **Rate Limiting**: Hourly Redis counters with `moveToDelayed` deferred retry.<br>• **Concurrency**: Multi-threaded worker queue processing (`concurrency: 5`). |
| **Frontend** | • **Login**: User authentication (Login / Register / Google OAuth).<br>• **Dashboard**: Real-time status updates via Socket.IO (`SCHEDULED` $\rightarrow$ `PROCESSING` $\rightarrow$ `SENT`/`FAILED`).<br>• **Compose**: Campaign editor with stagger delay and hourly cap inputs.<br>• **Tables**: Recipient table views, CSV import, status badges, and Ethereal preview links. |
