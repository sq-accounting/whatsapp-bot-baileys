import dotenv from "dotenv";

dotenv.config();

const required = [
  "TOKEN",
  "PHONE_NUMBER_ID",
  "VERIFY_TOKEN",
  "SHEET_ID",
  "GOOGLE_CREDENTIALS_JSON",
] as const;

type RequiredKey = (typeof required)[number];

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(`Missing required env vars: ${missing.join(", ")}`);
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  token: process.env.TOKEN as string,
  phoneNumberId: process.env.PHONE_NUMBER_ID as string,
  verifyToken: process.env.VERIFY_TOKEN as string,
  sheetId: process.env.SHEET_ID as string,
  googleCredentialsJson: process.env.GOOGLE_CREDENTIALS_JSON as string,
};

export type { RequiredKey };
