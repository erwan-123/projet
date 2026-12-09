import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { requireAuth } from "../auth/auth.middlewares.js";
import { uploadPhotoAnnonce } from "./annonces.upload.js";
import {
  createAnnonceController,
  deleteAnnonceController,
  getAnnonceController,
  listAnnoncesController,
  updateAnnonceController,
} from "./annonces.controllers.js";

const router = Router();

function handleOptionalPhotoUpload(
  req: Request,
  res: Response,
  next: NextFunction
) {
  uploadPhotoAnnonce.single("photo")(req, res, (err: unknown) => {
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

router.get("/", listAnnoncesController);
router.get("/:id", getAnnonceController);

router.post(
  "/",
  requireAuth,
  handleOptionalPhotoUpload,
  createAnnonceController
);

router.patch(
  "/:id",
  requireAuth,
  handleOptionalPhotoUpload,
  updateAnnonceController
);

router.delete("/:id", requireAuth, deleteAnnonceController);

export default router;