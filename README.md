# VayuShield — Urban Air Quality Assistant

VayuShield is a responsive household air-quality dashboard. It combines live city readings, an hourly ventilation outlook, editable household settings, habit-swap estimates, and a Gemini-powered daily advisory with a deterministic local fallback.

## Features

- Search a city or load New Delhi as a sample location.
- View US AQI, health-band guidance, PM2.5, PM10, nitrogen dioxide, carbon monoxide, ozone, and current weather.
- Compare the next 24 forecast hours, the lowest-reading ventilation window, and the forecast peak.
- Personalize commute mode, household profile, and indoor setup.
- Simulate four habit swaps and see the associated estimated daily PM2.5 and weekly CO₂ changes.
- Generate four time-based actions and three indoor-air suggestions from the selected household inputs.
- Use a validated deterministic advisory whenever Gemini is not configured or cannot return a valid response.
- Use keyboard-accessible controls, visible focus states, and polite screen-reader announcements for changing readings and advice.

## Architecture

This repository uses TanStack Start, React, TypeScript, Tailwind CSS v4, and shadcn/Radix interface controls. The dashboard is the `/` route.

```text
Browser dashboard
  ├─ Open-Meteo browser data helper
  │    ├─ Open-Meteo Geocoding API
  │    ├─ Open-Meteo Air Quality API
  │    └─ Open-Meteo Forecast API
  └─ getHouseholdAdvice server function
       ├─ Gemini 2.5 Flash structured JSON response
       └─ Deterministic local advisory fallback
```

Open-Meteo is a public, keyless feed requested directly in the browser because the hosted server-to-feed requests failed while browser requests succeeded. City input and advisory payloads are validated with Zod; the city name is stripped of control characters and markup and capped at 100 characters. Readings are held in a bounded in-memory cache for 15 minutes, with concurrent requests for the same city coalesced. Gemini advice remains server-side. The app does not require user accounts or store household inputs in a database.

The advisory uses the official `@google/genai` SDK with `gemini-2.5-flash`, JSON MIME output, and a structured response schema. In this Lovable project, Gemini is accessed through the connected server-side Google Gemini credential and Lovable gateway. The server function reads its private connection values only while handling the request (`UDC_GOOGLE_GEMINI_API_KEY` and `LOVABLE_API_KEY`); neither is included in browser code. This implementation does not read a standalone `GEMINI_API_KEY` variable. Do not put any private key in a `VITE_` variable or commit it to source. If the Gemini connection is missing or fails validation, the local advisory is returned instead.

AQI and impact values are planning information, not medical advice or a guarantee of personal exposure reduction. Weather data alone does not confirm a temperature inversion.

## Run locally

Requirements: Node.js and npm, or Bun.

```sh
npm install
npm run dev
```

The dashboard and local fallback can be exercised without Gemini credentials. To use Gemini, configure the Google Gemini connection for the Lovable project; credentials remain server-side. Open-Meteo does not require an API key.

## Tests

```sh
npm test
```

The Vitest suite in `src/lib/__tests__/aqi.test.ts` covers AQI band boundaries, city sanitization and length validation, safest-window selection, habit impact math, and the deterministic advisory response schema.

## Project commands

```sh
npm run dev       # Start the local development server
npm test          # Run the Vitest suite
npm run lint      # Run ESLint
npm run build     # Build the production app
```

No large binary media assets are required; the dashboard visualizes the live readings directly.
