import { useServerFn } from "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AlertCircle,
  Check,
  Clock3,
  CloudSun,
  Droplets,
  Gauge,
  House,
  Leaf,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wind,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  AdvisorySchema,
  AirQualityRequestSchema,
  CityNameSchema,
  CommuteModeSchema,
  HouseholdProfileSchema,
  MAX_CITY_LENGTH,
  calculateImpact,
  findSafestVentilationWindow,
  getAqiCategory,
  type Advisory,
  type AirQualitySnapshot,
  type CommuteMode,
  type HabitSwaps,
  type HomeSetup,
  type HouseholdProfile,
} from "@/lib/aqi";
import { getAirQuality, getHouseholdAdvice } from "@/lib/vayushield.functions";

const DEFAULT_CITY = "New Delhi";

const commuteOptions: Array<{ value: CommuteMode; label: string }> = [
  { value: "private-car-bike", label: "Private car or bike" },
  { value: "public-transit-metro", label: "Public transit or metro" },
  { value: "walking-cycling", label: "Walking or cycling" },
  { value: "work-from-home", label: "Work from home" },
];

const householdOptions: Array<{ value: HouseholdProfile; label: string }> = [
  { value: "standard-adult", label: "Standard adult household" },
  { value: "children-elderly", label: "Children or older adults at home" },
  { value: "respiratory-sensitivity", label: "Respiratory sensitivity" },
];

const homeSetupOptions: Array<{ key: keyof HomeSetup; label: string }> = [
  { key: "gasStoveCooking", label: "Gas stove cooking" },
  { key: "incenseCandles", label: "Incense, diyas or candles" },
  { key: "exhaustFan", label: "Exhaust fan available" },
  { key: "airPurifier", label: "Air purifier or box-fan filter" },
  { key: "crossVentilation", label: "Cross-ventilation windows" },
];

const habitOptions: Array<{ key: keyof HabitSwaps; label: string }> = [
  { key: "carpoolThreeTimes", label: "Carpool three times a week" },
  { key: "inductionKettle", label: "Switch to an induction kettle" },
  { key: "noOpenBurning", label: "Avoid open-air leaf or waste burning" },
  { key: "offPeakAppliances", label: "Shift heavy appliances off-peak" },
];

export const Route = createFileRoute("/")({
  loader: async () => {
    try {
      const initialSnapshot = await getAirQuality({ data: { city: DEFAULT_CITY } });
      return { initialSnapshot, initialError: null as string | null };
    } catch {
      return {
        initialSnapshot: null,
        initialError: "Live readings are unavailable right now. Try loading a city again.",
      };
    }
  },
  head: () => ({
    meta: [
      { title: "VayuShield — Urban Air Quality Assistant" },
      {
        name: "description",
        content:
          "Live city air-quality readings, hourly ventilation windows, and practical household guidance for cleaner air.",
      },
      { property: "og:title", content: "VayuShield — Urban Air Quality Assistant" },
      {
        property: "og:description",
        content:
          "Track local air quality and build a practical household plan around current readings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VayuShieldDashboard,
});

function VayuShieldDashboard() {
  const { initialSnapshot, initialError } = Route.useLoaderData();
  const loadAirQuality = useServerFn(getAirQuality);
  const loadAdvice = useServerFn(getHouseholdAdvice);
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(initialSnapshot);
  const [cityInput, setCityInput] = useState(initialSnapshot?.location.name ?? DEFAULT_CITY);
  const [airError, setAirError] = useState<string | null>(initialError);
  const [isLoadingAir, setIsLoadingAir] = useState(false);
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);
  const [adviceError, setAdviceError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<Advisory | null>(null);
  const [adviceSource, setAdviceSource] = useState<"gemini" | "fallback" | null>(null);
  const [commuteMode, setCommuteMode] = useState<CommuteMode>("public-transit-metro");
  const [householdProfile, setHouseholdProfile] = useState<HouseholdProfile>("standard-adult");
  const [homeSetup, setHomeSetup] = useState<HomeSetup>({
    gasStoveCooking: true,
    incenseCandles: true,
    exhaustFan: true,
    airPurifier: false,
    crossVentilation: true,
  });
  const [habitSwaps, setHabitSwaps] = useState<HabitSwaps>({
    carpoolThreeTimes: false,
    inductionKettle: false,
    noOpenBurning: false,
    offPeakAppliances: false,
  });

  const category = getAqiCategory(snapshot?.current.aqi ?? null);
  const safeWindow = snapshot ? findSafestVentilationWindow(snapshot.hourly) : null;
  const impact = calculateImpact(habitSwaps);
  const peakPoint = snapshot?.hourly.reduce<AirQualitySnapshot["hourly"][number] | null>(
    (peak, point) =>
      point.aqi !== null && (peak === null || point.aqi > (peak.aqi ?? -1)) ? point : peak,
    null,
  );
  const maxHourlyAqi = Math.max(100, ...(snapshot?.hourly.map((point) => point.aqi ?? 0) ?? []));

  async function loadCity(city: string) {
    setIsLoadingAir(true);
    setAirError(null);
    setAdvice(null);
    setAdviceSource(null);
    setAdviceError(null);
    try {
      const request = AirQualityRequestSchema.parse({ city });
      const nextSnapshot = await loadAirQuality({ data: request });
      setSnapshot(nextSnapshot);
      setCityInput(nextSnapshot.location.name);
    } catch {
      setAirError("We couldn't load that city's readings. Check the name and try again.");
    } finally {
      setIsLoadingAir(false);
    }
  }

  async function handleCitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedCity = CityNameSchema.safeParse(cityInput);
    if (!parsedCity.success) {
      setAirError("Enter a city name up to 100 characters long.");
      return;
    }
    await loadCity(parsedCity.data);
  }

  async function handleAdviceRequest() {
    if (!snapshot) {
      setAdviceError("Load a city's air-quality readings before requesting a household plan.");
      return;
    }

    setIsLoadingAdvice(true);
    setAdviceError(null);
    try {
      const response = await loadAdvice({
        data: { airQuality: snapshot, commuteMode, householdProfile, homeSetup, habitSwaps },
      });
      const validated = AdvisorySchema.parse(response.advisory);
      setAdvice(validated);
      setAdviceSource(response.source);
    } catch {
      setAdviceError("The household plan couldn't be prepared. Please try again.");
    } finally {
      setIsLoadingAdvice(false);
    }
  }

  function updateHomeSetup(key: keyof HomeSetup, checked: boolean) {
    setHomeSetup((current) => ({ ...current, [key]: checked }));
  }

  function updateHabit(key: keyof HabitSwaps, checked: boolean) {
    setHabitSwaps((current) => ({ ...current, [key]: checked }));
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="grid-texture pointer-events-none absolute inset-x-0 top-0 h-96"
      />
      <div className="relative mx-auto max-w-[1440px] px-4 pb-16 sm:px-7 lg:px-10">
        <header className="flex min-h-[76px] items-center justify-between gap-5 border-b border-border">
          <a
            href="#top"
            className="flex min-w-0 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="VayuShield dashboard home"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
              <ShieldCheck aria-hidden="true" className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-display text-lg font-semibold leading-tight">
                VayuShield
              </span>
              <span className="block text-xs text-muted-foreground">
                Urban air quality assistant
              </span>
            </span>
          </a>
          <nav
            aria-label="Dashboard sections"
            className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
          >
            <a
              className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#outlook"
            >
              Outlook
            </a>
            <a
              className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#household"
            >
              Household
            </a>
            <a
              className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              href="#advice"
            >
              Daily plan
            </a>
          </nav>
          <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
            <span className="live-pulse size-2 rounded-full bg-primary" aria-hidden="true" />
            <span>Live monitor</span>
          </div>
        </header>

        <section
          id="top"
          aria-labelledby="page-title"
          className="flex flex-col gap-5 py-7 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase text-primary">
              <Activity aria-hidden="true" className="size-4" /> City air intelligence
            </p>
            <h1
              id="page-title"
              className="font-display text-3xl font-semibold leading-tight sm:text-4xl"
            >
              Your air, understood.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Live outdoor conditions, a safer window to breathe, and a plan shaped around your
              home.
            </p>
          </div>
          <form
            onSubmit={handleCitySubmit}
            className="flex w-full max-w-xl flex-col gap-2 sm:flex-row"
            aria-label="Search city air quality"
          >
            <label htmlFor="city-search" className="sr-only">
              City name
            </label>
            <div className="relative min-w-0 flex-1">
              <MapPin
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="city-search"
                aria-label="City name"
                autoComplete="off"
                maxLength={MAX_CITY_LENGTH}
                onChange={(event) => setCityInput(event.target.value)}
                placeholder="Search a city"
                value={cityInput}
                className="h-11 pl-9"
              />
            </div>
            <Button
              type="submit"
              disabled={isLoadingAir}
              className="min-h-11 px-5"
              aria-label="Search for city air quality"
            >
              {isLoadingAir ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Search aria-hidden="true" className="size-4" />
              )}
              <span>{isLoadingAir ? "Loading" : "Search"}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isLoadingAir}
              onClick={() => {
                setCityInput(DEFAULT_CITY);
                void loadCity(DEFAULT_CITY);
              }}
              className="min-h-11 whitespace-nowrap"
              aria-label="Load sample city New Delhi"
            >
              Sample city
            </Button>
          </form>
        </section>

        {airError ? (
          <div
            role="alert"
            aria-live="polite"
            className="mb-5 flex items-start gap-3 rounded-md border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-foreground"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
            <span>{airError}</span>
          </div>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <section
            aria-labelledby="telemetry-title"
            aria-live="polite"
            aria-atomic="true"
            className="telemetry-panel glass-panel rounded-md p-5 sm:p-7"
            data-tone={category.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  Current conditions
                </p>
                <h2
                  id="telemetry-title"
                  className="mt-1 flex items-center gap-2 font-display text-xl font-semibold"
                >
                  {snapshot ? snapshot.location.name : cityInput || "City readings"}
                  {snapshot ? (
                    <Check aria-label="Live reading loaded" className="size-4 text-primary" />
                  ) : null}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {snapshot
                    ? [snapshot.location.area, snapshot.location.country].filter(Boolean).join(", ")
                    : "Waiting for a live reading"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-h-11 min-w-11"
                onClick={() => void loadCity(snapshot?.location.name ?? cityInput)}
                disabled={isLoadingAir}
                aria-label="Refresh current air-quality readings"
                title="Refresh readings"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={isLoadingAir ? "size-4 animate-spin" : "size-4"}
                />
              </Button>
            </div>
            <div className="mt-7 grid gap-6 sm:grid-cols-[minmax(190px,0.8fr)_1.2fr] sm:items-center">
              <div className="flex items-center gap-5">
                <div className="min-w-[108px]">
                  <p className="text-xs font-medium uppercase text-muted-foreground">US AQI</p>
                  <p
                    className="aqi-meter mt-1 font-display text-6xl font-semibold leading-none tabular-nums"
                    aria-label={
                      snapshot?.current.aqi == null
                        ? "AQI unavailable"
                        : `AQI ${Math.round(snapshot.current.aqi)}`
                    }
                  >
                    {snapshot?.current.aqi == null ? "—" : Math.round(snapshot.current.aqi)}
                  </p>
                </div>
                <div>
                  <p className="aqi-tone-label text-lg font-semibold">{category.label}</p>
                  <p className="mt-1 max-w-xs text-sm leading-5 text-muted-foreground">
                    {category.guidance}
                  </p>
                </div>
              </div>
              <div className="border-t border-border pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>Air quality index</span>
                  <span>0–500+</span>
                </div>
                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                  role="meter"
                  aria-label="Current AQI scale"
                  aria-valuemin={0}
                  aria-valuemax={500}
                  aria-valuenow={
                    snapshot?.current.aqi == null
                      ? 0
                      : Math.min(500, Math.round(snapshot.current.aqi))
                  }
                  aria-valuetext={`${category.label}${snapshot?.current.aqi == null ? "" : `, ${Math.round(snapshot.current.aqi)} AQI`}`}
                >
                  <div
                    className="aqi-bar h-full rounded-full transition-[width] duration-700"
                    data-tone={category.id}
                    style={{
                      width: `${snapshot?.current.aqi == null ? 0 : Math.max(2, Math.min(100, (snapshot.current.aqi / 500) * 100))}%`,
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                  <span>Cleaner air</span>
                  <span>Higher exposure</span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Clock3 aria-hidden="true" className="size-3.5" />{" "}
                    {snapshot ? `Updated ${formatTime(snapshot.fetchedAt)}` : "No reading yet"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck aria-hidden="true" className="size-3.5" /> General guidance, not
                    medical advice
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section aria-labelledby="readings-title" className="glass-panel rounded-md p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">At a glance</p>
                <h2 id="readings-title" className="mt-1 font-display text-xl font-semibold">
                  Pollutants & weather
                </h2>
              </div>
              <CloudSun aria-hidden="true" className="size-5 text-primary" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4">
              <Metric
                label="PM2.5"
                value={snapshot?.current.pm25 ?? null}
                unit="µg/m³"
                icon={<Activity aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="PM10"
                value={snapshot?.current.pm10 ?? null}
                unit="µg/m³"
                icon={<Wind aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Nitrogen dioxide"
                value={snapshot?.current.nitrogenDioxide ?? null}
                unit="µg/m³"
                icon={<Activity aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Carbon monoxide"
                value={snapshot?.current.carbonMonoxide ?? null}
                unit="µg/m³"
                icon={<Activity aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Ozone"
                value={snapshot?.current.ozone ?? null}
                unit="µg/m³"
                icon={<Droplets aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Temperature"
                value={snapshot?.weather.temperatureC ?? null}
                unit="°C"
                icon={<Thermometer aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Wind speed"
                value={snapshot?.weather.windSpeedKmh ?? null}
                unit="km/h"
                icon={<Wind aria-hidden="true" className="size-4" />}
              />
              <Metric
                label="Humidity"
                value={snapshot?.weather.relativeHumidity ?? null}
                unit="%"
                icon={<Droplets aria-hidden="true" className="size-4" />}
              />
            </div>
          </section>
        </div>

        <section
          id="outlook"
          aria-labelledby="outlook-title"
          className="glass-panel mt-4 rounded-md p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase text-muted-foreground">
                Plan your fresh-air window
              </p>
              <h2 id="outlook-title" className="mt-1 font-display text-xl font-semibold">
                24-hour AQI outlook
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Hourly US AQI forecast for {snapshot?.location.name ?? "your selected city"}.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-2 rounded-sm border border-primary/25 bg-primary/10 px-3 py-2 text-foreground">
                <span className="size-2 rounded-full bg-primary" aria-hidden="true" /> Safest window{" "}
                <strong className="font-semibold">
                  {safeWindow
                    ? `${formatHour(safeWindow.startTime)}–${formatHour(safeWindow.endTime)}`
                    : "Unavailable"}
                </strong>
              </span>
              <span className="inline-flex items-center gap-2 rounded-sm border border-border bg-background/40 px-3 py-2 text-muted-foreground">
                <span className="size-2 rounded-full bg-aqi-unhealthy" aria-hidden="true" /> Peak{" "}
                <strong className="font-semibold text-foreground">
                  {peakPoint
                    ? `${formatHour(peakPoint.time)} · ${Math.round(peakPoint.aqi ?? 0)}`
                    : "—"}
                </strong>
              </span>
            </div>
          </div>
          <div className="mt-7">
            {snapshot?.hourly.length ? (
              <ol
                aria-label="Hourly AQI forecast values"
                className="grid grid-cols-12 gap-x-1.5 gap-y-3 sm:grid-cols-[repeat(24,minmax(0,1fr))]"
              >
                {snapshot.hourly.map((point, index) => {
                  const hour = formatHour(point.time);
                  const tone = getAqiCategory(point.aqi).id;
                  const inSafeWindow =
                    safeWindow !== null &&
                    index >= safeWindow.startIndex &&
                    index <= safeWindow.endIndex;
                  const height =
                    point.aqi === null
                      ? 5
                      : Math.max(8, Math.min(100, (point.aqi / maxHourlyAqi) * 100));
                  return (
                    <li
                      key={`${point.time}-${index}`}
                      className="flex min-w-0 flex-col items-center gap-2"
                      aria-label={`${hour}: ${point.aqi === null ? "AQI unavailable" : `AQI ${Math.round(point.aqi)}`}${inSafeWindow ? ", within the safest ventilation window" : ""}`}
                    >
                      <div className="flex h-28 w-full items-end justify-center rounded-t-sm border-b border-border bg-muted/35 px-0.5">
                        <div
                          className="aqi-bar w-full max-w-3 rounded-t-sm transition-[height] duration-500"
                          data-tone={tone}
                          style={{ height: `${height}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] tabular-nums ${inSafeWindow ? "font-semibold text-primary" : "text-muted-foreground"}`}
                      >
                        {index % 4 === 0 || inSafeWindow ? hour : ""}
                      </span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="flex h-32 items-center justify-center rounded-sm border border-dashed border-border text-sm text-muted-foreground">
                Hourly readings will appear when a city is loaded.
              </div>
            )}
          </div>
          <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Wind aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              {safeWindow
                ? safeWindow.averageAqi <= 50
                  ? "The selected window is in the good AQI band; open windows briefly if outdoor conditions remain comfortable."
                  : "This is the lowest-reading window, but it remains above the good band. Keep windows closed and use filtration if available."
                : "A ventilation window needs hourly AQI readings to be available."}
            </p>
            {safeWindow ? (
              <span className="shrink-0 text-xs text-muted-foreground">
                Window average: {Math.round(safeWindow.averageAqi)} AQI
              </span>
            ) : null}
          </div>
        </section>

        <div id="household" className="mt-4 grid gap-4 lg:grid-cols-[1fr_0.86fr]">
          <section aria-labelledby="household-title" className="glass-panel rounded-md p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  Personalize your plan
                </p>
                <h2 id="household-title" className="mt-1 font-display text-xl font-semibold">
                  Your household
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Shape advice around your daily routine and indoor setup.
                </p>
              </div>
              <House aria-hidden="true" className="size-5 shrink-0 text-primary" />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="commute-mode" className="text-xs text-muted-foreground">
                  Commute mode
                </Label>
                <Select
                  value={commuteMode}
                  onValueChange={(value) => setCommuteMode(CommuteModeSchema.parse(value))}
                >
                  <SelectTrigger id="commute-mode" aria-label="Commute mode" className="h-11">
                    <SelectValue>
                      {commuteOptions.find((option) => option.value === commuteMode)?.label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {commuteOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="household-profile" className="text-xs text-muted-foreground">
                  Household profile
                </Label>
                <Select
                  value={householdProfile}
                  onValueChange={(value) =>
                    setHouseholdProfile(HouseholdProfileSchema.parse(value))
                  }
                >
                  <SelectTrigger
                    id="household-profile"
                    aria-label="Household profile"
                    className="h-11"
                  >
                    <SelectValue>
                      {householdOptions.find((option) => option.value === householdProfile)?.label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {householdOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <fieldset className="mt-6">
              <legend className="text-sm font-semibold">Indoor setup</legend>
              <div className="mt-2 divide-y divide-border">
                {homeSetupOptions.map(({ key, label }) => {
                  const id = `home-${key}`;
                  return (
                    <div
                      key={key}
                      className="flex min-h-12 items-center justify-between gap-4 py-2"
                    >
                      <Label htmlFor={id} className="cursor-pointer text-sm text-muted-foreground">
                        {label}
                      </Label>
                      <Switch
                        id={id}
                        checked={homeSetup[key]}
                        onCheckedChange={(checked) => updateHomeSetup(key, checked)}
                        aria-label={label}
                      />
                    </div>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section aria-labelledby="impact-title" className="glass-panel rounded-md p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  What-if simulator
                </p>
                <h2 id="impact-title" className="mt-1 font-display text-xl font-semibold">
                  Small swaps, real momentum
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Select habits to estimate your household impact.
                </p>
              </div>
              <Leaf aria-hidden="true" className="size-5 shrink-0 text-primary" />
            </div>
            <fieldset className="mt-4">
              <legend className="sr-only">Habit swaps</legend>
              <div className="divide-y divide-border">
                {habitOptions.map(({ key, label }) => {
                  const id = `habit-${key}`;
                  return (
                    <div key={key} className="flex min-h-12 items-center gap-3 py-2">
                      <Checkbox
                        id={id}
                        checked={habitSwaps[key]}
                        onCheckedChange={(checked) => updateHabit(key, Boolean(checked))}
                        aria-label={label}
                      />
                      <Label htmlFor={id} className="cursor-pointer text-sm text-muted-foreground">
                        {label}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </fieldset>
            <div
              aria-live="polite"
              aria-atomic="true"
              className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-5"
            >
              <div className="border-l-2 border-primary/60 pl-3">
                <p className="text-xs text-muted-foreground">Estimated daily PM2.5 avoided</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {impact.dailyPm25AvoidedUgM3.toFixed(1)}{" "}
                  <span className="text-sm font-medium text-muted-foreground">µg/m³</span>
                </p>
              </div>
              <div className="border-l-2 border-muted-foreground/35 pl-3">
                <p className="text-xs text-muted-foreground">Estimated weekly CO₂ saved</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {impact.weeklyCo2SavedKg.toFixed(1)}{" "}
                  <span className="text-sm font-medium text-muted-foreground">kg</span>
                </p>
              </div>
              <p className="col-span-2 text-xs leading-5 text-muted-foreground">
                {impact.habitImpactExplanation} Estimates are directional, not a measurement of
                personal exposure.
              </p>
            </div>
          </section>
        </div>

        <section
          id="advice"
          aria-labelledby="advice-title"
          aria-live="polite"
          aria-atomic="true"
          className="glass-panel mt-4 rounded-md p-5 sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
                <Sparkles aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="text-xs font-medium uppercase text-muted-foreground">
                  Household advisory
                </p>
                <h2 id="advice-title" className="mt-1 font-display text-xl font-semibold">
                  A practical plan for today
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                  Guidance uses your selected commute, household profile, home setup, and current
                  outdoor conditions.
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={() => void handleAdviceRequest()}
              disabled={isLoadingAdvice || !snapshot}
              className="min-h-11 shrink-0 px-5"
              aria-label="Generate household air-quality plan"
            >
              {isLoadingAdvice ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden="true" className="size-4" />
              )}
              <span>
                {isLoadingAdvice ? "Preparing plan" : advice ? "Refresh plan" : "Create my plan"}
              </span>
            </Button>
          </div>
          {adviceError ? (
            <p
              role="alert"
              className="mt-4 rounded-sm border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm"
            >
              {adviceError}
            </p>
          ) : null}
          {advice ? (
            <div className="mt-6 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-3xl text-sm leading-6 text-foreground">
                  {advice.situationSummary}
                </p>
                <span className="inline-flex items-center gap-2 rounded-sm border border-border px-3 py-2 text-xs text-muted-foreground">
                  {adviceSource === "gemini" ? (
                    <Sparkles aria-hidden="true" className="size-3.5 text-primary" />
                  ) : (
                    <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" />
                  )}
                  {adviceSource === "gemini" ? "Gemini 2.5 Flash" : "Local guidance"}
                </span>
              </div>
              <div className="mt-6 grid gap-7 lg:grid-cols-[1.2fr_0.8fr]">
                <div>
                  <h3 className="text-sm font-semibold">Daily routine</h3>
                  <ol className="mt-3 divide-y divide-border">
                    {advice.dailyRoutine.map((action, index) => (
                      <li
                        key={`${action.timeWindow}-${index}`}
                        className="grid gap-2 py-4 sm:grid-cols-[110px_1fr_auto] sm:items-start"
                      >
                        <span className="flex items-center gap-2 text-xs font-medium text-primary">
                          <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
                          {action.timeWindow}
                        </span>
                        <div>
                          <h4 className="text-sm font-semibold">{action.actionTitle}</h4>
                          <p className="mt-1 text-sm leading-5 text-muted-foreground">
                            {action.protocol}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          ~{Math.round(action.exposureReductionPct)}% less exposure
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3 className="text-sm font-semibold">Indoor air actions</h3>
                  <ul className="mt-3 divide-y divide-border">
                    {advice.indoorHacks.map((hack) => (
                      <li key={hack.title} className="py-4">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="text-sm font-semibold">{hack.title}</h4>
                          <span className="shrink-0 text-xs text-muted-foreground">
                            {hack.costTier} · estimated {hack.estimatedIndoorPm25Drop}% drop
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-5 text-muted-foreground">{hack.steps}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium uppercase text-muted-foreground">
                    Selected habit impact
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {advice.impactBreakdown.habitImpactExplanation}
                  </p>
                </div>
                <div className="flex shrink-0 gap-4 text-sm">
                  <span>
                    <strong className="font-semibold">
                      {advice.impactBreakdown.dailyPm25AvoidedUgM3.toFixed(1)}
                    </strong>{" "}
                    µg/m³ daily PM2.5
                  </span>
                  <span>
                    <strong className="font-semibold">
                      {advice.impactBreakdown.weeklyCo2SavedKg.toFixed(1)}
                    </strong>{" "}
                    kg CO₂ / week
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 flex items-start gap-3 border-t border-border pt-5 text-sm text-muted-foreground">
              {isLoadingAdvice ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 animate-spin text-primary"
                />
              ) : (
                <Gauge aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              )}
              <p>
                {isLoadingAdvice
                  ? "Using your household profile and the latest city readings to prepare practical next steps."
                  : "Your plan will appear here with four time-based actions, three indoor-air ideas, and an estimated habit impact."}
              </p>
            </div>
          )}
        </section>

        <footer className="mt-7 flex flex-col gap-2 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            Air-quality readings are informational estimates and may differ from local regulatory
            monitors.
          </p>
          <p className="inline-flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="size-3.5" /> Protect your household with
            timely, practical choices.
          </p>
        </footer>
      </div>
    </main>
  );
}

function Metric({
  label,
  value,
  unit,
  icon,
}: {
  label: string;
  value: number | null;
  unit: string;
  icon: ReactNode;
}) {
  return (
    <div className="min-w-0 border-b border-border/70 pb-3 last:border-b-0">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {icon}
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-1.5 font-display text-xl font-semibold tabular-nums">
        {value === null ? "—" : formatMetric(value)}{" "}
        <span className="font-sans text-xs font-medium text-muted-foreground">{unit}</span>
      </p>
    </div>
  );
}

function formatMetric(value: number): string {
  return value >= 100 ? Math.round(value).toLocaleString() : value.toFixed(1);
}

function formatTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "recently"
    : date.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
}

function formatHour(value: string): string {
  return value.split("T")[1]?.slice(0, 5) ?? value;
}
