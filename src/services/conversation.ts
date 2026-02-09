import { appendLead, LeadRecord } from "./sheets";
import { sendWhatsAppMessage } from "./whatsapp";
import { logger } from "../utils/logger";

type Step =
  | "language"
  | "service"
  | "fullName"
  | "phone"
  | "city"
  | "documentOrRoute"
  | "volume"
  | "deadline"
  | "note"
  | "complete";

type ConversationState = {
  step: Step;
  language?: "KZ" | "RU";
  service?: string;
  fullName?: string;
  phone?: string;
  city?: string;
  documentOrRoute?: string;
  volume?: string;
  deadline?: string;
  note?: string;
};

const conversations = new Map<string, ConversationState>();

const prompts = {
  greeting: {
    KZ: "Сәлем! Қызмет тілін таңдаңыз: KZ немесе RU.",
    RU: "Здравствуйте! Выберите язык обслуживания: KZ или RU.",
  },
  service: {
    KZ: "Қызметті таңдаңыз: Аударма немесе Тур/брондау.",
    RU: "Выберите услугу: Перевод или Тур/бронирование.",
  },
  fullName: {
    KZ: "Аты-жөніңізді толық жазыңыз.",
    RU: "Укажите ФИО.",
  },
  phone: {
    KZ: "Байланыс телефоныңызды жазыңыз.",
    RU: "Введите номер телефона.",
  },
  city: {
    KZ: "Қалаңыз?",
    RU: "Ваш город?",
  },
  documentOrRoute: {
    KZ: "Құжат түрі немесе тур бағыты?",
    RU: "Тип документа или направление тура?",
  },
  volume: {
    KZ: "Көлемі (бет/сөз)?",
    RU: "Объём (страницы/слова)?",
  },
  deadline: {
    KZ: "Дедлайн (күні/уақыты)?",
    RU: "Дедлайн (дата/время)?",
  },
  note: {
    KZ: "Қосымша ескертпе бар ма?",
    RU: "Дополнительные примечания?",
  },
  confirmation: {
    KZ: (id: string) =>
      `Сұраныс қабылданды, ID: ${id}. Менеджер жақында хабарласады.`,
    RU: (id: string) =>
      `Запрос принят, ID: ${id}. Менеджер скоро свяжется с вами.`,
  },
  help: {
    KZ: "Командалар: /help, /status ID",
    RU: "Команды: /help, /status ID",
  },
  statusNotFound: {
    KZ: "Көрсетілген ID табылмады. ID-ны тексеріңіз.",
    RU: "ID не найден. Проверьте номер заявки.",
  },
  statusFound: {
    KZ: (status: string) => `Сіздің сұраныс статусы: ${status}`,
    RU: (status: string) => `Статус вашей заявки: ${status}`,
  },
} as const;

const normalize = (text: string) => text.trim().toLowerCase();

const getLanguageFromText = (text: string) => {
  const value = normalize(text);
  if (value === "kz" || value === "қазақша") return "KZ";
  if (value === "ru" || value === "русский") return "RU";
  return undefined;
};

const getServiceFromText = (text: string) => {
  const value = normalize(text);
  if (value.includes("аударма") || value.includes("перевод")) return "Аударма";
  if (value.includes("тур") || value.includes("брон")) return "Тур/брондау";
  return undefined;
};

const nextStepPrompt = (state: ConversationState) => {
  const lang = state.language ?? "KZ";
  switch (state.step) {
    case "language":
      return prompts.greeting[lang];
    case "service":
      return prompts.service[lang];
    case "fullName":
      return prompts.fullName[lang];
    case "phone":
      return prompts.phone[lang];
    case "city":
      return prompts.city[lang];
    case "documentOrRoute":
      return prompts.documentOrRoute[lang];
    case "volume":
      return prompts.volume[lang];
    case "deadline":
      return prompts.deadline[lang];
    case "note":
      return prompts.note[lang];
    default:
      return prompts.greeting[lang];
  }
};

const generateLeadId = () =>
  `${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;

const buildLead = (state: ConversationState): LeadRecord => {
  const now = new Date();
  return {
    id: generateLeadId(),
    createdAt: now.toISOString(),
    status: "New",
    language: state.language ?? "KZ",
    service: state.service ?? "",
    fullName: state.fullName ?? "",
    phone: state.phone ?? "",
    city: state.city ?? "",
    documentOrRoute: state.documentOrRoute ?? "",
    volume: state.volume ?? "",
    deadline: state.deadline ?? "",
    note: state.note ?? "",
  };
};

const ensureConversation = (from: string) => {
  if (!conversations.has(from)) {
    conversations.set(from, { step: "language" });
  }
  return conversations.get(from) as ConversationState;
};

export const resetConversation = (from: string) => {
  conversations.delete(from);
};

export const handleMessage = async (from: string, text: string) => {
  const trimmed = text.trim();
  const normalized = normalize(trimmed);

  if (normalized === "/help") {
    const lang = conversations.get(from)?.language ?? "KZ";
    await sendWhatsAppMessage(from, prompts.help[lang]);
    return;
  }

  const statusMatch = trimmed.match(/^\/status\s+(\S+)/i);
  if (statusMatch) {
    const { getStatusById } = await import("./sheets");
    const lang = conversations.get(from)?.language ?? "KZ";
    const leadId = statusMatch[1];
    const status = await getStatusById(leadId);
    if (!status) {
      await sendWhatsAppMessage(from, prompts.statusNotFound[lang]);
      return;
    }
    await sendWhatsAppMessage(from, prompts.statusFound[lang](status));
    return;
  }

  const state = ensureConversation(from);
  const lang = state.language ?? "KZ";

  switch (state.step) {
    case "language": {
      const selected = getLanguageFromText(trimmed);
      if (!selected) {
        await sendWhatsAppMessage(from, prompts.greeting[lang]);
        return;
      }
      state.language = selected;
      state.step = "service";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    }
    case "service": {
      const service = getServiceFromText(trimmed);
      if (!service) {
        await sendWhatsAppMessage(from, prompts.service[state.language ?? "KZ"]);
        return;
      }
      state.service = service;
      state.step = "fullName";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    }
    case "fullName":
      state.fullName = trimmed;
      state.step = "phone";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "phone":
      state.phone = trimmed;
      state.step = "city";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "city":
      state.city = trimmed;
      state.step = "documentOrRoute";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "documentOrRoute":
      state.documentOrRoute = trimmed;
      state.step = "volume";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "volume":
      state.volume = trimmed;
      state.step = "deadline";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "deadline":
      state.deadline = trimmed;
      state.step = "note";
      await sendWhatsAppMessage(from, nextStepPrompt(state));
      return;
    case "note":
      state.note = trimmed;
      state.step = "complete";
      try {
        const lead = buildLead(state);
        await appendLead(lead);
        await sendWhatsAppMessage(from, prompts.confirmation[lang](lead.id));
      } catch (error) {
        logger.error("Failed to save lead", { error });
        await sendWhatsAppMessage(
          from,
          "Техникалық қате. Кейінірек қайталап көріңіз.",
        );
      } finally {
        resetConversation(from);
      }
      return;
    default:
      resetConversation(from);
      await sendWhatsAppMessage(from, prompts.greeting[lang]);
  }
};
