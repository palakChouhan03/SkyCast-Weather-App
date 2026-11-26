import { CONFIG } from "./config.js";

/* ---------- Generic helpers ---------- */

/** Delay a function until calls stop for `wait` ms. Exposes .cancel(). */
export function debounce(fn, wait) {
  let timer;
  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  debounced.cancel = () => clearTimeout(timer);
  return debounced;
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Escape text before inserting into innerHTML (prevents XSS from API data). */
export function escapeHTML(value) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (ch) => map[ch]);
}

export const iconUrl = (code, size = "2x") => `${CONFIG.ICON_BASE}/${code}@${size}.png`;

/** Emoji icon used if the OpenWeatherMap icon CDN can't be reached (e.g. offline). */
const EMOJI = {
  "01d": "☀️", "01n": "🌙", "02d": "⛅", "02n": "☁️", "03": "☁️", "04": "☁️",
  "09": "🌧️", "10d": "🌦️", "10n": "🌧️", "11": "⛈️", "13": "❄️", "50": "🌫️",
};
export function iconFallback(code = "") {
  const emoji = EMOJI[code] ?? EMOJI[code.slice(0, 2)] ?? "🌡️";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="70" font-size="60" text-anchor="middle">${emoji}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/* ---------- Units ----------
 * Data is always fetched in metric and converted on the client,
 * so switching °C/°F is instant and needs no extra API call. */

export const convertTemp = (celsius, unit) => (unit === "imperial" ? (celsius * 9) / 5 + 32 : celsius);

export function formatTemp(celsius, unit, showUnit = false) {
  const value = Math.round(convertTemp(celsius, unit));
  return showUnit ? `${value}°${unit === "imperial" ? "F" : "C"}` : `${value}°`;
}

export function formatWind(metersPerSec, unit) {
  return unit === "imperial"
    ? { value: (metersPerSec * 2.23694).toFixed(1), unit: "mph" }
    : { value: (metersPerSec * 3.6).toFixed(1), unit: "km/h" };
}

export function formatDistance(meters, unit) {
  return unit === "imperial"
    ? { value: (meters / 1609.34).toFixed(1), unit: "mi" }
    : { value: (meters / 1000).toFixed(1), unit: "km" };
}

export function windDirection(deg) {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round((deg % 360) / 22.5) % 16];
}

/** Dew point using the Magnus formula. */
export function dewPoint(tempC, humidity) {
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * tempC) / (b + tempC) + Math.log(humidity / 100);
  return (b * alpha) / (a - alpha);
}

/* ---------- Time ----------
 * OpenWeatherMap returns UTC timestamps plus the city's offset in seconds.
 * Shifting by the offset and formatting in UTC gives the city's local time,
 * no matter where the user is. */

const shifted = (unix, tz) => new Date((unix + tz) * 1000);

export const formatCityTime = (unix, tz, options) =>
  shifted(unix, tz).toLocaleString("en-US", { timeZone: "UTC", ...options });

export const cityDayKey = (unix, tz) => shifted(unix, tz).toISOString().slice(0, 10);

export const cityHour = (unix, tz) => shifted(unix, tz).getUTCHours();

export const nowUnix = () => Math.floor(Date.now() / 1000);

export function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}
