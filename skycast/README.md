# 🌤️ SkyCast: Weather Dashboard

A fast, responsive weather dashboard built with **HTML, CSS and vanilla JavaScript (ES6 modules)** using the **OpenWeatherMap API**. No frameworks and no chart libraries. Everything, including the SVG temperature chart, is hand-built.

![Desktop – light](screenshots/desktop-light.png)

| Dark mode | Mobile |
|---|---|
| ![Dark](screenshots/desktop-dark.png) | ![Mobile](screenshots/mobile.png) |

## ✨ Features

**Weather data**
- Current conditions: temperature, feels like, today's high/low and description
- **24-hour forecast** drawn as a custom SVG line chart with rain probability
- **5-day forecast** with temperature range bars
- **Air quality index** (AQI 1–5) with PM2.5, PM10, O₃, NO₂ and health advice
- **Sunrise/sunset arc** showing the sun's live position and remaining daylight
- Highlights: humidity + dew point, wind speed/direction/gusts, pressure, visibility, cloud cover
- All times are shown in the **searched city's local time zone**

**User experience**
- **City autocomplete** with debounced search, highlighted matches and full keyboard navigation (↑ ↓ Enter Esc)
- **Geolocation** with reverse geocoding ("Use my location")
- **Instant °C/°F switching** (converted on the client, no extra API call)
- **Dark/light theme** that follows the system setting and is remembered
- **Recent searches** saved as removable chips
- **Dynamic backgrounds** that change with the weather and with day or night
- Skeleton loading, toast notifications, and an error screen with a retry button
- Press **`/`** anywhere to jump to search

**Engineering**
- **Modular architecture**: 9 ES modules, each with one responsibility
- **Two-level caching** (in-memory `Map` + `localStorage`) with a 10-minute TTL to cut API calls
- **Request cancellation** with `AbortController`, so stale or out-of-order responses never render
- **Parallel fetching** with `Promise.all` (current weather, forecast and AQI together)
- **Graceful degradation**: AQI failure doesn't break the page, and icons fall back to emoji offline
- **Typed error handling** (`WeatherError`) with friendly messages for 401/404/429/network errors
- **PWA**: installable, works offline via a service worker (stale-while-revalidate + network-first strategies)
- **Accessibility**: ARIA combobox pattern, live regions, skip link, focus styles, `prefers-reduced-motion`
- **XSS-safe rendering**: all API strings are escaped before going into HTML
- **Demo mode**: runs with realistic generated data when no API key is set
- Auto-refresh every 10 minutes while the tab is visible

## 🗂️ Project structure

```
skycast/
├── index.html          # Semantic markup
├── manifest.json       # PWA manifest
├── sw.js               # Service worker (offline support)
├── css/
│   └── style.css       # Design tokens, glassmorphism UI, responsive grid
├── icons/
│   └── icon.svg
└── js/
    ├── main.js         # App entry: state, event wiring, init
    ├── config.js       # API key & settings
    ├── api.js          # API layer: requests, caching, errors, cancellation
    ├── cache.js        # Memory + localStorage cache with TTL
    ├── storage.js      # Safe localStorage wrapper, recent searches
    ├── search.js       # Accessible autocomplete component (class)
    ├── ui.js           # All rendering / DOM updates
    ├── chart.js        # Dependency-free SVG hourly chart
    ├── utils.js        # Formatters, unit conversion, debounce, time zones
    └── mock.js         # Demo-mode data generator
```

**Data flow:** `SearchBox → main.loadWeather() → api.getWeatherBundle() → cache / fetch → state → ui.renderAll()`

## 🚀 Getting started

1. **Get a free API key** at [openweathermap.org/api](https://openweathermap.org/api). New keys can take 1–2 hours to activate.
2. Open `js/config.js` and set:
   ```js
   API_KEY: "your_key_here",
   ```
3. **Open it:**
   - **Quick:** double-click `index.html`. Browsers block ES modules on `file://`, so the page automatically loads the bundled build `dist/skycast.bundle.js`.
   - **Recommended (development):** VS Code → install **Live Server** → right-click `index.html` → *Open with Live Server* (or `npx serve .` / `python -m http.server 8000`). This uses the ES modules directly and enables offline/PWA support.

4. After editing anything in `js/`, rebuild the bundle so the double-click version stays in sync:
   ```bash
   node build.js
   ```

> Without a key, the app runs in **demo mode** with sample data, which is handy for trying the UI.

## 🌐 Deploy

- **GitHub Pages:** push to a repo → Settings → Pages → deploy from the `main` branch
- **Netlify / Vercel:** drag and drop the folder

> Note: frontend API keys are visible to anyone. For production, route requests through a small serverless proxy (Netlify/Vercel functions) that keeps the key on the server.

When you change files after deploying, bump `VERSION` in `sw.js` so users get the update.

## 🔌 APIs used

| Endpoint | Purpose |
|---|---|
| `/data/2.5/weather` | Current weather |
| `/data/2.5/forecast` | 5-day / 3-hour forecast |
| `/data/2.5/air_pollution` | Air quality index |
| `/geo/1.0/direct` | City search (autocomplete) |
| `/geo/1.0/reverse` | Coordinates → city name |

All are available on the free plan.

## 🛠️ Tech stack

HTML5 · CSS3 (Grid, Flexbox, custom properties, backdrop-filter) · JavaScript ES2022 (modules, classes, async/await, AbortController, Fetch, Geolocation, Service Worker, localStorage) · SVG · OpenWeatherMap API
