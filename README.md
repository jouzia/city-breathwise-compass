# VayuShield — Urban Air Quality Assistant

> **Real-time urban air-quality telemetry, hourly ventilation windows, household exposure controls, habit-swap simulations, and Gemini-powered daily guidance with a resilient local fallback.**

---

## Overview

**VayuShield** is a responsive household air-quality dashboard built on the `/` route with **TanStack Start**, **React**, **TypeScript**, **Tailwind CSS v4**, and **shadcn/Radix** interface primitives. It pairs live environmental readings from Open-Meteo with personalized household controls and structured daily advisories—operating seamlessly even when AI credentials are absent or upstream responses fail validation.

---

## Key Features

* **Location & Telemetry:** Search any city or load **New Delhi** as a sample location to inspect US AQI, health-band guidance, $\text{PM}_{2.5}$, $\text{PM}_{10}$, nitrogen dioxide ($\text{NO}_2$), carbon monoxide ($\text{CO}$), ozone ($\text{O}_3$), and current weather conditions.
* **Ventilation & Peak Outlook:** Compare the next 24 forecast hours, pinpoint the lowest-reading ventilation window, and identify forecast peaks.
* **Household Personalization:** Configure commute mode, household profile, and indoor setup directly in the dashboard.
* **Habit-Swap & Advisory Engine:** Simulate four habit swaps to view estimated daily $\text{PM}_{2.5}$ and weekly $\text{CO}_2$ shifts, alongside four time-based actions and three indoor-air suggestions generated from household inputs.
* **Resilient Fallback & Accessibility:** Automatically falls back to a schema-validated deterministic advisory when Gemini is unconfigured or invalid, supported by keyboard-accessible controls, visible focus states, and polite screen-reader live announcements.

---

## System Architecture

Open-Meteo is queried directly from the browser because server-side requests to the feed were unreliable in hosted environments while browser requests succeeded. City inputs and advisory payloads are validated with **Zod** (stripping markup and control characters and capping city names at 100 characters). Readings are cached in memory for **15 minutes** with concurrent in-flight requests for the same city coalesced. No accounts or database storage are required for household inputs.

```text
Browser Dashboard (/)
  ├─ Open-Meteo Browser Client (public, keyless)
  │    ├─ Geocoding API
  │    ├─ Air Quality API
  │    └─ Forecast API
  └─ getHouseholdAdvice Server Function
       ├─ Gemini 2.5 Flash (@google/genai, structured JSON schema)
       └─ Deterministic Local Advisory Fallback (Zod-validated)

```

### AI & Security Boundaries

* **Server-Side Credentials Only:** Uses `@google/genai` with `gemini-2.5-flash`, JSON MIME output, and a strict response schema. In this Lovable setup, server-side connection values (`UDC_GOOGLE_GEMINI_API_KEY` and `LOVABLE_API_KEY`) are read only during request handling and never bundled into client code.
* **Strict Key Hygiene:** This implementation does not read a standalone `GEMINI_API_KEY` variable. Never expose private keys via `VITE_` variables or commit secrets to source control. If the Gemini connection is missing or fails validation, the deterministic local advisory is returned automatically.

> **Disclaimer:** Air-quality readings, exposure estimates, and habit-swap calculations are provided for general planning and informational purposes only—not as medical advice or a guarantee of personal exposure reduction. Meteorological readings alone do not confirm a temperature inversion.

---
Here are visual UI mockups and Mermaid workflows you can drop into your **VayuShield** documentation to make it more visual and scannable:

### UI Mockups

<img width="1376" height="768" alt="image" src="https://github.com/user-attachments/assets/f068f347-1ebc-4f38-8776-c77aceb243fc" />

<img width="1376" height="768" alt="image" src="https://github.com/user-attachments/assets/16d34bcb-b3ba-4f55-b844-71e1e29c615b" />

### Folder
https://docs.google.com/presentation/d/11WaMgPqXx4dWA-mg6ivvY8huQXmQjMoZ/edit?usp=drive_link&ouid=108271586452960266155&rtpof=true&sd=true



### Workflows

#### 1. Live Telemetry & Advisory Flow

```mermaid
flowchart LR
    A["User enters city or loads New Delhi<br/>(sanitized with Zod, <=100 chars)"] --> B["Browser calls Open-Meteo directly<br/>(Geocoding, Air Quality, Forecast)"]
    B --> C["15-min bounded cache &<br/>in-flight request coalescing"]
    C --> D["Render US AQI, pollutants, weather &<br/>24h ventilation / peak outlook"]
    D --> E["getHouseholdAdvice server fn<br/>(reads server-side credentials only)"]
    E -->|Valid response| F["Gemini 2.5 Flash<br/>(structured JSON)"]
    E -->|Missing / invalid| G["Deterministic local fallback<br/>(Zod-validated)"]
    F & G --> H["4 time-based actions, 3 indoor tips &<br/>4 habit swaps + ARIA live updates"]

```

#### 2. Local Development & Verification Workflow

```mermaid
flowchart LR
    A["npm install"] --> B["npm run dev<br/>(works without Gemini keys)"]
    B --> C["npm test<br/>(Vitest: src/lib/__tests__/aqi.test.ts)"]
    C --> D["npm run lint<br/>(ESLint checks)"]
    D --> E["npm run build<br/>(production bundle)"]

```

## Getting Started

### Prerequisites

* **Node.js** with **npm**, or **Bun**
* No API key is required for **Open-Meteo** or the **deterministic local fallback**. To enable Gemini advisories in Lovable, configure the server-side Google Gemini connection.

### Local Setup

```sh
npm install
npm run dev

```

---

## Commands & Testing

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm test` | Run the Vitest unit test suite |
| `npm run lint` | Run ESLint across the codebase |
| `npm run build` | Build the production bundle |

The test suite at `src/lib/__tests__/aqi.test.ts` verifies AQI band boundaries, city string sanitization and length limits, safest-window selection, habit-swap impact calculations, and the deterministic advisory response schema. No large binary media assets are required, as live readings are rendered directly in the UI.
