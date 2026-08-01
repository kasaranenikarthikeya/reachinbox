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
  const email = await prisma.email.findUnique({
    where: { id: emailId },
    include: { sender: true },
  });

  if (!email) {
    console.warn(`[Worker] Email ${emailId} not found in DB. Skipping.`);
    return;
  }

  // 2. IDEMPOTENCY CHECK: Skip if already SENT
  if (email.status === 'SENT') {
    console.log(`[Worker] Idempotency check: Email ${emailId} is already SENT. Skipping.`);
    return;
  }

  // 3. HOURLY RATE LIMIT CHECK (Skip if limit is 0 or high)
  if (hourlyLimit > 0) {
    const rateLimitResult = await checkAndIncrementRateLimit(senderId, hourlyLimit);

    if (!rateLimitResult.allowed) {
      console.warn(
        `[Worker] Rate limit reached for Sender ${senderId} (${rateLimitResult.currentCount}/${hourlyLimit}). Rescheduling in ${Math.round(rateLimitResult.resetInMs / 1000)}s.`
      );

      if (jobContext.moveToDelayed) {
        await jobContext.moveToDelayed(Date.now() + rateLimitResult.resetInMs, token);
      }

      emitEmailStatusUpdate(userId, {
        id: email.id,
        status: 'SCHEDULED',
        info: 'Rate limit reached. Rescheduled for top of next hour.',
      });
      return;
    }
  }

  // 4. Update status to PROCESSING
  await prisma.email.update({
    where: { id: emailId },
    data: { status: 'PROCESSING' },
  });

  emitEmailStatusUpdate(userId, {
    id: email.id,
    status: 'PROCESSING',
  });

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

    let info: any;
    let attempts = 0;
    const maxAttempts = 3;
    let lastError: any = null;

    while (attempts < maxAttempts) {
      try {
        attempts++;
        info = await transporter.sendMail(mailOptions);
        lastError = null;
        break;
      } catch (sendErr: any) {
        lastError = sendErr;
        console.warn(`[Worker] Attempt ${attempts}/${maxAttempts} failed for ${email.recipient}: ${sendErr.message}`);
        if (attempts < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
    }

    if (lastError) {
      throw lastError;
    }

    const previewUrl = nodemailer.getTestMessageUrl(info) || null;

    console.log(`[Worker] Email sent to ${email.recipient}. MessageId: ${info.messageId}`);
    if (previewUrl) {
      console.log(`[Worker] Ethereal Preview URL: ${previewUrl}`);
    }

    // 6. Update DB to SENT
    const updatedEmail = await prisma.email.update({
      where: { id: emailId },
      data: {
        status: 'SENT',
        sentAt: new Date(),
        etherealPreviewUrl: previewUrl ? String(previewUrl) : null,
        errorMessage: null,
      },
    });

    emitEmailStatusUpdate(userId, {
      id: updatedEmail.id,
      status: 'SENT',
      sentAt: updatedEmail.sentAt,
      etherealPreviewUrl: updatedEmail.etherealPreviewUrl,
    });

  } catch (err: any) {
    console.error(`[Worker] Failed to send email ${emailId}:`, err.message);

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

    throw err;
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
