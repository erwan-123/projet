import { Router } from "express";
import { categoriesController } from "./categories.controllers.js";
import { requireAuth, requireRole } from "../auth/auth.middlewares.js";

const router = Router();

// Lecture publique (catalogue & sélecteur de catégorie lors de la publication d'un produit)
router.get("/", (req, res, next) => categoriesController.list(req, res, next));
router.get("/:id", (req, res, next) => categoriesController.getById(req, res, next));

// Gestion réservée à l'ADMIN 
router.post(
  "/",
   requireAuth,
   requireRole("ADMIN"),
  (req, res, next) => categoriesController.create(req, res, next)
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  (req, res, next) => categoriesController.update(req, res, next)
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  (req, res, next) => categoriesController.remove(req, res, next)
);

export default router;