import type { CreateCategorieInput, UpdateCategorieInput } from "./categories.schema.js";

// Adaptez l'import selon l'emplacement de votre instance PrismaClient (ex: ../lib/prisma.js)
import { prisma } from "../config/prisma.js";

export class CategoriesService {
  async findAll() {
    return prisma.categorie.findMany({
      orderBy: { nom: "asc" },
      include: {
        _count: {
          select: { produits: true },
        },
      },
    });
  }

  async findById(id: string) {
    return prisma.categorie.findUnique({
      where: { id },
      include: {
        _count: {
          select: { produits: true },
        },
      },
    });
  }

  async create(data: CreateCategorieInput) {
    return prisma.categorie.create({
      data: {
        nom: data.nom,
        description: data.description ?? null,
      },
    });
  }

  async update(id: string, data: UpdateCategorieInput) {
    return prisma.categorie.update({
      where: { id },
      data: {
        ...(data.nom !== undefined && { nom: data.nom }),
        ...(data.description !== undefined && { description: data.description }),
      },
    });
  }

  async delete(id: string) {
    return prisma.categorie.delete({
      where: { id },
    });
  }
}

export const categoriesService = new CategoriesService();