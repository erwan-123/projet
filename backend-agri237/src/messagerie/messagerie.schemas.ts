import { z } from "zod";

export const createConversationSchema = z.object({
  destinataireId: z.string().uuid("destinataireId doit être un UUID valide"),
  produitId: z.string().uuid("produitId doit être un UUID valide").optional(),
  messageInitial: z.string().trim().min(1).max(4000).optional(),
});

export const sendMessageSchema = z.object({
  contenu: z.string().trim().min(1, "Le message ne peut pas être vide").max(4000),
});

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;