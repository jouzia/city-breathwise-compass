import { z } from "zod";

export const MAX_CITY_LENGTH = 100;

export const COMMUTE_MODES = [
  "private-car-bike",
  "public-transit-metro",
  "walking-cycling",
  "work-from-home",
] as const;

export const HOUSEHOLD_PROFILES = [
  "standard-adult",
  "children-elderly",
  "respiratory-sensitivity",
] as const;

export const HomeSetupSchema = z
  .object({
    gasStoveCooking: z.boolean(),
    incenseCandles: z.boolean(),
    exhaustFan: z.boolean(),
    airPurifier: z.boolean(),
    crossVentilation: z.boolean(),
  })
  .strict();

export const HabitSwapsSchema = z
  .object({
    carpoolThreeTimes: z.boolean(),
    inductionKettle: z.boolean(),
    noOpenBurning: z.boolean(),
    offPeakAppliances: z.boolean(),
  })
  .strict();

export const CommuteModeSchema = z.enum(COMMUTE_MODES);
export const HouseholdProfileSchema = z.enum(HOUSEHOLD_PROFILES);

export function sanitizeCityName(value: string): string {
  return value
    .replace(/\p{Cc}/gu, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const CityNameSchema = z
  .string()
  .transform(sanitizeCityName)
  .pipe(z.string().min(1).max(MAX_CITY_LENGTH));

export const AirQualityRequestSchema = z.object({ city: CityNameSchema }).strict();

const metricSchema = z.number().finite().min(0).nullable();
const aqiSchema = z.number().finite().min(0).max(1000).nullable();

export const HourlyPointSchema = z
  .object({
    time: z.string().max(40),
    aqi: aqiSchema,
    pm25: metricSchema,
  })
  .strict();

export const AirQualitySnapshotSchema = z
  .object({
    location: z
      .object({
        name: z.string().min(1).max(MAX_CITY_LENGTH),
        area: z.string().max(120).nullable(),
        country: z.string().max(120),
        timezone: z.string().max(80),
      })
      .strict(),
    current: z
      .object({
        aqi: aqiSchema,
        pm25: metricSchema,
        pm10: metricSchema,
        nitrogenDioxide: metricSchema,
        carbonMonoxide: metricSchema,
        ozone: metricSchema,
      })
      .strict(),
    hourly: z.array(HourlyPointSchema).max(48),
    weather: z
      .object({
        temperatureC: z.number().finite().nullable(),
        relativeHumidity: z.number().finite().min(0).max(100).nullable(),
        windSpeedKmh: z.number().finite().min(0).nullable(),
      })
      .strict(),
    fetchedAt: z.string().max(40),
  })
  .strict();

export const AdvisoryInputSchema = z
  .object({
    airQuality: AirQualitySnapshotSchema,
    commuteMode: CommuteModeSchema,
    householdProfile: HouseholdProfileSchema,
    homeSetup: HomeSetupSchema,
    habitSwaps: HabitSwapsSchema,
  })
  .strict();

const RoutineActionSchema = z
  .object({
    timeWindow: z.string().min(1).max(80),
    actionTitle: z.string().min(1).max(120),
    protocol: z.string().min(1).max(600),
    exposureReductionPct: z.number().finite().min(0).max(100),
  })
  .strict();

const IndoorHackSchema = z
  .object({
    title: z.string().min(1).max(120),
    steps: z.string().min(1).max(600),
    estimatedIndoorPm25Drop: z.number().finite().min(0).max(100),
    costTier: z.enum(["Free", "Low"]),
  })
  .strict();

export const AdvisorySchema = z
  .object({
    situationSummary: z.string().min(1).max(1200),
    dailyRoutine: z.array(RoutineActionSchema).length(4),
    indoorHacks: z.array(IndoorHackSchema).length(3),
    impactBreakdown: z
      .object({
        dailyPm25AvoidedUgM3: z.number().finite().min(0).max(100),
        weeklyCo2SavedKg: z.number().finite().min(0).max(1000),
        habitImpactExplanation: z.string().min(1).max(500),
      })
      .strict(),
  })
  .strict();

export type CommuteMode = z.infer<typeof CommuteModeSchema>;
export type HouseholdProfile = z.infer<typeof HouseholdProfileSchema>;
export type HomeSetup = z.infer<typeof HomeSetupSchema>;
export type HabitSwaps = z.infer<typeof HabitSwapsSchema>;
export type HourlyPoint = z.infer<typeof HourlyPointSchema>;
export type AirQualitySnapshot = z.infer<typeof AirQualitySnapshotSchema>;
export type AdvisoryInput = z.infer<typeof AdvisoryInputSchema>;
export type Advisory = z.infer<typeof AdvisorySchema>;

export type AqiCategory = {
  id: "good" | "moderate" | "sensitive" | "unhealthy" | "very-unhealthy" | "hazardous" | "unknown";
  label: string;
  guidance: string;
  range: string;
};

export function getAqiCategory(aqi: number | null): AqiCategory {
  if (aqi === null || !Number.isFinite(aqi)) {
    return {
      id: "unknown",
      label: "Awaiting reading",
      guidance: "Air-quality data is not available yet.",
      range: "—",
    };
  }
  if (aqi <= 50) {
    return {
      id: "good",
      label: "Good",
      guidance: "Air quality is satisfactory; outdoor activity is generally suitable.",
      range: "0–50",
    };
  }
  if (aqi <= 100) {
    return {
      id: "moderate",
      label: "Moderate",
      guidance: "Most people can continue as usual; sensitive people may prefer lighter activity.",
      range: "51–100",
    };
  }
  if (aqi <= 150) {
    return {
      id: "sensitive",
      label: "Unhealthy for Sensitive Groups",
      guidance:
        "Children, older adults, and people with respiratory conditions should reduce prolonged exertion outdoors.",
      range: "101–150",
    };
  }
  if (aqi <= 200) {
    return {
      id: "unhealthy",
      label: "Unhealthy",
      guidance: "Reduce prolonged outdoor exertion and keep indoor air as clean as practical.",
      range: "151–200",
    };
  }
  if (aqi <= 300) {
    return {
      id: "very-unhealthy",
      label: "Very Unhealthy",
      guidance: "Avoid strenuous outdoor activity and follow local public-health guidance.",
      range: "201–300",
    };
  }
  return {
    id: "hazardous",
    label: "Hazardous",
    guidance: "Stay indoors where possible and follow local emergency health guidance.",
    range: "301+",
  };
}

export type VentilationWindow = {
  startIndex: number;
  endIndex: number;
  startTime: string;
  endTime: string;
  averageAqi: number;
};

export function findSafestVentilationWindow(hourly: HourlyPoint[]): VentilationWindow | null {
  for (let size = Math.min(3, hourly.length); size > 0; size -= 1) {
    let best: VentilationWindow | null = null;

    for (let startIndex = 0; startIndex + size <= hourly.length; startIndex += 1) {
      const points = hourly.slice(startIndex, startIndex + size);
      if (points.length !== size || points.some((point) => point.aqi === null)) continue;

      const firstPoint = points[0];
      const lastPoint = points[points.length - 1];
      if (!firstPoint || !lastPoint) continue;

      const averageAqi =
        points.reduce((total, point) => total + (point.aqi ?? 0), 0) / points.length;
      if (!best || averageAqi < best.averageAqi) {
        best = {
          startIndex,
          endIndex: startIndex + size - 1,
          startTime: firstPoint.time,
          endTime: lastPoint.time,
          averageAqi,
        };
      }
    }

    if (best) return best;
  }

  return null;
}

export function calculateImpact(habits: HabitSwaps) {
  const dailyPm25AvoidedUgM3 =
    (habits.carpoolThreeTimes ? 0.4 : 0) +
    (habits.inductionKettle ? 0.6 : 0) +
    (habits.noOpenBurning ? 1.2 : 0) +
    (habits.offPeakAppliances ? 0.2 : 0);
  const weeklyCo2SavedKg =
    (habits.carpoolThreeTimes ? 7.5 : 0) +
    (habits.inductionKettle ? 1.4 : 0) +
    (habits.noOpenBurning ? 0.5 : 0) +
    (habits.offPeakAppliances ? 1.1 : 0);
  const selectedCount = Object.values(habits).filter(Boolean).length;

  return {
    dailyPm25AvoidedUgM3: Number(dailyPm25AvoidedUgM3.toFixed(1)),
    weeklyCo2SavedKg: Number(weeklyCo2SavedKg.toFixed(1)),
    habitImpactExplanation:
      selectedCount === 0
        ? "Choose a habit swap to see its estimated household and weekly travel impact."
        : "Planning estimates reflect the selected swaps; actual savings vary with household use, travel distance, and local energy sources.",
  };
}

function safeTimeLabel(value: string): string {
  const timePart = value.split("T")[1];
  return timePart?.slice(0, 5) ?? value;
}

function householdGuidance(profile: HouseholdProfile): string {
  if (profile === "children-elderly")
    return "children and older adults should limit time near busy roads";
  if (profile === "respiratory-sensitivity")
    return "people with respiratory sensitivity should avoid prolonged outdoor exertion";
  return "everyone should keep longer outdoor exertion flexible";
}

function makeIndoorHacks(setup: HomeSetup): Advisory["indoorHacks"] {
  const options: Advisory["indoorHacks"] = [];

  if (setup.gasStoveCooking) {
    options.push({
      title: "Clear cooking emissions at the source",
      steps: setup.exhaustFan
        ? "Run the exhaust fan during cooking and for 10 minutes afterward; keep the kitchen door closed while it clears."
        : "Use the rear burners when possible, keep cooking sessions short, and open a kitchen window only when outdoor AQI is lower.",
      estimatedIndoorPm25Drop: 8,
      costTier: "Free",
    });
  }
  if (setup.incenseCandles) {
    options.push({
      title: "Pause indoor smoke sources",
      steps:
        "Skip incense, candles, and diyas when outdoor air is poor; choose a flameless alternative until ventilation conditions improve.",
      estimatedIndoorPm25Drop: 7,
      costTier: "Free",
    });
  }
  if (setup.airPurifier) {
    options.push({
      title: "Keep the filter path sealed",
      steps:
        "Check that the filter sits flush with no visible gaps, run the purifier in the occupied room, and replace filters on schedule.",
      estimatedIndoorPm25Drop: 12,
      costTier: "Low",
    });
  }
  if (setup.exhaustFan && !setup.gasStoveCooking) {
    options.push({
      title: "Use extraction after steamy tasks",
      steps:
        "Run the exhaust fan during showers and other moisture-heavy tasks to move indoor air outside without stirring settled dust.",
      estimatedIndoorPm25Drop: 3,
      costTier: "Free",
    });
  }
  if (setup.crossVentilation) {
    options.push({
      title: "Ventilate during the cleanest hours",
      steps:
        "Use the lowest-AQI forecast window for a brief cross-breeze, but keep windows closed if that window is still unhealthy.",
      estimatedIndoorPm25Drop: 5,
      costTier: "Free",
    });
  }

  const generalOptions: Advisory["indoorHacks"] = [
    {
      title: "Keep dust from becoming airborne",
      steps:
        "Wipe hard surfaces with a damp cloth and use a damp mop instead of dry sweeping during high-pollution periods.",
      estimatedIndoorPm25Drop: 4,
      costTier: "Free",
    },
    {
      title: "Create one cleaner room",
      steps:
        "Choose a room where the household spends the most time, close its door during outdoor peaks, and keep the floor clear of dust.",
      estimatedIndoorPm25Drop: 4,
      costTier: "Free",
    },
    {
      title: "Time fresh air carefully",
      steps:
        "Check the hourly trend before opening windows; close them again as the AQI rises or traffic increases nearby.",
      estimatedIndoorPm25Drop: 3,
      costTier: "Free",
    },
  ];

  for (const general of generalOptions) {
    if (options.length >= 3) break;
    options.push(general);
  }

  return options.slice(0, 3);
}

export function buildFallbackAdvisory(input: AdvisoryInput): Advisory {
  const { airQuality, commuteMode, householdProfile, homeSetup, habitSwaps } = input;
  const aqi = airQuality.current.aqi;
  const category = getAqiCategory(aqi);
  const wind = airQuality.weather.windSpeedKmh;
  const firstSentence =
    wind !== null && wind <= 8
      ? `Local winds are light at ${Math.round(wind)} km/h, which can slow pollutant dispersion; these readings cannot confirm a temperature inversion.`
      : `Current outdoor readings are ${category.label.toLowerCase()}, and the available weather data cannot confirm a temperature inversion.`;
  const aqiPhrase =
    aqi === null ? "no current AQI reading" : `a current US AQI of ${Math.round(aqi)}`;
  const secondSentence = `With ${aqiPhrase}, ${householdGuidance(householdProfile)} and use the lower-exposure hours for essential outdoor tasks.`;
  const safeWindow = findSafestVentilationWindow(airQuality.hourly);
  const safeWindowLabel = safeWindow
    ? `${safeTimeLabel(safeWindow.startTime)}–${safeTimeLabel(safeWindow.endTime)}`
    : "the next lower-reading hour";
  const ventilationIsClean = safeWindow !== null && safeWindow.averageAqi <= 50;
  const commuteAction =
    commuteMode === "work-from-home"
      ? "Keep outdoor errands flexible and combine essential trips."
      : commuteMode === "walking-cycling"
        ? "Choose a route away from traffic and shorten the trip if symptoms begin."
        : commuteMode === "public-transit-metro"
          ? "Wait away from road lanes and station idling zones where practical."
          : "Keep cabin windows closed near congested roads and avoid long idling periods.";

  return {
    situationSummary: `${firstSentence} ${secondSentence}`,
    dailyRoutine: [
      {
        timeWindow: "Morning commute",
        actionTitle: "Lower your route exposure",
        protocol: commuteAction,
        exposureReductionPct: 18,
      },
      {
        timeWindow: safeWindowLabel,
        actionTitle: ventilationIsClean
          ? "Air out one room briefly"
          : "Keep outside air at the boundary",
        protocol: ventilationIsClean
          ? "Open opposite windows for 10 minutes, then close them before readings rise."
          : "The least-polluted forecast window remains above the clean-air band; keep windows closed and use filtration if available.",
        exposureReductionPct: ventilationIsClean ? 22 : 12,
      },
      {
        timeWindow: "Afternoon peak",
        actionTitle: "Move exertion indoors",
        protocol:
          "Reschedule outdoor exercise and use a cleaner room during the highest forecast readings.",
        exposureReductionPct: 24,
      },
      {
        timeWindow: "Evening cooking",
        actionTitle: "Keep indoor emissions low",
        protocol: homeSetup.gasStoveCooking
          ? "Use the exhaust fan while cooking when available and avoid extra smoke sources."
          : "Keep incense and candles off during polluted periods; damp-wipe surfaces instead of dry sweeping.",
        exposureReductionPct: 16,
      },
    ],
    indoorHacks: makeIndoorHacks(homeSetup),
    impactBreakdown: calculateImpact(habitSwaps),
  };
}
