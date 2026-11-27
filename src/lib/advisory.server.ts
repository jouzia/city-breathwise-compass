import { GoogleGenAI, Type } from "@google/genai/web";

import { AdvisorySchema, type Advisory, type AdvisoryInput } from "./aqi";

const GEMINI_GATEWAY_BASE_URL = "https://connector-gateway.lovable.dev/udc_google_gemini";

function createGeminiClient(connectionKey: string, lovableKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: "gateway-managed",
    httpOptions: {
      baseUrl: GEMINI_GATEWAY_BASE_URL,
      apiVersion: "v1beta",
      timeout: 25_000,
      fetch: async (input, init) => {
        const headers = new Headers(init?.headers);
        headers.delete("x-goog-api-key");
        headers.set("Authorization", `Bearer ${lovableKey}`);
        headers.set("X-Connection-Api-Key", connectionKey);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const advisoryResponseSchema = {
  type: Type.OBJECT,
  properties: {
    situationSummary: { type: Type.STRING },
    dailyRoutine: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timeWindow: { type: Type.STRING },
          actionTitle: { type: Type.STRING },
          protocol: { type: Type.STRING },
          exposureReductionPct: { type: Type.NUMBER },
        },
        required: ["timeWindow", "actionTitle", "protocol", "exposureReductionPct"],
        propertyOrdering: ["timeWindow", "actionTitle", "protocol", "exposureReductionPct"],
      },
    },
    indoorHacks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          steps: { type: Type.STRING },
          estimatedIndoorPm25Drop: { type: Type.NUMBER },
          costTier: { type: Type.STRING, enum: ["Free", "Low"] },
        },
        required: ["title", "steps", "estimatedIndoorPm25Drop", "costTier"],
        propertyOrdering: ["title", "steps", "estimatedIndoorPm25Drop", "costTier"],
      },
    },
    impactBreakdown: {
      type: Type.OBJECT,
      properties: {
        dailyPm25AvoidedUgM3: { type: Type.NUMBER },
        weeklyCo2SavedKg: { type: Type.NUMBER },
        habitImpactExplanation: { type: Type.STRING },
      },
      required: ["dailyPm25AvoidedUgM3", "weeklyCo2SavedKg", "habitImpactExplanation"],
      propertyOrdering: [
        "dailyPm25AvoidedUgM3",
        "weeklyCo2SavedKg",
        "habitImpactExplanation",
      ],
    },
  },
  required: ["situationSummary", "dailyRoutine", "indoorHacks", "impactBreakdown"],
  propertyOrdering: ["situationSummary", "dailyRoutine", "indoorHacks", "impactBreakdown"],
};

function buildPrompt(input: AdvisoryInput): string {
  return [
    "Create a practical urban air-quality plan for one household using only the supplied data.",
    "Return exactly two sentences in situationSummary, exactly four dailyRoutine actions, and exactly three indoorHacks.",
    "Explain how the current weather may affect pollutant dispersion, but never claim an inversion is confirmed unless the data proves it.",
    "Treat health guidance as general information, not medical advice. Be cautious with health claims and label every impact as an estimate.",
    "Use plain English. Do not include emojis, markdown, invented measurements, or claims that the provided readings do not support.",
    "The only allowed costTier values are Free and Low.",
    "Household data:",
    JSON.stringify(input),
  ].join("\n");
}

export async function generateGeminiAdvisory(
  input: AdvisoryInput,
  connectionKey: string,
  lovableKey: string,
): Promise<Advisory> {
  const ai = createGeminiClient(connectionKey, lovableKey);
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: buildPrompt(input),
    config: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: advisoryResponseSchema,
    },
  });

  const responseText = response.text;
  if (!responseText) throw new Error("Gemini returned an empty advisory.");
  const parsed: unknown = JSON.parse(responseText);
  return AdvisorySchema.parse(parsed);
}