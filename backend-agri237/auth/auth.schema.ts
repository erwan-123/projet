import { z } from 'zod';

export const registerSchema = z.object({
  nom: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères'),
  prenom: z.string().trim().optional(),
  email: z.string().trim().email('Adresse email invalide').toLowerCase(),
  telephone: z.string().trim().min(6).optional(),
  motDePasse: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères'),
  adresse: z.string().trim().optional(),
  estAgriculteur: z.boolean().optional().default(false),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Adresse email invalide').toLowerCase(),
  motDePasse: z.string().min(1, 'Le mot de passe est requis'),
});

export const googleCallbackQuerySchema = z.object({
  code: z.string().min(1, 'Code OAuth manquant'),
  state: z.string().optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;