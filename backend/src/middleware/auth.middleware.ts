import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
  };
}

export async function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'super-secret-reachinbox-key-2026'
      ) as any;

      if (decoded && decoded.id) {
        // Verify user exists in Cloud Database
        const dbUser = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (dbUser) {
          req.user = { id: dbUser.id, email: dbUser.email, name: dbUser.name };
          return next();
        }
      }
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired session token. Please log in again.' });
    }
  }

  // If no token or invalid token, find or create default Cloud User record safely
  try {
    let demoUser = await prisma.user.findFirst();
    if (!demoUser) {
      demoUser = await prisma.user.create({
        data: {
          email: 'karthikeya@reachinbox.com',
          name: 'Karthikeya',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        },
      });
    }

    req.user = { id: demoUser.id, email: demoUser.email, name: demoUser.name };
    next();
  } catch (err: any) {
    console.error('Auth Middleware Fallback Error:', err);
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
}
