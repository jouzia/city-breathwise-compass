# Complete VayuShield

## Build
- Replace the home placeholder with a polished, dark, responsive air-quality dashboard.
- Connect city search and sample-city actions to the existing live Open-Meteo server function.
- Present current AQI, pollutant and weather readings, an hourly trend and safest ventilation window.
- Add accessible commute, household, indoor-setup and habit-swap controls; update impact estimates as habits change.
- Generate household guidance through the existing Gemini-backed server function, with a visible deterministic fallback state.
- Add the requested AQI unit coverage, route-specific metadata, and a README that documents this TanStack/Lovable Cloud implementation accurately.

## Technical details
- Keep provider credentials and external service calls server-side; do not add a client-side key or new database schema.
- Use existing semantic design tokens and shadcn controls, with labeled inputs, keyboard support, live announcements, loading and error states.
- Run the focused Vitest suite and inspect the preview, build signal, and repository changes before completion.
