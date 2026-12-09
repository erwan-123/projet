import { GoogleGenAI } from "@google/genai";
import { prisma } from "../config/prisma.js";
import type {
  CreateSessionInput,
  ListMessagesQuery,
  SendChatbotMessageInput,
} from "./chatbot.schemas.js";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error("GEMINI_API_KEY est manquante dans la configuration serveur."),
      { statusCode: 500 }
    );
  }
  return new GoogleGenAI({ apiKey });
}

async function buildUserFinancialContext(utilisateurId: string): Promise<string> {
  const [depenses, recettes, depensesAgg, recettesAgg] = await Promise.all([
    prisma.depense.findMany({
      where: { utilisateurId },
      orderBy: { date: "desc" },
      take: 25,
      select: {
        libelle: true,
        montant: true,
        categorie: true,
        date: true,
      },
    }),
    prisma.recette.findMany({
      where: { utilisateurId },
      orderBy: { date: "desc" },
      take: 25,
      select: {
        libelle: true,
        montant: true,
        categorie: true,
        date: true,
      },
    }),
    prisma.depense.aggregate({
      where: { utilisateurId },
      _sum: { montant: true },
    }),
    prisma.recette.aggregate({
      where: { utilisateurId },
      _sum: { montant: true },
    }),
  ]);

  const totalDepenses = Number(depensesAgg._sum.montant ?? 0);
  const totalRecettes = Number(recettesAgg._sum.montant ?? 0);
  const soldeNet = totalRecettes - totalDepenses;

  const lignesDepenses =
    depenses.length > 0
      ? depenses
          .map(
            (d) =>
              `- ${d.date.toISOString().slice(0, 10)} | ${d.libelle} (${d.categorie ?? "non classé"}) : ${Number(d.montant)} FCFA`
          )
          .join("\n")
      : "Aucune dépense enregistrée.";

  const lignesRecettes =
    recettes.length > 0
      ? recettes
          .map(
            (r) =>
              `- ${r.date.toISOString().slice(0, 10)} | ${r.libelle} (${r.categorie ?? "non classé"}) : ${Number(r.montant)} FCFA`
          )
          .join("\n")
      : "Aucune recette enregistrée.";

  return [
    `SYNTHÈSE FINANCIÈRE DE L'UTILISATEUR (FCFA) :`,
    `- Total recettes : ${totalRecettes} FCFA`,
    `- Total dépenses : ${totalDepenses} FCFA`,
    `- Solde net : ${soldeNet} FCFA`,
    ``,
    `DERNIÈRES DÉPENSES :`,
    lignesDepenses,
    ``,
    `DERNIÈRES RECETTES :`,
    lignesRecettes,
  ].join("\n");
}

function buildSystemInstruction(financialContext: string): string {
  return [
    "Tu es un assistant agricole intelligent et conseiller financier pour un agriculteur ou vendeur de produits agricoles.",
    "Tu peux aider sur :",
    "1. L'analyse des dépenses, recettes, marges et la gestion du budget agricole.",
    "2. Les maladies des plantes, ravageurs, carences et bonnes pratiques agronomiques préventives.",
    "3. La conservation, le séchage, le stockage et la réduction des pertes post-récolte.",
    "Réponds en français clair, structuré et pratique. Si une information agronomique est incertaine sans photo ou diagnostic terrain précis, indique les vérifications à faire.",
    "",
    financialContext,
  ].join("\n");
}

export async function createSession(utilisateurId: string, input: CreateSessionInput) {
  return prisma.sessionChatbot.create({
    data: {
      titre: input.titre ?? "Nouvelle discussion",
      utilisateurId,
    },
  });
}

export async function listSessions(utilisateurId: string) {
  const sessions = await prisma.sessionChatbot.findMany({
    where: { utilisateurId },
    orderBy: { createdAt: "desc" },
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  return { items: sessions };
}

export async function listSessionMessages(
  sessionId: string,
  utilisateurId: string,
  query: ListMessagesQuery
) {
  const session = await prisma.sessionChatbot.findUnique({
    where: { id: sessionId },
    select: { id: true, utilisateurId: true },
  });

  if (!session) {
    throw Object.assign(new Error("Session de chatbot introuvable."), {
      statusCode: 404,
    });
  }

  if (session.utilisateurId !== utilisateurId) {
    throw Object.assign(new Error("Accès interdit à cette session."), {
      statusCode: 403,
    });
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.messageChatbot.findMany({
      where: { sessionId },
      skip,
      take: query.limit,
      orderBy: { createdAt: "asc" },
    }),
    prisma.messageChatbot.count({ where: { sessionId } }),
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

export async function sendMessageToBot(
  sessionId: string,
  utilisateurId: string,
  input: SendChatbotMessageInput
) {
  const session = await prisma.sessionChatbot.findUnique({
    where: { id: sessionId },
    select: { id: true, utilisateurId: true, titre: true },
  });

  if (!session) {
    throw Object.assign(new Error("Session de chatbot introuvable."), {
      statusCode: 404,
    });
  }

  if (session.utilisateurId !== utilisateurId) {
    throw Object.assign(new Error("Accès interdit à cette session."), {
      statusCode: 403,
    });
  }

  const recentHistory = await prisma.messageChatbot.findMany({
    where: { sessionId },
    orderBy: { createdAt: "desc" },
    take: 16,
    select: {
      expediteur: true,
      contenu: true,
    },
  });

  const orderedHistory = recentHistory.reverse();
  const financialContext = await buildUserFinancialContext(utilisateurId);
  const systemInstruction = buildSystemInstruction(financialContext);

  const contents = [
    ...orderedHistory.map((m) => ({
      role: m.expediteur === "UTILISATEUR" ? ("user" as const) : ("model" as const),
      parts: [{ text: m.contenu }],
    })),
    {
      role: "user" as const,
      parts: [{ text: input.contenu }],
    },
  ];

  const ai = getGeminiClient();
  const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const response = await ai.models.generateContent({
    model: modelName,
    contents,
    config: {
      systemInstruction,
      temperature: 0.5,
    },
  });

  const botReply =
    response.text?.trim() ||
    "Je n'ai pas pu générer de réponse pour le moment. Veuillez réessayer.";

  return prisma.$transaction(async (tx) => {
    const userMessage = await tx.messageChatbot.create({
      data: {
        expediteur: "UTILISATEUR",
        contenu: input.contenu,
        sessionId,
      },
    });

    const botMessage = await tx.messageChatbot.create({
      data: {
        expediteur: "BOT",
        contenu: botReply,
        sessionId,
      },
    });

    if (session.titre === "Nouvelle discussion") {
      await tx.sessionChatbot.update({
        where: { id: sessionId },
        data: { titre: input.contenu.slice(0, 60) },
      });
    }

    return {
      userMessage,
      botMessage,
    };
  });
}

export async function deleteSession(sessionId: string, utilisateurId: string) {
  const session = await prisma.sessionChatbot.findUnique({
    where: { id: sessionId },
    select: { id: true, utilisateurId: true },
  });

  if (!session) {
    throw Object.assign(new Error("Session de chatbot introuvable."), {
      statusCode: 404,
    });
  }

  if (session.utilisateurId !== utilisateurId) {
    throw Object.assign(new Error("Accès interdit à cette session."), {
      statusCode: 403,
    });
  }

  await prisma.sessionChatbot.delete({ where: { id: sessionId } });
}