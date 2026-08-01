import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/db';
import { addEmailJobToQueue, emailQueue } from '../queue/emailQueue';
import { createEtherealAccount } from '../config/mail';
import { processEmailJob } from '../queue/worker';
import { emitEmailStatusUpdate } from '../socket';

export async function scheduleEmails(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    let {
      subject,
      body,
      recipients,
      startTime,
      delayBetweenEmails = 2,
      hourlyLimit = 100,
      senderId,
    } = req.body;

    if (!subject || !body || !recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ error: 'Subject, body, and recipients array are required' });
    }

    // Deduplicate recipient email addresses to prevent duplicate dispatches
    const uniqueRecipients = Array.from(
      new Set(
        recipients
          .map((r: string) => (typeof r === 'string' ? r.trim().toLowerCase() : ''))
          .filter((r: string) => r.length > 0 && r.includes('@'))
      )
    );

    if (uniqueRecipients.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one valid recipient email address' });
    }

    // Auto-create / resolve Sender if not provided or missing
    let sender = senderId ? await prisma.sender.findUnique({ where: { id: senderId } }) : null;

    if (!sender) {
      sender = await prisma.sender.findFirst({ where: { userId } });
      if (!sender) {
        console.log('No sender found. Auto-generating Ethereal test sender for user:', userId);
        const ethereal = await createEtherealAccount();
        sender = await prisma.sender.create({
          data: {
            userId,
            name: `Ethereal Test Sender (${ethereal.smtpUser.split('@')[0]})`,
            smtpHost: ethereal.smtpHost,
            smtpPort: ethereal.smtpPort,
            smtpUser: ethereal.smtpUser,
            smtpPass: ethereal.smtpPass,
            fromEmail: ethereal.fromEmail,
          },
        });
      }
      senderId = sender.id;
    }

    const startTs = startTime ? new Date(startTime).getTime() : Date.now();
    const nowTs = Date.now();
    const baseDelayMs = Math.max(0, startTs - nowTs);

    const delayInMs = Number(delayBetweenEmails) * 1000;
    const limitNum = Number(hourlyLimit);

    const createdEmails = [];

    for (let i = 0; i < uniqueRecipients.length; i++) {
      const recipient = uniqueRecipients[i];
      if (!recipient) continue;

      const staggerDelayMs = i * delayInMs;
      const totalDelayMs = baseDelayMs + staggerDelayMs;
      const scheduledAtDate = new Date(nowTs + totalDelayMs);

      // 1. Create DB Record
      const emailRecord = await prisma.email.create({
        data: {
          userId,
          senderId,
          recipient,
          subject,
          body,
          scheduledAt: scheduledAtDate,
          status: 'SCHEDULED',
        },
      });

      // 2. Queue Email Job (BullMQ if Redis is available, or in-memory queue fallback)
      const job = await addEmailJobToQueue(
        {
          emailId: emailRecord.id,
          senderId,
          hourlyLimit: limitNum,
          userId,
        },
        {
          delay: totalDelayMs,
          jobId: emailRecord.id,
        }
      );

      // 3. Store Job ID
      const updatedEmail = await prisma.email.update({
        where: { id: emailRecord.id },
        data: { bullJobId: String(job.id) },
      });

      createdEmails.push(updatedEmail);
    }

    // Realtime Socket Notification
    emitEmailStatusUpdate(userId, {
      type: 'CAMPAIGN_SCHEDULED',
      count: createdEmails.length,
      emails: createdEmails,
    });

    return res.status(201).json({
      message: `Successfully scheduled ${createdEmails.length} email(s)`,
      emails: createdEmails,
    });
  } catch (error: any) {
    console.error('Schedule Emails Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to schedule emails' });
  }
}

export async function getScheduledEmails(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.json([]);
    }

    const emails = await prisma.email.findMany({
      where: {
        userId,
        status: { in: ['SCHEDULED', 'PROCESSING'] },
      },
      include: { sender: true },
      orderBy: { scheduledAt: 'asc' },
    });
    return res.json(emails);
  } catch (error: any) {
    console.error('Get Scheduled Emails Error:', error);
    return res.json([]);
  }
}

export async function getSentEmails(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.json([]);
    }

    const emails = await prisma.email.findMany({
      where: {
        userId,
        status: { in: ['SENT', 'FAILED'] },
      },
      include: { sender: true },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(emails);
  } catch (error: any) {
    console.error('Get Sent Emails Error:', error);
    return res.json([]);
  }
}

export async function cancelEmail(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { id } = req.params;

    const email = await prisma.email.findFirst({
      where: { id, userId },
    });

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    if (email.bullJobId && emailQueue) {
      try {
        const job = await emailQueue.getJob(email.bullJobId);
        if (job) {
          await job.remove();
        }
      } catch (err) {
        // Ignore queue removal error
      }
    }

    await prisma.email.deleteMany({ where: { id, userId } });

    if (typeof emitEmailStatusUpdate === 'function') {
      emitEmailStatusUpdate(userId, { type: 'EMAIL_CANCELLED', id });
    }

    return res.json({ message: 'Scheduled email cancelled successfully' });
  } catch (error: any) {
    console.error('Cancel Email Error:', error.message || error);
    return res.status(500).json({ error: error.message || 'Failed to cancel email' });
  }
}

// 1-Click Send Now Endpoint (Bypasses schedule delay)
export async function sendNowEmail(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { id } = req.params;
    const email = await prisma.email.findFirst({ where: { id, userId } });

    if (!email) {
      return res.status(404).json({ error: 'Email not found' });
    }

    if (email.status === 'SENT' || email.status === 'PROCESSING') {
      return res.json({ message: 'Email is already processed or currently being sent' });
    }

    emitEmailStatusUpdate(userId, { type: 'EMAIL_PROCESSING', id });

    // Process job immediately
    processEmailJob({
      id: email.id,
      data: {
        emailId: email.id,
        senderId: email.senderId,
        hourlyLimit: 1000,
        userId,
      },
    }).catch((err) => console.error('SendNow Execution Error:', err));

    return res.json({ message: 'Email dispatch initiated immediately' });
  } catch (error: any) {
    console.error('Send Now Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to send email immediately' });
  }
}

export async function retryFailedEmail(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { id } = req.params;

    const email = await prisma.email.findFirst({
      where: { id, userId, status: 'FAILED' },
    });

    if (!email) {
      return res.status(404).json({ error: 'Failed email not found' });
    }

    await prisma.email.update({
      where: { id },
      data: { status: 'SCHEDULED', errorMessage: null },
    });

    const job = await addEmailJobToQueue(
      {
        emailId: email.id,
        senderId: email.senderId,
        hourlyLimit: 500,
        userId,
      },
      {
        delay: 0,
        jobId: `retry-${email.id}-${Date.now()}`,
      }
    );

    await prisma.email.update({
      where: { id },
      data: { bullJobId: String(job.id) },
    });

    emitEmailStatusUpdate(userId, { type: 'EMAIL_RETRIED', id });

    return res.json({ message: 'Email re-queued for delivery' });
  } catch (error: any) {
    console.error('Retry Email Error:', error);
    return res.status(500).json({ error: error.message || 'Failed to retry email' });
  }
}
