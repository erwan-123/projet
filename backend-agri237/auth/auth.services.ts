import argon2 from 'argon2';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export class AuthError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

const oauthClient = new OAuth2Client(
  env.googleClientId,
  env.googleClientSecret,
  env.googleCallbackUrl
);

const utilisateurPublicSelect = {
  id: true,
  nom: true,
  prenom: true,
  email: true,
  googleId: true,
  telephone: true,
  role: true,
  estAgriculteur: true,
  photoUrl: true,
  adresse: true,
  estActif: true,
  createdAt: true,
};

function signToken(utilisateurId: string, role: string): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as NonNullable<SignOptions['expiresIn']>,
  };
  return jwt.sign({ sub: utilisateurId, role }, env.jwtSecret, options);
}

export function getGoogleAuthUrl(): string {
  return oauthClient.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['openid', 'email', 'profile'],
  });
}

export async function loginWithGoogle(code: string) {
  const { tokens } = await oauthClient.getToken(code);

  if (!tokens.id_token) {
    throw new AuthError(400, 'Jeton ID Google absent');
  }

  const ticket = await oauthClient.verifyIdToken({
    idToken: tokens.id_token,
    audience: env.googleClientId,
  });

  const payload = ticket.getPayload();
  const googleId = payload?.sub;
  const email = payload?.email?.toLowerCase();
  const emailVerified = payload?.email_verified;

  if (!googleId || !email || !emailVerified) {
    throw new AuthError(401, 'Compte Google invalide ou email non vérifié');
  }

  // 1. Recherche par googleId puis par email pour lier un compte existant
  let utilisateur = await prisma.utilisateur.findFirst({
    where: {
      OR: [{ googleId }, { email }],
    },
    select: {
      ...utilisateurPublicSelect,
      motDePasse: true,
    },
  });

  if (utilisateur) {
    if (!utilisateur.estActif) {
      throw new AuthError(403, 'Ce compte est suspendu');
    }

    // Lie le googleId et met à jour la photo si nécessaire
    utilisateur = await prisma.utilisateur.update({
      where: { id: utilisateur.id },
      data: {
        googleId: utilisateur.googleId ?? googleId,
        photoUrl: utilisateur.photoUrl ?? payload.picture ?? null,
      },
      select: {
        ...utilisateurPublicSelect,
        motDePasse: true,
      },
    });
  } else {
    // 2. Création d'un nouvel utilisateur avec rôle USER par défaut
    const nom = payload.family_name?.trim() || payload.name?.trim() || 'Utilisateur';
    const prenom = payload.given_name?.trim() || null;

    utilisateur = await prisma.utilisateur.create({
      data: {
        nom,
        prenom,
        email,
        googleId,
        photoUrl: payload.picture ?? null,
        role: 'USER',
        estAgriculteur: false,
      },
      select: {
        ...utilisateurPublicSelect,
        motDePasse: true,
      },
    });
  }

  const { motDePasse: _, ...utilisateurSansHash } = utilisateur;
  const token = signToken(utilisateurSansHash.id, utilisateurSansHash.role);

  return { utilisateur: utilisateurSansHash, token };
}

export async function registerUser(input: RegisterInput) {
  const existingEmail = await prisma.utilisateur.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingEmail) {
    throw new AuthError(409, 'Un compte utilise déjà cet email');
  }

  const motDePasseHash = await argon2.hash(input.motDePasse, {
    type: argon2.argon2id,
  });

  const utilisateur = await prisma.utilisateur.create({
    data: {
      nom: input.nom,
      prenom: input.prenom ?? null,
      email: input.email,
      telephone: input.telephone ?? null,
      motDePasse: motDePasseHash,
      role: 'USER',
      estAgriculteur: input.estAgriculteur ?? false,
      adresse: input.adresse ?? null,
    },
    select: utilisateurPublicSelect,
  });

  const token = signToken(utilisateur.id, utilisateur.role);
  return { utilisateur, token };
}

export async function loginUser(input: LoginInput) {
  const userWithHash = await prisma.utilisateur.findUnique({
    where: { email: input.email },
  });

  if (!userWithHash || !userWithHash.motDePasse) {
    throw new AuthError(401, 'Identifiants invalides');
  }

  const passwordValid = await argon2.verify(
    userWithHash.motDePasse,
    input.motDePasse
  );
  if (!passwordValid) {
    throw new AuthError(401, 'Identifiants invalides');
  }

  if (!userWithHash.estActif) {
    throw new AuthError(403, 'Ce compte est suspendu');
  }

  const { motDePasse: _, ...utilisateur } = userWithHash;
  const token = signToken(utilisateur.id, utilisateur.role);

  return { utilisateur, token };
}

export async function getCurrentUser(utilisateurId: string) {
  const utilisateur = await prisma.utilisateur.findUnique({
    where: { id: utilisateurId },
    select: utilisateurPublicSelect,
  });

  if (!utilisateur) {
    throw new AuthError(404, 'Utilisateur introuvable');
  }

  if (!utilisateur.estActif) {
    throw new AuthError(403, 'Ce compte est suspendu');
  }

  return utilisateur;
}