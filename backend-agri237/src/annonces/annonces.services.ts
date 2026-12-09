import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../config/prisma.js";
import { getExtensionFromMime } from "./annonces.upload.js";
import type {
  CreateAnnonceInput,
  ListAnnoncesQuery,
  UpdateAnnonceInput,
} from "./annonces.schemas.js";

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "annonces");

async function savePhotoToDisk(file: Express.Multer.File): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = getExtensionFromMime(file.mimetype);
  const filename = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, filename);

  await fs.writeFile(fullPath, file.buffer);
  return `/uploads/annonces/${filename}`;
}

async function deletePhotoFromDisk(photoUrl: string | null | undefined): Promise<void> {
  if (!photoUrl || !photoUrl.startsWith("/uploads/annonces/")) return;
  const filename = path.basename(photoUrl);
  const fullPath = path.join(UPLOAD_DIR, filename);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Ignore si le fichier est déjà absent
  }
}

export async function createAnnonce(
  vendeurId: string,
  input: CreateAnnonceInput,
  file?: Express.Multer.File
) {
  const categorieExists = await prisma.categorie.findUnique({
    where: { id: input.categorieId },
    select: { id: true },
  });

  if (!categorieExists) {
    throw Object.assign(new Error("Catégorie introuvable."), { statusCode: 404 });
  }

  let photoUrl: string | null = null;
  if (file) {
    photoUrl = await savePhotoToDisk(file);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const produit = await tx.produit.create({
        data: {
          nom: input.nom,
          description: input.description,
          prix: input.prix,
          unite: input.unite,
          localisation: input.localisation ?? null,
          estDisponible: input.estDisponible,
          vendeurId,
          categorieId: input.categorieId,
          ...(photoUrl
            ? {
                photos: {
                  create: {
                    url: photoUrl,
                    estPrincipale: true,
                  },
                },
              }
            : {}),
        },
        include: {
          categorie: { select: { id: true, nom: true } },
          vendeur: {
            select: {
              id: true,
              nom: true,
              prenom: true,
              telephone: true,
              adresse: true,
              estAgriculteur: true,
            },
          },
          photos: true,
        },
      });

      await tx.historique.create({
        data: {
          action: "CREATION_PRODUIT",
          details: `Création de l'annonce : ${produit.nom}`,
          utilisateurId: vendeurId,
          produitId: produit.id,
        },
      });

      return produit;
    });
  } catch (err) {
    if (photoUrl) {
      await deletePhotoFromDisk(photoUrl);
    }
    throw err;
  }
}

export async function listAnnonces(query: ListAnnoncesQuery) {
  const skip = (query.page - 1) * query.limit;

  const where = {
    ...(query.recherche
      ? {
          OR: [
            { nom: { contains: query.recherche, mode: "insensitive" as const } },
            { description: { contains: query.recherche, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(query.categorieId ? { categorieId: query.categorieId } : {}),
    ...(query.vendeurId ? { vendeurId: query.vendeurId } : {}),
    ...(query.localisation
      ? { localisation: { contains: query.localisation, mode: "insensitive" as const } }
      : {}),
    ...(query.disponible !== undefined
      ? { estDisponible: query.disponible === "true" }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.produit.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: "desc" },
      include: {
        categorie: { select: { id: true, nom: true } },
        vendeur: {
          select: {
            id: true,
            nom: true,
            prenom: true,
            estAgriculteur: true,
            adresse: true,
          },
        },
        photos: true,
      },
    }),
    prisma.produit.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getAnnonceById(id: string) {
  const annonce = await prisma.produit.findUnique({
    where: { id },
    include: {
      categorie: { select: { id: true, nom: true } },
      vendeur: {
        select: {
          id: true,
          nom: true,
          prenom: true,
          telephone: true,
          adresse: true,
          estAgriculteur: true,
        },
      },
      photos: true,
    },
  });

  if (!annonce) {
    throw Object.assign(new Error("Annonce introuvable."), { statusCode: 404 });
  }

  return annonce;
}

export async function updateAnnonce(
  id: string,
  userId: string,
  userRole: string,
  input: UpdateAnnonceInput,
  file?: Express.Multer.File
) {
  const existing = await prisma.produit.findUnique({
    where: { id },
    include: { photos: true },
  });

  if (!existing) {
    throw Object.assign(new Error("Annonce introuvable."), { statusCode: 404 });
  }

  if (existing.vendeurId !== userId && userRole !== "ADMIN") {
    throw Object.assign(new Error("Accès interdit."), { statusCode: 403 });
  }

  if (input.categorieId) {
    const cat = await prisma.categorie.findUnique({
      where: { id: input.categorieId },
      select: { id: true },
    });
    if (!cat) {
      throw Object.assign(new Error("Catégorie introuvable."), { statusCode: 404 });
    }
  }

  let newPhotoUrl: string | null = null;
  if (file) {
    newPhotoUrl = await savePhotoToDisk(file);
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      if (newPhotoUrl || input.supprimerPhoto) {
        await tx.photoProduit.deleteMany({ where: { produitId: id } });
      }

      if (newPhotoUrl) {
        await tx.photoProduit.create({
          data: {
            url: newPhotoUrl,
            estPrincipale: true,
            produitId: id,
          },
        });
      }

      const produit = await tx.produit.update({
        where: { id },
        data: {
          ...(input.nom !== undefined ? { nom: input.nom } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.prix !== undefined ? { prix: input.prix } : {}),
          ...(input.unite !== undefined ? { unite: input.unite } : {}),
          ...(input.localisation !== undefined ? { localisation: input.localisation } : {}),
          ...(input.estDisponible !== undefined ? { estDisponible: input.estDisponible } : {}),
          ...(input.categorieId !== undefined ? { categorieId: input.categorieId } : {}),
        },
        include: {
          categorie: { select: { id: true, nom: true } },
          vendeur: {
            select: {
              id: true,
              nom: true,
              prenom: true,
              estAgriculteur: true,
              adresse: true,
            },
          },
          photos: true,
        },
      });

      await tx.historique.create({
        data: {
          action: "MODIFICATION_PRODUIT",
          details: `Modification de l'annonce : ${produit.nom}`,
          utilisateurId: userId,
          produitId: produit.id,
        },
      });

      return produit;
    });

    if (newPhotoUrl || input.supprimerPhoto) {
      for (const p of existing.photos) {
        await deletePhotoFromDisk(p.url);
      }
    }

    return updated;
  } catch (err) {
    if (newPhotoUrl) {
      await deletePhotoFromDisk(newPhotoUrl);
    }
    throw err;
  }
}

export async function deleteAnnonce(id: string, userId: string, userRole: string) {
  const existing = await prisma.produit.findUnique({
    where: { id },
    include: { photos: true },
  });

  if (!existing) {
    throw Object.assign(new Error("Annonce introuvable."), { statusCode: 404 });
  }

  if (existing.vendeurId !== userId && userRole !== "ADMIN") {
    throw Object.assign(new Error("Accès interdit."), { statusCode: 403 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.historique.create({
      data: {
        action: "SUPPRESSION_PRODUIT",
        details: `Suppression de l'annonce : ${existing.nom}`,
        utilisateurId: userId,
        produitId: existing.id,
      },
    });

    await tx.produit.delete({ where: { id } });
  });

  for (const p of existing.photos) {
    await deletePhotoFromDisk(p.url);
  }
}