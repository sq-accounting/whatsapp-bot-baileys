import { google } from "googleapis";
import { config } from "../config";
import { logger } from "../utils/logger";

const credentials = JSON.parse(config.googleCredentialsJson);

const auth = new google.auth.GoogleAuth({
  credentials,
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const sheets = google.sheets({ version: "v4", auth });

export type LeadRecord = {
  id: string;
  createdAt: string;
  status: "New" | "In progress" | "Done";
  language: "KZ" | "RU";
  service: string;
  fullName: string;
  phone: string;
  city: string;
  documentOrRoute: string;
  volume: string;
  deadline: string;
  note: string;
};

export const appendLead = async (lead: LeadRecord) => {
  const row = [
    lead.id,
    lead.createdAt,
    lead.status,
    lead.language,
    lead.service,
    lead.fullName,
    lead.phone,
    lead.city,
    lead.documentOrRoute,
    lead.volume,
    lead.deadline,
    lead.note,
  ];

  await sheets.spreadsheets.values.append({
    spreadsheetId: config.sheetId,
    range: "Leads!A1",
    valueInputOption: "RAW",
    requestBody: {
      values: [row],
    },
  });
};

export const getStatusById = async (leadId: string) => {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: config.sheetId,
      range: "Leads!A2:C",
    });
    const rows = response.data.values ?? [];
    const match = rows.find((row) => row[0] === leadId);
    return match?.[2] as LeadRecord["status"] | undefined;
  } catch (error) {
    logger.error("Failed to read status from Google Sheets", { error });
    throw error;
  }
};
