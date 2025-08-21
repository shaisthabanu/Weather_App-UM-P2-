// === CONFIG ===
const API_KEY = "f62df2fec5ec19cda3e6442e456e4736"; 
const CURRENT_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast"; 

// === DOM ===
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const geoBtn = document.getElementById("geoBtn");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

const placeEl = document.getElementById("place");
const descEl = document.getElementById("desc");
const metaEl  = document.getElementById("meta");
const iconEl  = document.getElementById("icon");
const tempEl  = document.getElementById("temp");

const forecastGrid = document.getElementById("forecastGrid");
const statusMsg = document.getElementById("statusMsg");

// === Utilities ===
function setStatus(msg, isError=false) {
  statusMsg.textContent = msg || "";
  statusMsg.style.color = isError ? "#b91c1c" : "#0b2545";
}

function iconUrl(code) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`;
}

function saveToHistory(city) {
  const key = "weather_history";
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  const normalized = city.trim();
  if (!normalized) return;
  const existsIdx = list.findIndex(c => c.toLowerCase() === normalized.toLowerCase());
  if (existsIdx !== -1) list.splice(existsIdx, 1);
  list.unshift(normalized);
  if (list.length > 8) list.pop();
  localStorage.setItem(key, JSON.stringify(list));
  renderHistory();
}

function renderHistory() {
  const key = "weather_history";
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  historyList.innerHTML = "";
  list.forEach(city => {
    const chip = document.createElement("button");
    chip.className = "history-chip";
    chip.textContent = city;
    chip.addEventListener("click", () => fetchByCity(city));
    historyList.appendChild(chip);
  });
}

// === Fetchers ===
async function fetchCurrent(params) {
  const url = new URL(CURRENT_URL);
  Object.entries(params).forEach(([k,v]) => url.searchParams.set(k,v));
  url.searchParams.set("appid", API_KEY);
  url.searchParams.set("units", "metric");
  const res = await fetch(url);
  if (!res.ok) throw new Error("City not found or API error");
  return res.json();
}

async function fetchForecast(params) {
  const url = new URL(FORECAST_URL);
  Object.entries(params).forEach(([k,v]) => url.searchParams.set(k,v));
  url.searchParams.set("appid", API_KEY);
  url.searchParams.set("units", "metric");
  const res = await fetch(url);
  if (!res.ok) throw new Error("Forecast error");
  return res.json();
}

// pick ~noon entries for the next 5 days
function pickFiveDays(list) {
  // Find items near 12:00:00; fallback to every 8th
  const byNoon = list.filter(x => x.dt_txt.includes("12:00:00"));
  const chosen = byNoon.length >= 5 ? byNoon.slice(0,5) : list.filter((_,i)=>i%8===0).slice(0,5);
  return chosen;
}

// === Renderers ===
function renderCurrent(data) {
  placeEl.textContent = `${data.name}, ${data.sys.country}`;
  const weather = data.weather?.[0];
  descEl.textContent = weather ? weather.description : "—";
  metaEl.textContent = `Feels like ${Math.round(data.main.feels_like)}°C • Humidity ${data.main.humidity}% • Wind ${data.wind.speed} m/s`;
  iconEl.src = weather ? iconUrl(weather.icon) : "";
  iconEl.alt = weather ? weather.main : "weather";
  tempEl.textContent = `${Math.round(data.main.temp)}°C`;
}

function renderForecast(data) {
  const days = pickFiveDays(data.list);
  forecastGrid.innerHTML = "";
  days.forEach(d => {
    const date = new Date(d.dt * 1000);
    const dayName = date.toLocaleDateString(undefined, { weekday: "short" });
    const tmin = Math.round(d.main.temp_min);
    const tmax = Math.round(d.main.temp_max);
    const w = d.weather?.[0];

    const card = document.createElement("div");
    card.className = "fore-card";
    card.innerHTML = `
      <div class="day">${dayName}</div>
      <img src="${iconUrl(w.icon)}" alt="${w.main}" />
      <div>${w.description}</div>
      <div class="t">${tmax}° / ${tmin}°C</div>
    `;
    forecastGrid.appendChild(card);
  });
}

// === High-level flows ===
async function fetchByCity(city) {
  try {
    setStatus("Loading…");
    const current = await fetchCurrent({ q: city });
    renderCurrent(current);

    const forecast = await fetchForecast({ q: city });
    renderForecast(forecast);

    saveToHistory(current.name);
    setStatus("");
  } catch (e) {
    setStatus(e.message, true);
  }
}

async function fetchByCoords(lat, lon) {
  try {
    setStatus("Getting weather for your location…");
    const current = await fetchCurrent({ lat, lon });
    renderCurrent(current);

    const forecast = await fetchForecast({ lat, lon });
    renderForecast(forecast);

    saveToHistory(current.name);
    setStatus("");
  } catch (e) {
    setStatus(e.message, true);
  }
}

// === Events ===
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (city) fetchByCity(city);
});
cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchBtn.click();
});
geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) return setStatus("Geolocation not supported", true);
  navigator.geolocation.getCurrentPosition(
    pos => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
    err => setStatus("Could not get location", true),
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
  );
});
clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem("weather_history");
  renderHistory();
});

// Init
renderHistory();
