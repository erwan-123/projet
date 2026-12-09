import crypto from 'crypto';
import argon2 from 'argon2';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { sendResetPasswordEmail } from '../services/mail.service.js';
import { AuthError } from '../auth/auth.services.js';
import type {
  ForgotPasswordInput,
  ResetPasswordInput,
} from './password-reset.schema.js';

export async function requestPasswordReset(input: ForgotPasswordInput) {
  const utilisateur = await prisma.utilisateur.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      estActif: true,
    },
  });

  if (!utilisateur || !utilisateur.estActif) {
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto
    .createHash('sha256')
    .update(rawToken)
    .digest('hex');
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.utilisateur.update({
    where: { id: utilisateur.id },
    data: {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: expiresAt,
    },
  });

  const resetUrl = `${env.frontendUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  await sendResetPasswordEmail(utilisateur.email, resetUrl);
}

export async function confirmPasswordReset(input: ResetPasswordInput) {
  const hashedToken = crypto
    .createHash('sha256')
    .update(input.token)
    .digest('hex');

  const utilisateur = await prisma.utilisateur.findFirst({
    where: {
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { gt: new Date() },
    },
    select: {
      id: true,
      estActif: true,
    },
  });

  if (!utilisateur) {
    throw new AuthError(400, 'Lien de réinitialisation invalide ou expiré');
  }

  if (!utilisateur.estActif) {
    throw new AuthError(403, 'Ce compte est suspendu');
  }

  const motDePasseHash = await argon2.hash(input.nouveauMotDePasse, {
    type: argon2.argon2id,
  });

  await prisma.utilisateur.update({
    where: { id: utilisateur.id },
    data: {
      motDePasse: motDePasseHash,
      resetPasswordToken: null,
      resetPasswordExpires: null,
    },
  });
}