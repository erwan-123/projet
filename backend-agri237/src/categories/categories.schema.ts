import { z } from "zod";

export const createCategorieSchema = z.object({
  nom: z
    .string({ error: "Le nom de la catégorie est obligatoire" })
    .trim()
    .min(2, "Le nom doit contenir au moins 2 caractères")
    .max(100, "Le nom ne peut pas dépasser 100 caractères"),
  description: z
    .string()
    .trim()
    .max(500, "La description ne peut pas dépasser 500 caractères")
    .optional()
    .nullable(),
});

export const updateCategorieSchema = createCategorieSchema.partial();

export type CreateCategorieInput = z.infer<typeof createCategorieSchema>;
export type UpdateCategorieInput = z.infer<typeof updateCategorieSchema>;