import type { NextFunction, Request, Response } from "express";
import {
  createRecetteSchema,
  createTransactionSchema,
  listFinancesQuerySchema,
  updateDepenseSchema,
  updateRecetteSchema,
} from "./finances.schemas.js";
import {
  createDepense,
  createRecette,
  deleteDepense,
  deleteRecette,
  getBilanFinancier,
  listDepenses,
  listRecettes,
  updateDepense,
  updateRecette,
} from "./finances.services.js";

// ───────────── Dépenses ─────────────

export async function createDepenseController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Dépense invalide", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const depense = await createDepense(req.user!.id, parsed.data);
    res.status(201).json({ depense });
  } catch (error) {
    next(error);
  }
}

export async function listDepensesController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = listFinancesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Filtres invalides", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const result = await listDepenses(req.user!.id, parsed.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateDepenseController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateDepenseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Mise à jour invalide", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const depense = await updateDepense(String(req.params.id), req.user!.id, parsed.data);
    res.status(200).json({ depense });
  } catch (error) {
    next(error);
  }
}

export async function deleteDepenseController(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteDepense(String(req.params.id), req.user!.id);
    res.status(200).json({ message: "Dépense supprimée avec succès" });
  } catch (error) {
    next(error);
  }
}

// ───────────── Recettes ─────────────

export async function createRecetteController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createRecetteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Recette invalide", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const recette = await createRecette(req.user!.id, parsed.data);
    res.status(201).json({ recette });
  } catch (error) {
    next(error);
  }
}

export async function listRecettesController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = listFinancesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Filtres invalides", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const result = await listRecettes(req.user!.id, parsed.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function updateRecetteController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = updateRecetteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Mise à jour invalide", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const recette = await updateRecette(String(req.params.id), req.user!.id, parsed.data);
    res.status(200).json({ recette });
  } catch (error) {
    next(error);
  }
}

export async function deleteRecetteController(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteRecette(String(req.params.id), req.user!.id);
    res.status(200).json({ message: "Recette supprimée avec succès" });
  } catch (error) {
    next(error);
  }
}

// ───────────── Bilan ─────────────

export async function getBilanController(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = listFinancesQuerySchema.pick({ dateDebut: true, dateFin: true }).safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ message: "Paramètres de bilan invalides", errors: parsed.error.flatten().fieldErrors });
      return;
    }
    const bilan = await getBilanFinancier(req.user!.id, parsed.data);
    res.status(200).json(bilan);
  } catch (error) {
    next(error);
  }
}