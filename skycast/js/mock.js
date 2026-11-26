/**
 * Demo-mode data generator.
 * Returns responses shaped exactly like the OpenWeatherMap API so the
 * whole app can be explored without an API key. Values are seeded by
 * coordinates, so each city looks different but stays consistent.
 */

const CITIES = [
  { name: "New Delhi", state: "Delhi", country: "IN", lat: 28.6139, lon: 77.209 },
  { name: "Mumbai", state: "Maharashtra", country: "IN", lat: 19.076, lon: 72.8777 },
  { name: "Bengaluru", state: "Karnataka", country: "IN", lat: 12.9716, lon: 77.5946 },
  { name: "Bhopal", state: "Madhya Pradesh", country: "IN", lat: 23.2599, lon: 77.4126 },
  { name: "Indore", state: "Madhya Pradesh", country: "IN", lat: 22.7196, lon: 75.8577 },
  { name: "Kolkata", state: "West Bengal", country: "IN", lat: 22.5726, lon: 88.3639 },
  { name: "Chennai", state: "Tamil Nadu", country: "IN", lat: 13.0827, lon: 80.2707 },
  { name: "Jaipur", state: "Rajasthan", country: "IN", lat: 26.9124, lon: 75.7873 },
  { name: "London", state: "England", country: "GB", lat: 51.5074, lon: -0.1278 },
  { name: "New York", state: "New York", country: "US", lat: 40.7128, lon: -74.006 },
  { name: "Tokyo", country: "JP", lat: 35.6762, lon: 139.6503 },
  { name: "Dubai", country: "AE", lat: 25.2048, lon: 55.2708 },
  { name: "Sydney", state: "New South Wales", country: "AU", lat: -33.8688, lon: 151.2093 },
  { name: "Paris", state: "Île-de-France", country: "FR", lat: 48.8566, lon: 2.3522 },
];

const CONDITIONS = [
  { id: 800, main: "Clear", description: "clear sky", icon: "01" },
  { id: 801, main: "Clouds", description: "few clouds", icon: "02" },
  { id: 803, main: "Clouds", description: "broken clouds", icon: "04" },
  { id: 500, main: "Rain", description: "light rain", icon: "10" },
  { id: 721, main: "Haze", description: "haze", icon: "50" },
];

function seededRandom(lat, lon) {
  let seed = Math.floor(Math.abs(Math.sin(lat * 12.9898 + lon * 78.233)) * 233280);
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

const findCity = (lat, lon) =>
  CITIES.find((c) => Math.abs(c.lat - lat) < 0.1 && Math.abs(c.lon - lon) < 0.1) ??
  { name: "Demo City", country: "IN" };

const timezoneFor = (lat, lon) => (findCity(lat, lon).country === "IN" ? 19800 : Math.round(lon / 15) * 3600);

function sunTimes(unix, tz) {
  const localMidnight = Math.floor((unix + tz) / 86400) * 86400 - tz;
  return { sunrise: localMidnight + 6 * 3600 + 22 * 60, sunset: localMidnight + 17 * 3600 + 48 * 60 };
}

function tempAt(unix, tz, base, rand) {
  const hour = ((unix + tz) / 3600) % 24;
  return +(base + 6 * Math.sin(((hour - 9) / 24) * 2 * Math.PI) + (rand() - 0.5) * 1.2).toFixed(2);
}

const withDayNight = (cond, unix, tz) => {
  const { sunrise, sunset } = sunTimes(unix, tz);
  const isDay = unix >= sunrise && unix < sunset;
  return { ...cond, icon: cond.icon + (isDay ? "d" : "n") };
};

function setup(lat, lon) {
  const rand = seededRandom(lat, lon);
  const base = 14 + rand() * 16;
  const condIndex = Math.floor(rand() * CONDITIONS.length);
  return { rand, base, condIndex, tz: timezoneFor(lat, lon), place: findCity(lat, lon) };
}

function mockCurrent(lat, lon) {
  const { rand, base, condIndex, tz, place } = setup(lat, lon);
  const now = Math.floor(Date.now() / 1000);
  const temp = tempAt(now, tz, base, rand);
  const humidity = 35 + Math.round(rand() * 50);
  const speed = +(1 + rand() * 6).toFixed(1);
  return {
    coord: { lat, lon },
    weather: [withDayNight(CONDITIONS[condIndex], now, tz)],
    main: {
      temp,
      feels_like: +(temp + (humidity > 65 ? 1.8 : -1.2)).toFixed(2),
      temp_min: temp - 2,
      temp_max: temp + 3,
      pressure: 1006 + Math.round(rand() * 16),
      humidity,
    },
    visibility: 4000 + Math.round(rand() * 6000),
    wind: { speed, deg: Math.round(rand() * 360), gust: +(speed * 1.6).toFixed(1) },
    clouds: { all: Math.round(rand() * 100) },
    dt: now,
    sys: { country: place.country, ...sunTimes(now, tz) },
    timezone: tz,
    name: place.name,
  };
}

function mockForecast(lat, lon) {
  const { rand, base, condIndex, tz, place } = setup(lat, lon);
  const start = Math.ceil(Date.now() / 1000 / 10800) * 10800;
  const list = Array.from({ length: 40 }, (_, i) => {
    const dt = start + i * 10800;
    const cond = CONDITIONS[(condIndex + Math.floor(i / 8) + (rand() > 0.8 ? 1 : 0)) % CONDITIONS.length];
    const temp = tempAt(dt, tz, base + Math.sin(i / 8) * 2, rand);
    return {
      dt,
      main: { temp, feels_like: temp - 0.5, temp_min: temp, temp_max: temp, humidity: 40 + Math.round(rand() * 45) },
      weather: [withDayNight(cond, dt, tz)],
      wind: { speed: +(1 + rand() * 6).toFixed(1), deg: Math.round(rand() * 360) },
      pop: cond.main === "Rain" ? +(0.4 + rand() * 0.5).toFixed(2) : +(rand() * 0.15).toFixed(2),
    };
  });
  return { list, city: { name: place.name, country: place.country, timezone: tz, ...sunTimes(start, tz) } };
}

function mockAir(lat, lon) {
  const rand = seededRandom(lon, lat);
  const aqi = 1 + Math.floor(rand() * 4);
  const f = aqi * (0.7 + rand() * 0.6);
  return {
    list: [{
      main: { aqi },
      components: {
        pm2_5: +(f * 14).toFixed(1),
        pm10: +(f * 22).toFixed(1),
        o3: +(30 + f * 18).toFixed(1),
        no2: +(f * 9).toFixed(1),
        so2: +(f * 3).toFixed(1),
        co: +(200 + f * 120).toFixed(1),
      },
    }],
  };
}

export function mockResponse(path, params) {
  const lat = Number(params.lat);
  const lon = Number(params.lon);
  switch (path) {
    case "/geo/1.0/direct": {
      const q = String(params.q).split(",")[0].trim().toLowerCase();
      return CITIES.filter((c) => c.name.toLowerCase().startsWith(q)).slice(0, Number(params.limit) || 5);
    }
    case "/geo/1.0/reverse":
      return [{ ...findCity(lat, lon), lat, lon }];
    case "/data/2.5/weather":
      return mockCurrent(lat, lon);
    case "/data/2.5/forecast":
      return mockForecast(lat, lon);
    case "/data/2.5/air_pollution":
      return mockAir(lat, lon);
    default:
      throw new Error(`Unknown demo endpoint: ${path}`);
  }
}
