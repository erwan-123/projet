import type { NextFunction, Request, Response } from "express";
import {
  createSessionSchema,
  listMessagesQuerySchema,
  sendChatbotMessageSchema,
} from "./chatbot.schemas.js";
import {
  createSession,
  deleteSession,
  listSessionMessages,
  listSessions,
  sendMessageToBot,
} from "./chatbot.services.js";

export async function createSessionController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = createSessionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        message: "Données de session invalides",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const session = await createSession(req.user!.id, parsed.data);
    res.status(201).json({ session });
  } catch (error) {
    next(error);
  }
}

export async function listSessionsController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const result = await listSessions(req.user!.id);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function listSessionMessagesController(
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

    const result = await listSessionMessages(
      String(req.params.sessionId),
      req.user!.id,
      parsed.data
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function sendChatbotMessageController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = sendChatbotMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        message: "Message invalide",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await sendMessageToBot(
      String(req.params.sessionId),
      req.user!.id,
      parsed.data
    );
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function deleteSessionController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    await deleteSession(String(req.params.sessionId), req.user!.id);
    res.status(200).json({ message: "Session supprimée avec succès" });
  } catch (error) {
    next(error);
  }
}