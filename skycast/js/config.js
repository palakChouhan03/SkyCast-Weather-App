/**
 * App configuration.
 * Get a free API key at https://openweathermap.org/api and paste it below.
 * Without a key the app runs in DEMO MODE with realistic sample data.
 */
export const CONFIG = Object.freeze({
  API_KEY: "6831def978b491a2704d968f7f048517",
  API_BASE: "https://api.openweathermap.org",
  ICON_BASE: "https://openweathermap.org/img/wn",

  CACHE_TTL_MS: 10 * 60 * 1000,      // responses are reused for 10 minutes
  AUTO_REFRESH_MS: 10 * 60 * 1000,   // refresh visible data every 10 minutes
  SEARCH_DEBOUNCE_MS: 300,           // wait for the user to stop typing
  MAX_RECENT: 5,                     // recent searches kept

  DEFAULT_PLACE: { name: "New Delhi", state: "Delhi", country: "IN", lat: 28.6139, lon: 77.209 },
});

export const DEMO_MODE = !CONFIG.API_KEY || CONFIG.API_KEY === "YOUR_API_KEY_HERE";
