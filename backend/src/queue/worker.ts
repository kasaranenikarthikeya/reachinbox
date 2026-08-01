import { Worker, Job } from 'bullmq';
import nodemailer from 'nodemailer';
import { EMAIL_QUEUE_NAME, EmailJobData } from './emailQueue';
import { redisConnection, isRedisAvailable } from '../config/redis';
import { prisma } from '../config/db';
import { createTransporter } from '../config/mail';
import { checkAndIncrementRateLimit } from './rateLimiter';
import { emitEmailStatusUpdate } from '../socket';

export async function processEmailJob(jobContext: {
  id?: string;
  data: EmailJobData;
  moveToDelayed?: (ts: number, token?: string) => Promise<any>;
}, token?: string) {
  const { emailId, senderId, hourlyLimit, userId } = jobContext.data;
  console.log(`[Worker] Processing Email ID: ${emailId} (Job: ${jobContext.id})`);

  // 1. Fetch Email and Sender from DB
  let email: any = null;
  try {
    email = await prisma.email.findUnique({
      where: { id: emailId },
      include: { sender: true },
    });
  } catch (dbErr: any) {
    console.warn(`[Worker] DB connection error fetching email ${emailId}: ${dbErr.message}`);
    return;
  }

  if (!email) {
    console.warn(`[Worker] Email ${emailId} not found in DB. Skipping.`);
    return;
  }

  // 2. IDEMPOTENCY CHECK: Skip if already SENT
  if (email.status === 'SENT') {
    console.log(`[Worker] Idempotency check: Email ${emailId} is already SENT. Skipping duplicate execution.`);
    return;
  }

  // 3. ATOMIC CLAIM LOCK: Atomically transition status from SCHEDULED or FAILED to PROCESSING
  // This guarantees ONLY ONE worker thread can ever claim and send this email.
  let claimResult = { count: 0 };
  try {
    claimResult = await prisma.email.updateMany({
      where: {
        id: emailId,
        status: { in: ['SCHEDULED', 'FAILED'] },
      },
      data: { status: 'PROCESSING' },
    });
  } catch (claimErr: any) {
    console.warn(`[Worker] DB lock claim error for email ${emailId}: ${claimErr.message}`);
    return;
  }

  if (claimResult.count === 0) {
    console.log(`[Worker] Idempotency Lock: Email ${emailId} is already PROCESSING or SENT by another worker thread. Skipping duplicate dispatch.`);
    return;
  }

  emitEmailStatusUpdate(userId, {
    id: email.id,
    status: 'PROCESSING',
  });

  // 4. HOURLY RATE LIMIT CHECK
  if (hourlyLimit > 0) {
    try {
      const rateLimitResult = await checkAndIncrementRateLimit(senderId, hourlyLimit);

      if (!rateLimitResult.allowed) {
        console.warn(
          `[Worker] Rate limit reached for Sender ${senderId} (${rateLimitResult.currentCount}/${hourlyLimit}). Rescheduling in ${Math.round(rateLimitResult.resetInMs / 1000)}s.`
        );

        // Revert status back to SCHEDULED since dispatch is deferred
        await prisma.email.update({
          where: { id: emailId },
          data: { status: 'SCHEDULED' },
        });

        if (jobContext.moveToDelayed) {
          try {
            await jobContext.moveToDelayed(Date.now() + rateLimitResult.resetInMs, token);
          } catch (lockErr: any) {
            console.warn(`[Worker] Delayed reschedule notice: ${lockErr.message}`);
          }
        }

        emitEmailStatusUpdate(userId, {
          id: email.id,
          status: 'SCHEDULED',
          info: 'Rate limit reached. Rescheduled for top of next hour.',
        });
        return;
      }
    } catch (limiterErr: any) {
      console.warn(`[Worker] Rate limiter notice: ${limiterErr.message}`);
    }
  }

  // 5. Send via Nodemailer
  try {
    const transporter = createTransporter({
      smtpHost: email.sender.smtpHost,
      smtpPort: email.sender.smtpPort,
      smtpUser: email.sender.smtpUser,
      smtpPass: email.sender.smtpPass,
      fromEmail: email.sender.fromEmail,
    });

    const mailOptions = {
      from: `"${email.sender.name}" <${email.sender.fromEmail}>`,
      to: email.recipient,
      subject: email.subject,
      html: email.body,
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;

    console.log(`[Worker] Email sent to ${email.recipient}. MessageId: ${info.messageId}`);
    if (previewUrl) {
      console.log(`[Worker] Ethereal Preview URL: ${previewUrl}`);
    }

    // 6. Update DB to SENT
    let updatedEmail: any = null;
    try {
      updatedEmail = await prisma.email.update({
        where: { id: emailId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          etherealPreviewUrl: previewUrl ? String(previewUrl) : null,
          errorMessage: null,
        },
      });
    } catch (dbUpdateErr: any) {
      console.warn(`[Worker] Failed updating DB status to SENT for ${emailId}: ${dbUpdateErr.message}`);
    }

    emitEmailStatusUpdate(userId, {
      id: updatedEmail?.id || emailId,
      status: 'SENT',
      sentAt: updatedEmail?.sentAt || new Date(),
      etherealPreviewUrl: updatedEmail?.etherealPreviewUrl || (previewUrl ? String(previewUrl) : null),
    });

  } catch (err: any) {
    console.error(`[Worker] Failed to send email ${emailId}:`, err.message);

    try {
      const failedEmail = await prisma.email.update({
        where: { id: emailId },
        data: {
          status: 'FAILED',
          errorMessage: err.message || 'SMTP delivery failed',
        },
      });

      emitEmailStatusUpdate(userId, {
        id: failedEmail.id,
        status: 'FAILED',
        errorMessage: failedEmail.errorMessage,
      });
    } catch (dbFailErr: any) {
      console.warn(`[Worker] Error recording failed status for ${emailId}: ${dbFailErr.message}`);
    }
  }
}

let activeBullWorker: Worker<EmailJobData> | null = null;

function initializeBullWorker() {
  if (activeBullWorker) return activeBullWorker;

  try {
    activeBullWorker = new Worker<EmailJobData>(
      EMAIL_QUEUE_NAME,
      async (job: Job<EmailJobData>, token?: string) => {
        await processEmailJob({
          id: job.id,
          data: job.data,
          moveToDelayed: job.moveToDelayed ? (ts, tok) => job.moveToDelayed(ts, tok || token) : undefined,
        }, token);
      },
      {
        connection: redisConnection,
        concurrency: parseInt(process.env.WORKER_CONCURRENCY || '5', 10),
        lockDuration: 60000,
        stalledInterval: 30000,
      }
    );

    activeBullWorker.on('completed', (job) => {
      console.log(`✅ [BullMQ Worker] Job ${job.id} completed successfully`);
    });

    activeBullWorker.on('failed', (job, err) => {
      console.error(`❌ [BullMQ Worker] Job ${job?.id} failed: ${err.message}`);
    });

    console.log('✅ BullMQ Worker started with concurrency:', process.env.WORKER_CONCURRENCY || 5);
    return activeBullWorker;
  } catch (err: any) {
    console.warn('BullMQ Worker launch skipped, relying on in-memory queue fallback.');
    return null;
  }
}

export function startEmailWorker() {
  if (isRedisAvailable) {
    return initializeBullWorker();
  }

  // Register listener for when Redis connects asynchronously
  redisConnection.on('connect', () => {
    initializeBullWorker();
  });

  console.log('⚡ Standalone In-Memory Queue Worker active (Waiting for Redis or running fallback).');
}
