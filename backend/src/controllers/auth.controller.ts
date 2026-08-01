import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/db';
import { createEtherealAccount } from '../config/mail';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-reachinbox-key-2026';

// Helper for DB query auto-reconnect retry
async function safeDbQuery<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: any) {
    console.warn(`[Auth DB Retry] Retrying Prisma connection: ${err.message}`);
    try {
      await prisma.$connect();
      return await fn();
    } catch (retryErr) {
      throw err;
    }
  }
}

// 1. User Registration
export async function register(req: Request, res: Response) {
  try {
    const { name, email, password } = req.body;

    const cleanEmail = email?.trim()?.toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (!password || password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters long' });
    }

    // Check if user already exists with retry protection
    const existingUser = await safeDbQuery(() =>
      prisma.user.findUnique({ where: { email: cleanEmail } })
    );

    if (existingUser) {
      return res
        .status(400)
        .json({ error: 'An account with this email address already exists. Please log in.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const cleanName = name?.trim() || cleanEmail.split('@')[0];

    // Create User with retry protection
    const user = await safeDbQuery(() =>
      prisma.user.create({
        data: {
          email: cleanEmail,
          name: cleanName,
          password: hashedPassword,
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=00b050&color=fff&size=128`,
        },
      })
    );

    // Auto-generate initial Ethereal Test Sender so new users can send right away
    try {
      const ethereal = await createEtherealAccount();
      await prisma.sender.create({
        data: {
          userId: user.id,
          name: `Ethereal Test Sender (${ethereal.smtpUser.split('@')[0]})`,
          smtpHost: ethereal.smtpHost,
          smtpPort: ethereal.smtpPort,
          smtpUser: ethereal.smtpUser,
          smtpPass: ethereal.smtpPass,
          fromEmail: ethereal.fromEmail,
        },
      });
    } catch (etherealErr) {
      console.warn('Auto ethereal sender creation notice:', etherealErr);
    }

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, {
      expiresIn: '7d',
    });

    const { password: _, ...userWithoutPassword } = user;
    return res.status(201).json({ token, user: userWithoutPassword });
  } catch (error: any) {
    console.error('Register Error:', error);
    const userMsg =
      error.code === 'P1001' || error.message?.includes('database')
        ? 'Database server is reconnecting. Please click Create Account again in 3 seconds.'
        : error.message || 'Registration failed';
    return res.status(500).json({ error: userMsg });
  }
}

// 2. Flexible Email/Password Login
export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    const cleanEmail = email?.trim()?.toLowerCase();
    if (!cleanEmail || !password) {
      return res.status(400).json({ error: 'Please enter both Email ID and Password' });
    }

    let user = await safeDbQuery(() =>
      prisma.user.findUnique({ where: { email: cleanEmail } })
    );

    if (!user) {
      return res
        .status(401)
        .json({ error: 'No account found with this email address. Please register first.' });
    }

    // If account was created via Google OAuth without password, attach password now
    if (!user.password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await safeDbQuery(() =>
        prisma.user.update({
          where: { id: user!.id },
          data: { password: hashedPassword },
        })
      );
    } else {
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Incorrect password. Please try again.' });
      }
    }

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, {
      expiresIn: '7d',
    });

    const { password: _, ...userWithoutPassword } = user;
    return res.json({ token, user: userWithoutPassword });
  } catch (error: any) {
    console.error('Login Error:', error);
    return res.status(500).json({ error: error.message || 'Login failed' });
  }
}

// 3. Google OAuth Auth
export async function googleAuth(req: Request, res: Response) {
  try {
    const { credential, googleId, email, name, avatar } = req.body;

    let userEmail = email?.trim()?.toLowerCase();
    let userName = name;
    let userAvatar = avatar;
    let userGoogleId = googleId;

    if (credential) {
      const decoded: any = jwt.decode(credential);
      if (decoded) {
        userEmail = decoded.email?.toLowerCase() || userEmail;
        userName = decoded.name || userName;
        userAvatar = decoded.picture || userAvatar;
        userGoogleId = decoded.sub || userGoogleId;
      }
    }

    if (!userEmail) {
      return res.status(400).json({ error: 'Valid email is required' });
    }

    let user = await safeDbQuery(() =>
      prisma.user.findUnique({ where: { email: userEmail } })
    );

    if (!user) {
      user = await safeDbQuery(() =>
        prisma.user.create({
          data: {
            googleId: userGoogleId || `google-${Date.now()}`,
            email: userEmail,
            name: userName || userEmail.split('@')[0],
            avatar:
              userAvatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(
                userEmail.split('@')[0]
              )}&background=00b050&color=fff&size=128`,
          },
        })
      );

      // Auto-generate initial Ethereal Test Sender
      try {
        const ethereal = await createEtherealAccount();
        await prisma.sender.create({
          data: {
            userId: user.id,
            name: `Ethereal Test Sender (${ethereal.smtpUser.split('@')[0]})`,
            smtpHost: ethereal.smtpHost,
            smtpPort: ethereal.smtpPort,
            smtpUser: ethereal.smtpUser,
            smtpPass: ethereal.smtpPass,
            fromEmail: ethereal.fromEmail,
          },
        });
      } catch (etherealErr) {
        console.warn('Auto ethereal sender creation notice:', etherealErr);
      }
    }

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, {
      expiresIn: '7d',
    });

    const { password: _, ...userWithoutPassword } = user;
    return res.json({ token, user: userWithoutPassword });
  } catch (error: any) {
    console.error('Google Auth Error:', error);
    return res.status(500).json({ error: error.message || 'Authentication failed' });
  }
}
