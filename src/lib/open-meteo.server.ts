import { z } from "zod";

import {
  AirQualitySnapshotSchema,
  type AirQualitySnapshot,
  type HourlyPoint,
  findSafestVentilationWindow,
} from "./aqi";

const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_ENTRY_LIMIT = 64;

const nullableNumber = z.number().finite().nullable().optional();

const GeocodingResponseSchema = z
  .object({
    results: z
      .array(
        z
          .object({
            name: z.string(),
            latitude: z.number().finite(),
            longitude: z.number().finite(),
            country: z.string().optional(),
            admin1: z.string().optional(),
            timezone: z.string().optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

const AirResponseSchema = z
  .object({
    current: z
      .object({
        time: z.string().optional(),
        us_aqi: nullableNumber,
        pm2_5: nullableNumber,
        pm10: nullableNumber,
        nitrogen_dioxide: nullableNumber,
        carbon_monoxide: nullableNumber,
        ozone: nullableNumber,
      })
      .passthrough(),
    hourly: z
      .object({
        time: z.array(z.string()),
        us_aqi: z.array(nullableNumber),
        pm2_5: z.array(nullableNumber),
      })
      .passthrough(),
  })
  .passthrough();

const WeatherResponseSchema = z
  .object({
    current: z
      .object({
        temperature_2m: nullableNumber,
        relative_humidity_2m: nullableNumber,
        wind_speed_10m: nullableNumber,
      })
      .passthrough(),
  })
  .passthrough();

type CacheEntry = { expiresAt: number; value: AirQualitySnapshot };

const responseCache = new Map<string, CacheEntry>();
const pendingRequests = new Map<string, Promise<AirQualitySnapshot>>();

async function fetchJson<T>(url: URL, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) throw new Error("Open-Meteo did not return a reading.");
  const payload: unknown = await response.json();
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new Error("Open-Meteo returned an unexpected response.");
  return parsed.data;
}

function valueAt(values: Array<number | null | undefined>, index: number): number | null {
  return values[index] ?? null;
}

function closestHourIndex(times: string[], currentTime: string | undefined): number {
  if (!currentTime) return 0;
  const target = Date.parse(currentTime);
  if (!Number.isFinite(target)) return 0;

  let closestIndex = 0;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < times.length; index += 1) {
    const time = times[index];
    if (!time) continue;
    const timestamp = Date.parse(time);
    if (!Number.isFinite(timestamp)) continue;
    const distance = Math.abs(timestamp - target);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  }

  return closestIndex;
}

function pruneCache(now: number): void {
  for (const [key, entry] of responseCache) {
    if (entry.expiresAt <= now) responseCache.delete(key);
  }
  while (responseCache.size >= CACHE_ENTRY_LIMIT) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey === undefined) break;
    responseCache.delete(oldestKey);
  }
}

async function loadAirQuality(city: string): Promise<AirQualitySnapshot> {
  const geocodingUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geocodingUrl.searchParams.set("name", city);
  geocodingUrl.searchParams.set("count", "1");
  geocodingUrl.searchParams.set("language", "en");
  geocodingUrl.searchParams.set("format", "json");

  const geocoding = await fetchJson(geocodingUrl, GeocodingResponseSchema);
  const location = geocoding.results?.[0];
  if (!location) throw new Error("No matching city was found. Try a nearby city or add a region.");

  const airUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  airUrl.searchParams.set("latitude", String(location.latitude));
  airUrl.searchParams.set("longitude", String(location.longitude));
  airUrl.searchParams.set(
    "current",
    "us_aqi,pm2_5,pm10,nitrogen_dioxide,carbon_monoxide,ozone",
  );
  airUrl.searchParams.set("hourly", "us_aqi,pm2_5");
  airUrl.searchParams.set("forecast_days", "1");
  airUrl.searchParams.set("timezone", "auto");

  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.searchParams.set("latitude", String(location.latitude));
  weatherUrl.searchParams.set("longitude", String(location.longitude));
  weatherUrl.searchParams.set("current", "temperature_2m,relative_humidity_2m,wind_speed_10m");
  weatherUrl.searchParams.set("timezone", "auto");

  const [airResponse, weatherResponse] = await Promise.all([
    fetchJson(airUrl, AirResponseSchema),
    fetchJson(weatherUrl, WeatherResponseSchema),
  ]);

  const hourly: HourlyPoint[] = airResponse.hourly.time.slice(0, 24).map((time, index) => ({
    time,
    aqi: valueAt(airResponse.hourly.us_aqi, index),
    pm25: valueAt(airResponse.hourly.pm2_5, index),
  }));
  const currentIndex = closestHourIndex(airResponse.hourly.time, airResponse.current.time);
  const snapshot = {
    location: {
      name: location.name,
      area: location.admin1 ?? null,
      country: location.country ?? "",
      timezone: location.timezone ?? "",
    },
    current: {
      aqi: airResponse.current.us_aqi ?? valueAt(airResponse.hourly.us_aqi, currentIndex),
      pm25: airResponse.current.pm2_5 ?? valueAt(airResponse.hourly.pm2_5, currentIndex),
      pm10: airResponse.current.pm10 ?? null,
      nitrogenDioxide: airResponse.current.nitrogen_dioxide ?? null,
      carbonMonoxide: airResponse.current.carbon_monoxide ?? null,
      ozone: airResponse.current.ozone ?? null,
    },
    hourly,
    weather: {
      temperatureC: weatherResponse.current.temperature_2m ?? null,
      relativeHumidity: weatherResponse.current.relative_humidity_2m ?? null,
      windSpeedKmh: weatherResponse.current.wind_speed_10m ?? null,
    },
    fetchedAt: new Date().toISOString(),
  };

  AirQualitySnapshotSchema.parse(snapshot);
  findSafestVentilationWindow(hourly);
  return snapshot;
}

export async function getAirQualitySnapshot(city: string): Promise<AirQualitySnapshot> {
  const cacheKey = city.toLocaleLowerCase("en");
  const now = Date.now();
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.value;

  const pending = pendingRequests.get(cacheKey);
  if (pending) return pending;

  const request = loadAirQuality(city)
    .then((value) => {
      pruneCache(Date.now());
      responseCache.set(cacheKey, { value, expiresAt: Date.now() + CACHE_TTL_MS });
      return value;
    })
    .finally(() => pendingRequests.delete(cacheKey));

  pendingRequests.set(cacheKey, request);
  return request;
}