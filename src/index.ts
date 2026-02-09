import express from "express";
import { config } from "./config";
import { handleMessage } from "./services/conversation";
import { logger } from "./utils/logger";

const app = express();

app.use(express.json());

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === config.verifyToken) {
    logger.info("Webhook verified");
    res.status(200).send(challenge);
    return;
  }

  logger.error("Webhook verification failed");
  res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body?.entry?.[0]?.changes?.[0]?.value;
    const messages = entry?.messages;
    if (!messages || messages.length === 0) {
      res.sendStatus(200);
      return;
    }

    const message = messages[0];
    const from = message.from as string | undefined;
    const text = message.text?.body as string | undefined;

    if (!from || !text) {
      res.sendStatus(200);
      return;
    }

    await handleMessage(from, text);
    res.sendStatus(200);
  } catch (error) {
    logger.error("Webhook processing failed", { error });
    res.sendStatus(500);
  }
});

app.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(config.port, () => {
  logger.info(`Server running on port ${config.port}`);
});
