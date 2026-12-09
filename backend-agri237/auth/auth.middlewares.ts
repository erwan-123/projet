import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

export interface AuthUser {
  id: string;
  role: 'ADMIN' | 'USER';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token d’authentification manquant' });
  }

  const token = authHeader.slice(7).trim();

  try {
    const payload = jwt.verify(token, env.jwtSecret) as {
      sub?: string;
      role?: 'ADMIN' | 'USER';
    };

    if (!payload.sub) {
      return res.status(401).json({ message: 'Token invalide' });
    }

    const user = await prisma.utilisateur.findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, estActif: true },
    });

    if (!user) {
      return res.status(401).json({ message: 'Utilisateur inexistant' });
    }

    if (!user.estActif) {
      return res.status(403).json({ message: 'Compte suspendu' });
    }

    req.user = { id: user.id, role: user.role };
    return next();
  } catch {
    return res.status(401).json({ message: 'Token invalide ou expiré' });
  }
}

export function requireRole(...allowedRoles: Array<'ADMIN' | 'USER'>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Non authentifié' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Accès interdit' });
    }
    return next();
  };
}