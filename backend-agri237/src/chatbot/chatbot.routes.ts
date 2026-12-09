import { Router } from "express";
import { requireAuth } from "../auth/auth.middlewares.js";
import {
  createSessionController,
  deleteSessionController,
  listSessionMessagesController,
  listSessionsController,
  sendChatbotMessageController,
} from "./chatbot.controllers.js";

const router = Router();

router.use(requireAuth);

router.post("/sessions", createSessionController);
router.get("/sessions", listSessionsController);
router.delete("/sessions/:sessionId", deleteSessionController);

router.get("/sessions/:sessionId/messages", listSessionMessagesController);
router.post("/sessions/:sessionId/messages", sendChatbotMessageController);

export default router;