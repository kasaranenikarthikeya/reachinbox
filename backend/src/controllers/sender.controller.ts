import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/db';
import { createEtherealAccount } from '../config/mail';

export async function getSenders(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const senders = await prisma.sender.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return res.json(senders);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to fetch senders' });
  }
}

export async function createSender(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id!;
    const { name, smtpHost, smtpPort, smtpUser, smtpPass, fromEmail } = req.body;

    if (!name || !smtpHost || !smtpPort || !smtpUser || !smtpPass || !fromEmail) {
      return res.status(400).json({ error: 'All SMTP fields are required' });
    }

    const sender = await prisma.sender.create({
      data: {
        userId,
        name,
        smtpHost,
        smtpPort: parseInt(smtpPort, 10),
        smtpUser,
        smtpPass,
        fromEmail,
      },
    });

    return res.status(201).json(sender);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to create sender' });
  }
}

export async function createDemoEtherealSender(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id!;
    const ethereal = await createEtherealAccount();

    const sender = await prisma.sender.create({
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

    return res.status(201).json(sender);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to auto-create Ethereal sender' });
  }
}

export async function deleteSender(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id!;
    const { id } = req.params;

    await prisma.sender.deleteMany({
      where: { id, userId },
    });

    return res.json({ message: 'Sender deleted successfully' });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to delete sender' });
  }
}
