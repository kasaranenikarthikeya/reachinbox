import { Queue } from 'bullmq';
import { redisConnection, isRedisAvailable } from '../config/redis';
import { processEmailJob } from './worker';

export interface EmailJobData {
  emailId: string;
  senderId: string;
  hourlyLimit: number;
  userId: string;
}

export const EMAIL_QUEUE_NAME = 'email-queue';

export let emailQueue: Queue<EmailJobData> | null = null;

try {
  emailQueue = new Queue<EmailJobData>(EMAIL_QUEUE_NAME, {
    connection: redisConnection,
    defaultJobOptions: {
      removeOnComplete: { age: 86400 },
      removeOnFail: { age: 604800 },
      attempts: 3,
    },
  });
} catch (err) {
  console.warn('BullMQ initialization skipped due to Redis unavailability.');
}

/**
 * Adds job to BullMQ if Redis is running and compatible, or schedules in-memory delayed execution as fallback.
 */
export async function addEmailJobToQueue(
  data: EmailJobData,
  options: { delay: number; jobId: string }
) {
  if (isRedisAvailable && emailQueue) {
    try {
      const job = await emailQueue.add('send-email', data, options);
      return job;
    } catch (err: any) {
      console.warn('⚠️ BullMQ Queue add error (e.g. Redis version mismatch):', err.message, '| Falling back to In-Memory Queue.');
    }
  }

  // Fallback: In-Memory Delayed Queue Scheduler
  console.log(`[InMemoryQueue] Scheduling job ${options.jobId} with ${Math.round(options.delay / 1000)}s delay`);

  setTimeout(async () => {
    try {
      await processEmailJob({
        id: options.jobId,
        data,
        moveToDelayed: async (ts: number) => {
          const remainingDelay = Math.max(0, ts - Date.now());
          console.log(`[InMemoryQueue] Rescheduling job ${options.jobId} for top of next hour in ${Math.round(remainingDelay / 1000)}s`);
          setTimeout(() => processEmailJob({ id: options.jobId, data }), remainingDelay);
        },
      });
    } catch (err: any) {
      console.error(`[InMemoryQueue] Job ${options.jobId} processing error:`, err.message);
    }
  }, options.delay);

  return { id: options.jobId };
}
