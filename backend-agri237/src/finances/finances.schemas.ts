import { z } from "zod";

const dateSchema = z.coerce.date().optional();

export const createTransactionSchema = z.object({
  libelle: z.string().trim().min(2, "Le libellé est trop court").max(150),
  montant: z.coerce.number().finite().positive("Le montant doit être supérieur à 0").max(9999999999.99),
  categorie: z.string().trim().max(80).optional(),
  description: z.string().trim().max(2000).optional(),
  date: dateSchema,
});

export const createRecetteSchema = createTransactionSchema.extend({
  produitId: z.string().uuid("produitId doit être un UUID valide").optional(),
});

export const updateDepenseSchema = z
  .object({
    libelle: z.string().trim().min(2).max(150).optional(),
    montant: z.coerce.number().finite().positive().max(9999999999.99).optional(),
    categorie: z.string().trim().max(80).nullable().optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    date: z.coerce.date().optional(),
  })
  .strict();

export const updateRecetteSchema = updateDepenseSchema.extend({
  produitId: z.string().uuid("produitId doit être un UUID valide").nullable().optional(),
});

export const listFinancesQuerySchema = z.object({
  categorie: z.string().trim().max(80).optional(),
  dateDebut: z.coerce.date().optional(),
  dateFin: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type CreateRecetteInput = z.infer<typeof createRecetteSchema>;
export type UpdateDepenseInput = z.infer<typeof updateDepenseSchema>;
export type UpdateRecetteInput = z.infer<typeof updateRecetteSchema>;
export type ListFinancesQuery = z.infer<typeof listFinancesQuerySchema>;