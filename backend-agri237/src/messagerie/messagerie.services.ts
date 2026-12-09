import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../config/prisma.js";
import { getExtensionFromMime } from "./messagerie.upload.js";
import type {
  CreateConversationInput,
  ListMessagesQuery,
  SendMessageInput,
} from "./messagerie.schemas.js";

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "messages");

async function saveImageToDisk(file: Express.Multer.File): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = getExtensionFromMime(file.mimetype);
  const filename = `${crypto.randomUUID()}${ext}`;
  const fullPath = path.join(UPLOAD_DIR, filename);

  await fs.writeFile(fullPath, file.buffer);
  return `/uploads/messages/${filename}`;
}

async function deleteImageFromDisk(imageUrl: string | null | undefined): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith("/uploads/messages/")) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(UPLOAD_DIR, filename);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Ignore si absent
  }
}

async function assertParticipant(conversationId: string, utilisateurId: string) {
  const participant = await prisma.participant.findUnique({
    where: {
      conversationId_utilisateurId: {
        conversationId,
        utilisateurId,
      },
    },
  });

  if (!participant) {
    throw Object.assign(
      new Error("Accès interdit : vous ne participez pas à cette conversation."),
      { statusCode: 403 }
    );
  }

  return participant;
}

export async function createOrGetConversation(
  expediteurId: string,
  input: CreateConversationInput
) {
  if (expediteurId === input.destinataireId) {
    throw Object.assign(
      new Error("Vous ne pouvez pas démarrer une conversation avec vous-même."),
      { statusCode: 400 }
    );
  }

  const destinataire = await prisma.utilisateur.findUnique({
    where: { id: input.destinataireId },
    select: { id: true, estActif: true },
  });

  if (!destinataire || !destinataire.estActif) {
    throw Object.assign(new Error("Destinataire introuvable ou inactif."), {
      statusCode: 404,
    });
  }

  if (input.produitId) {
    const produit = await prisma.produit.findUnique({
      where: { id: input.produitId },
      select: { id: true },
    });
    if (!produit) {
      throw Object.assign(new Error("Produit introuvable."), { statusCode: 404 });
    }
  }

  // Recherche une conversation existante entre ces deux utilisateurs (et ce produitId si précisé)
  const existing = await prisma.conversation.findFirst({
    where: {
      ...(input.produitId ? { produitId: input.produitId } : {}),
      AND: [
        { participants: { some: { utilisateurId: expediteurId } } },
        { participants: { some: { utilisateurId: input.destinataireId } } },
      ],
    },
    include: {
      produit: { select: { id: true, nom: true, prix: true, unite: true } },
      participants: {
        include: {
          utilisateur: {
            select: { id: true, nom: true, prenom: true, photoUrl: true },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (existing) {
    if (input.messageInitial) {
      await sendMessage(existing.id, expediteurId, {
        contenu: input.messageInitial,
      });
    }
    return existing;
  }

  return prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.create({
      data: {
        ...(input.produitId ? { produitId: input.produitId } : {}),
        participants: {
          createMany: {
            data: [
              { utilisateurId: expediteurId },
              { utilisateurId: input.destinataireId },
            ],
          },
        },
      },
      include: {
        produit: { select: { id: true, nom: true, prix: true, unite: true } },
        participants: {
          include: {
            utilisateur: {
              select: { id: true, nom: true, prenom: true, photoUrl: true },
            },
          },
        },
      },
    });

    if (input.messageInitial) {
      const msg = await tx.message.create({
        data: {
          contenu: input.messageInitial,
          conversationId: conversation.id,
          expediteurId,
        },
        include: {
          expediteur: {
            select: { id: true, nom: true, prenom: true, photoUrl: true },
          },
        },
      });
      return { ...conversation, messages: [msg] };
    }

    return { ...conversation, messages: [] };
  });
}

export async function listConversations(utilisateurId: string) {
  const conversations = await prisma.conversation.findMany({
    where: {
      participants: {
        some: { utilisateurId },
      },
    },
    orderBy: { updatedAt: "desc" },
    include: {
      produit: { select: { id: true, nom: true, prix: true, unite: true } },
      participants: {
        include: {
          utilisateur: {
            select: { id: true, nom: true, prenom: true, photoUrl: true },
          },
        },
      },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          expediteur: {
            select: { id: true, nom: true, prenom: true },
          },
        },
      },
    },
  });

  return { items: conversations };
}

export async function listMessages(
  conversationId: string,
  utilisateurId: string,
  query: ListMessagesQuery
) {
  await assertParticipant(conversationId, utilisateurId);

  const skip = (query.page - 1) * query.limit;

  const [messages, total] = await Promise.all([
    prisma.message.findMany({
      where: { conversationId },
      skip,
      take: query.limit,
      orderBy: { createdAt: "desc" },
      include: {
        expediteur: {
          select: { id: true, nom: true, prenom: true, photoUrl: true },
        },
      },
    }),
    prisma.message.count({ where: { conversationId } }),
  ]);

  await prisma.participant.update({
    where: {
      conversationId_utilisateurId: {
        conversationId,
        utilisateurId,
      },
    },
    data: { dernierLuLe: new Date() },
  });

  return {
    items: messages,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function sendMessage(
  conversationId: string,
  expediteurId: string,
  input: SendMessageInput,
  file?: Express.Multer.File
) {
  await assertParticipant(conversationId, expediteurId);

  let imageUrl: string | null = null;
  if (file) {
    imageUrl = await saveImageToDisk(file);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const message = await tx.message.create({
        data: {
          contenu: input.contenu,
          imageUrl,
          conversationId,
          expediteurId,
        },
        include: {
          expediteur: {
            select: { id: true, nom: true, prenom: true, photoUrl: true },
          },
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      await tx.participant.update({
        where: {
          conversationId_utilisateurId: {
            conversationId,
            utilisateurId: expediteurId,
          },
        },
        data: { dernierLuLe: new Date() },
      });

      return message;
    });
  } catch (err) {
    if (imageUrl) {
      await deleteImageFromDisk(imageUrl);
    }
    throw err;
  }
}

export async function deleteMessage(messageId: string, utilisateurId: string) {
  const message = await prisma.message.findUnique({
    where: { id: messageId },
  });

  if (!message) {
    throw Object.assign(new Error("Message introuvable."), { statusCode: 404 });
  }

  if (message.expediteurId !== utilisateurId) {
    throw Object.assign(
      new Error("Vous ne pouvez supprimer que vos propres messages."),
      { statusCode: 403 }
    );
  }

  await prisma.message.delete({ where: { id: messageId } });
  await deleteImageFromDisk(message.imageUrl);
}