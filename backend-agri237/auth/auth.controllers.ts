import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import {
  AuthError,
  getCurrentUser,
  getGoogleAuthUrl,
  loginUser,
  loginWithGoogle,
  registerUser,
} from './auth.services.js';
import {
  googleCallbackQuerySchema,
  loginSchema,
  registerSchema,
} from './auth.schema.js';

function handleError(err: unknown, res: Response) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Données invalides',
      erreurs: err.flatten().fieldErrors,
    });
  }
  if (err instanceof AuthError) {
    return res.status(err.statusCode).json({ message: err.message });
  }
  console.error(err);
  return res.status(500).json({ message: 'Erreur interne du serveur' });
}

export async function register(req: Request, res: Response) {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await registerUser(parsed);
    return res.status(201).json(result);
  } catch (err) {
    return handleError(err, res);
  }
}

export async function login(req: Request, res: Response) {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await loginUser(parsed);
    return res.status(200).json(result);
  } catch (err) {
    return handleError(err, res);
  }
}

export async function me(req: Request, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Non authentifié' });
    }
    const utilisateur = await getCurrentUser(req.user.id);
    return res.status(200).json({ utilisateur });
  } catch (err) {
    return handleError(err, res);
  }
}

export function googleAuthStart(_req: Request, res: Response) {
  const url = getGoogleAuthUrl();
  return res.redirect(url);
}

export async function googleAuthCallback(req: Request, res: Response) {
  try {
    if (req.query.error) {
      return res.redirect(
        `${env.frontendUrl}/login?error=${encodeURIComponent(String(req.query.error))}`
      );
    }

    const parsed = googleCallbackQuerySchema.parse(req.query);
    const { token } = await loginWithGoogle(parsed.code);

    return res.redirect(
      `${env.frontendUrl}/auth/callback?token=${encodeURIComponent(token)}`
    );
  } catch (err) {
    console.error('Erreur callback Google OAuth:', err);
    return res.redirect(`${env.frontendUrl}/login?error=google_auth_failed`);
  }
}