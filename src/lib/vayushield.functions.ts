import { createServerFn } from "@tanstack/react-start";

import {
  AdvisoryInputSchema,
  buildFallbackAdvisory,
  type Advisory,
} from "./aqi";
import { generateGeminiAdvisory } from "./advisory.server";
import { getAirQualitySnapshot } from "./open-meteo.server";
import { AirQualityRequestSchema } from "./aqi";

export const getAirQuality = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AirQualityRequestSchema.parse(input))
  .handler(async ({ data }) => getAirQualitySnapshot(data.city));

export const getHouseholdAdvice = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => AdvisoryInputSchema.parse(input))
  .handler(async ({ data }): Promise<{ advisory: Advisory; source: "gemini" | "fallback" }> => {
    const connectorKey = process.env["UDC_GOOGLE_GEMINI_API_KEY"];
    const gatewayKey = process.env["LOVABLE_API_KEY"];

    if (!connectorKey || !gatewayKey) {
      return { advisory: buildFallbackAdvisory(data), source: "fallback" };
    }

    try {
      return {
        advisory: await generateGeminiAdvisory(data, connectorKey, gatewayKey),
        source: "gemini",
      };
    } catch (error) {
      console.error("Gemini advisory generation failed; using the local guide.", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
      return { advisory: buildFallbackAdvisory(data), source: "fallback" };
    }
  });