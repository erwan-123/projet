import { z } from "zod";

export const createSessionSchema = z.object({
  titre: z.string().trim().min(1).max(120).optional(),
});

export const sendChatbotMessageSchema = z.object({
  contenu: z
    .string()
    .trim()
    .min(1, "Le message ne peut pas être vide")
    .max(4000),
});

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type SendChatbotMessageInput = z.infer<typeof sendChatbotMessageSchema>;
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;