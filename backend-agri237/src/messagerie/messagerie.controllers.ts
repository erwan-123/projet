import type { NextFunction, Request, Response } from "express";
import {
  createConversationSchema,
  listMessagesQuerySchema,
  sendMessageSchema,
} from "./messagerie.schemas.js";
import {
  createOrGetConversation,
  deleteMessage,
  listConversations,
  listMessages,
  sendMessage,
} from "./messagerie.services.js";

export async function createConversationController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createConversationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: "Données de conversation invalides",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const conversation = await createOrGetConversation(
      req.user!.id,
      parsed.data
    );
    res.status(201).json({ conversation });
  } catch (error) {
    next(error);
  }
}

export async function listConversationsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await listConversations(req.user!.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function listMessagesController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = listMessagesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        message: "Paramètres de pagination invalides",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await listMessages(
      String(req.params.id),
      req.user!.id,
      parsed.data
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function sendMessageController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = sendMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: "Message invalide",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const message = await sendMessage(
      String(req.params.id),
      req.user!.id,
      parsed.data,
      req.file
    );
    res.status(201).json({ message });
  } catch (error) {
    next(error);
  }
}

export async function deleteMessageController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    await deleteMessage(String(req.params.messageId), req.user!.id);
    res.status(200).json({ message: "Message supprimé avec succès" });
  } catch (error) {
    next(error);
  }
}