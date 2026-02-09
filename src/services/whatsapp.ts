import axios from "axios";
import { config } from "../config";
import { logger } from "../utils/logger";

type WhatsAppTextMessage = {
  messaging_product: "whatsapp";
  to: string;
  type: "text";
  text: {
    body: string;
  };
};

export const sendWhatsAppMessage = async (to: string, body: string) => {
  const payload: WhatsAppTextMessage = {
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body },
  };

  try {
    await axios.post(
      `https://graph.facebook.com/v18.0/${config.phoneNumberId}/messages`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${config.token}`,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    logger.error("Failed to send WhatsApp message", { error });
    throw error;
  }
};
