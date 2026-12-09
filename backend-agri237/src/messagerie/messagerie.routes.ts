import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { requireAuth } from "../auth/auth.middlewares.js";
import { uploadImageMessage } from "./messagerie.upload.js";
import {
  createConversationController,
  deleteMessageController,
  listConversationsController,
  listMessagesController,
  sendMessageController,
} from "./messagerie.controllers.js";

const router = Router();

router.use(requireAuth);

function handleOptionalMessageImage(
  req: Request,
  res: Response,
  next: NextFunction
) {
  uploadImageMessage.single("image")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      res.status(400).json({ message: `Erreur upload : ${err.message}` });
      return;
    }
    if (err instanceof Error) {
      res.status(400).json({ message: err.message });
      return;
    }
    next(err);
  });
}

router.post("/", createConversationController);
router.get("/", listConversationsController);
router.get("/:id/messages", listMessagesController);
router.post(
  "/:id/messages",
  handleOptionalMessageImage,
  sendMessageController
);
router.delete("/messages/:messageId", deleteMessageController);

export default router;