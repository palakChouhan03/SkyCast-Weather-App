import { CONFIG, DEMO_MODE } from "./config.js";
import { getCached, setCached } from "./cache.js";
import { mockResponse } from "./mock.js";
import { sleep } from "./utils.js";

/** Typed error so the UI can show a helpful message for each failure. */
export class WeatherError extends Error {
  constructor(message, type = "unknown") {
    super(message);
    this.name = "WeatherError";
    this.type = type;
  }
}

const HTTP_ERRORS = {
  401: ["Invalid API key. Add a valid key in js/config.js.", "auth"],
  404: ["Location not found. Try another search.", "not-found"],
  429: ["Too many requests. Please wait a minute and try again.", "rate-limit"],
};

/**
 * Core request function: cache → (demo | network) → typed errors.
 * Supports AbortController so outdated requests can be cancelled.
 */
async function request(path, params, { signal, cache = true } = {}) {
  const query = new URLSearchParams(params).toString();
  const cacheKey = `${path}?${query}`;

  if (cache) {
    const hit = getCached(cacheKey);
    if (hit) return hit;
  }

  if (DEMO_MODE) {
    await sleep(350); // simulate network latency so loading states are visible
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    return mockResponse(path, params);
  }

  let response;
  try {
    response = await fetch(`${CONFIG.API_BASE}${path}?${query}&appid=${CONFIG.API_KEY}`, { signal });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new WeatherError("Network error. Check your internet connection.", "network");
  }

  if (!response.ok) {
    const [message, type] = HTTP_ERRORS[response.status] ??
      ["Weather service is unavailable right now. Please try again later.", "server"];
    throw new WeatherError(message, type);
  }

  const data = await response.json();
  if (cache) setCached(cacheKey, data);
  return data;
}

/** City autocomplete (Geocoding API), duplicates removed. */
export async function searchCities(query, signal) {
  const results = await request("/geo/1.0/direct", { q: query, limit: 6 }, { signal });
  const seen = new Set();
  return results
    .filter((p) => {
      const key = `${p.name}|${p.state ?? ""}|${p.country}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(({ name, state, country, lat, lon }) => ({ name, state, country, lat, lon }));
}

export async function reverseGeocode(lat, lon) {
  const [place] = await request("/geo/1.0/reverse", { lat, lon, limit: 1 });
  return place ? { name: place.name, state: place.state, country: place.country, lat, lon } : null;
}

/** Fetch current weather, 5-day forecast and air quality in parallel. */
export async function getWeatherBundle({ lat, lon }, signal) {
  const coords = { lat: Number(lat).toFixed(4), lon: Number(lon).toFixed(4) };
  const params = { ...coords, units: "metric" };

  const [current, forecast, air] = await Promise.all([
    request("/data/2.5/weather", params, { signal }),
    request("/data/2.5/forecast", params, { signal }),
    // Air quality is optional: if it fails, still show the weather
    request("/data/2.5/air_pollution", coords, { signal }).catch((err) => {
      if (err.name === "AbortError") throw err;
      return null;
    }),
  ]);

  return { current, forecast, air };
}
