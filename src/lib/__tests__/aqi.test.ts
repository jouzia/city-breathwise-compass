import { describe, expect, it } from "vitest";

import {
  AdvisorySchema,
  CityNameSchema,
  calculateImpact,
  buildFallbackAdvisory,
  findSafestVentilationWindow,
  getAqiCategory,
  sanitizeCityName,
  type AdvisoryInput,
  type HourlyPoint,
} from "../aqi";

describe("US AQI categories", () => {
  it.each([
    [0, "good"],
    [50, "good"],
    [51, "moderate"],
    [100, "moderate"],
    [101, "sensitive"],
    [150, "sensitive"],
    [151, "unhealthy"],
    [200, "unhealthy"],
    [201, "very-unhealthy"],
    [300, "very-unhealthy"],
    [301, "hazardous"],
  ] as const)("classifies AQI %i as %s", (aqi, expected) => {
    expect(getAqiCategory(aqi).id).toBe(expected);
  });

  it("marks unavailable and non-finite readings as unknown", () => {
    expect(getAqiCategory(null).id).toBe("unknown");
    expect(getAqiCategory(Number.NaN).id).toBe("unknown");
  });
});

describe("city input sanitization", () => {
  it("strips control characters and markup before geocoding", () => {
    expect(sanitizeCityName("  New\u0000 Delhi <b>Central</b>\u0085  ")).toBe("New Delhi Central");
    const parsed = CityNameSchema.parse("<script>alert(1)</script> Delhi");
    expect(parsed).not.toMatch(/[<>]/);
    expect(parsed).toContain("Delhi");
  });

  it("rejects blank and over-100-character city names after sanitizing", () => {
    expect(CityNameSchema.safeParse(" \u0000 <b></b> ").success).toBe(false);
    expect(CityNameSchema.safeParse("A".repeat(101)).success).toBe(false);
    expect(CityNameSchema.parse("A".repeat(100))).toHaveLength(100);
  });
});

describe("safest ventilation window", () => {
  const hourly: HourlyPoint[] = [
    { time: "2026-01-01T06:00", aqi: 80, pm25: 24 },
    { time: "2026-01-01T07:00", aqi: 70, pm25: 20 },
    { time: "2026-01-01T08:00", aqi: 25, pm25: 8 },
    { time: "2026-01-01T09:00", aqi: 30, pm25: 10 },
    { time: "2026-01-01T10:00", aqi: 20, pm25: 7 },
    { time: "2026-01-01T11:00", aqi: 90, pm25: 28 },
  ];

  it("chooses the lowest contiguous three-hour block", () => {
    expect(findSafestVentilationWindow(hourly)).toEqual({
      startIndex: 2,
      endIndex: 4,
      startTime: "2026-01-01T08:00",
      endTime: "2026-01-01T10:00",
      averageAqi: 25,
    });
  });

  it("skips incomplete blocks and returns null when no AQI is available", () => {
    expect(
      findSafestVentilationWindow([
        { time: "2026-01-01T06:00", aqi: null, pm25: null },
        { time: "2026-01-01T07:00", aqi: null, pm25: null },
      ]),
    ).toBeNull();
  });
});

describe("habit impact estimates", () => {
  it("returns the defined daily PM2.5 and weekly CO2 totals for all four swaps", () => {
    expect(
      calculateImpact({
        carpoolThreeTimes: true,
        inductionKettle: true,
        noOpenBurning: true,
        offPeakAppliances: true,
      }),
    ).toMatchObject({ dailyPm25AvoidedUgM3: 2.4, weeklyCo2SavedKg: 10.5 });
  });

  it("keeps unselected habit impact at zero", () => {
    expect(
      calculateImpact({
        carpoolThreeTimes: false,
        inductionKettle: false,
        noOpenBurning: false,
        offPeakAppliances: false,
      }),
    ).toMatchObject({ dailyPm25AvoidedUgM3: 0, weeklyCo2SavedKg: 0 });
  });
});

describe("deterministic household advisory", () => {
  const input: AdvisoryInput = {
    airQuality: {
      location: { name: "New Delhi", area: "Delhi", country: "India", timezone: "Asia/Kolkata" },
      current: {
        aqi: 142,
        pm25: 54.2,
        pm10: 81,
        nitrogenDioxide: 19,
        carbonMonoxide: 420,
        ozone: 31,
      },
      hourly: [
        { time: "2026-01-01T06:00", aqi: 110, pm25: 36 },
        { time: "2026-01-01T07:00", aqi: 80, pm25: 25 },
        { time: "2026-01-01T08:00", aqi: 70, pm25: 21 },
      ],
      weather: { temperatureC: 22, relativeHumidity: 55, windSpeedKmh: 5 },
      fetchedAt: "2026-01-01T06:00:00.000Z",
    },
    commuteMode: "public-transit-metro",
    householdProfile: "children-elderly",
    homeSetup: {
      gasStoveCooking: true,
      incenseCandles: true,
      exhaustFan: true,
      airPurifier: false,
      crossVentilation: true,
    },
    habitSwaps: {
      carpoolThreeTimes: true,
      inductionKettle: false,
      noOpenBurning: true,
      offPeakAppliances: false,
    },
  };

  it("returns schema-valid guidance with four actions and three indoor ideas", () => {
    const advisory = buildFallbackAdvisory(input);
    expect(AdvisorySchema.parse(advisory)).toEqual(advisory);
    expect(advisory.dailyRoutine).toHaveLength(4);
    expect(advisory.indoorHacks).toHaveLength(3);
    expect(advisory.impactBreakdown).toMatchObject({
      dailyPm25AvoidedUgM3: 1.6,
      weeklyCo2SavedKg: 8,
    });
  });
});
