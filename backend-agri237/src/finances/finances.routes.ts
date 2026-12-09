import { Router } from "express";
import { requireAuth } from "../auth/auth.middlewares.js";
import {
  createDepenseController,
  createRecetteController,
  deleteDepenseController,
  deleteRecetteController,
  getBilanController,
  listDepensesController,
  listRecettesController,
  updateDepenseController,
  updateRecetteController,
} from "./finances.controllers.js";

const router = Router();

router.use(requireAuth);

// Dépenses
router.post("/depenses", createDepenseController);
router.get("/depenses", listDepensesController);
router.patch("/depenses/:id", updateDepenseController);
router.delete("/depenses/:id", deleteDepenseController);

// Recettes
router.post("/recettes", createRecetteController);
router.get("/recettes", listRecettesController);
router.patch("/recettes/:id", updateRecetteController);
router.delete("/recettes/:id", deleteRecetteController);

// Bilan global
router.get("/bilan", getBilanController);

export default router;