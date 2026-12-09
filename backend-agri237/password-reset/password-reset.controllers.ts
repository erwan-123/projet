import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { AuthError } from '../auth/auth.services.js';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from './password-reset.schema.js';
import {
  confirmPasswordReset,
  requestPasswordReset,
} from './password-reset.services.js';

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

export async function forgotPassword(req: Request, res: Response) {
  try {
    const parsed = forgotPasswordSchema.parse(req.body);
    await requestPasswordReset(parsed);
    return res.status(200).json({
      message:
        'Si un compte correspond à cet email, un lien de réinitialisation a été envoyé.',
    });
  } catch (err) {
    return handleError(err, res);
  }
}

export async function resetPassword(req: Request, res: Response) {
  try {
    const parsed = resetPasswordSchema.parse(req.body);
    await confirmPasswordReset(parsed);
    return res
      .status(200)
      .json({ message: 'Mot de passe réinitialisé avec succès' });
  } catch (err) {
    return handleError(err, res);
  }
}