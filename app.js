// =========================================================
// SkyPulse — Interactive Live Weather Dashboard
// =========================================================

const DEFAULT_CITIES = [
  { name: "New Delhi", country: "IN", lat: 28.6139, lon: 77.209 },
  { name: "London", country: "GB", lat: 51.5074, lon: -0.1278 },
  { name: "Tokyo", country: "JP", lat: 35.6762, lon: 139.6503 },
  { name: "New York", country: "US", lat: 40.7128, lon: -74.006 }
];

const state = {
  unit: "C",
  autoRefresh: true,
  countdown: 60,
  city: JSON.parse(localStorage.getItem("skypulse_last_city")) || DEFAULT_CITIES[0],
  savedCities: JSON.parse(localStorage.getItem("skypulse_saved_cities")) || DEFAULT_CITIES,
  weatherData: null,
  selectedDayIdx: 1,
  selectedHourIdx: 0,
  searchAbortController: null,
  activeSuggestionIdx: -1,
  particleMode: "clear-day"
};

const els = {
  cityInput: document.getElementById("cityInput"),
  suggestionsList: document.getElementById("suggestionsList"),
  geoBtn: document.getElementById("geoBtn"),
  liveToggleBtn: document.getElementById("liveToggleBtn"),
  liveStatusText: document.getElementById("liveStatusText"),
  refreshBtn: document.getElementById("refreshBtn"),
  refreshIcon: document.getElementById("refreshIcon"),
  savedCitiesList: document.getElementById("savedCitiesList"),
  pinCityBtn: document.getElementById("pinCityBtn"),
  pinBtnText: document.getElementById("pinBtnText"),
  errorBanner: document.getElementById("errorBanner"),
  errorMessage: document.getElementById("errorMessage"),
  dismissErrorBtn: document.getElementById("dismissErrorBtn"),
  dashboardGrid: document.getElementById("dashboardGrid"),

  cityName: document.getElementById("cityName"),
  countryBadge: document.getElementById("countryBadge"),
  localTime: document.getElementById("localTime"),
  lastUpdated: document.getElementById("lastUpdated"),
  heroIcon: document.getElementById("heroIcon"),
  currentTemp: document.getElementById("currentTemp"),
  weatherDesc: document.getElementById("weatherDesc"),
  feelsLike: document.getElementById("feelsLike"),
  todayHighLow: document.getElementById("todayHighLow"),
  sunriseTime: document.getElementById("sunriseTime"),
  sunsetTime: document.getElementById("sunsetTime"),
  sunArcProgress: document.getElementById("sunArcProgress"),
  sunDot: document.getElementById("sunDot"),

  chartWrapper: document.getElementById("chartWrapper"),
  hourlyChart: document.getElementById("hourlyChart"),
  chartTooltip: document.getElementById("chartTooltip"),
  hourlyStrip: document.getElementById("hourlyStrip"),
  hourlyHoverInfo: document.getElementById("hourlyHoverInfo"),

  humidityVal: document.getElementById("humidityVal"),
  humidityBar: document.getElementById("humidityBar"),
  windVal: document.getElementById("windVal"),
  windDirArrow: document.getElementById("windDirArrow"),
  windDirText: document.getElementById("windDirText"),
  uvVal: document.getElementById("uvVal"),
  uvBar: document.getElementById("uvBar"),
  uvText: document.getElementById("uvText"),
  pressureVal: document.getElementById("pressureVal"),
  pressureText: document.getElementById("pressureText"),

  forecastList: document.getElementById("forecastList"),
  dayDetailBox: document.getElementById("dayDetailBox"),
  detailDayTitle: document.getElementById("detailDayTitle"),
  detailCondition: document.getElementById("detailCondition"),
  detailRain: document.getElementById("detailRain"),
  detailUv: document.getElementById("detailUv"),
  detailDaylight: document.getElementById("detailDaylight")
};

// ---------------- Weather Code Mapping & Animated SVGs ----------------
function getWeatherMeta(code, isDay = 1) {
  if (code === 0) return { label: "Clear Sky", theme: isDay ? "theme-clear-day" : "theme-clear-night", icon: isDay ? "sun" : "moon", particles: isDay ? "clear-day" : "clear-night" };
  if ([1, 2].includes(code)) return { label: "Partly Cloudy", theme: isDay ? "theme-clear-day" : "theme-clear-night", icon: isDay ? "partly-day" : "partly-night", particles: isDay ? "clear-day" : "clear-night" };
  if (code === 3) return { label: "Overcast", theme: "theme-cloudy", icon: "cloud", particles: "cloudy" };
  if ([45, 48].includes(code)) return { label: "Foggy", theme: "theme-cloudy", icon: "fog", particles: "cloudy" };
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: code >= 63 || code >= 81 ? "Heavy Rain" : "Light Rain", theme: "theme-rain", icon: "rain", particles: "rain" };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snowfall", theme: "theme-snow", icon: "snow", particles: "snow" };
  if ([95, 96, 99].includes(code)) return { label: "Thunderstorm", theme: "theme-storm", icon: "storm", particles: "storm" };
  return { label: "Cloudy", theme: "theme-cloudy", icon: "cloud", particles: "cloudy" };
}

function getWeatherSVG(type) {
  const icons = {
    sun: `<svg viewBox="0 0 64 64" fill="none">
      <g class="svg-spin">
        <circle cx="32" cy="32" r="13" fill="#FDE047"/>
        <g stroke="#FDE047" stroke-width="3.5" stroke-linecap="round">
          <path d="M32 6v7M32 51v7M6 32h7M51 32h7M13.6 13.6l5 5M45.4 45.4l5 5M50.4 13.6l-5 5M18.6 45.4l-5 5"/>
        </g>
      </g>
    </svg>`,
    moon: `<svg viewBox="0 0 64 64" fill="none">
      <path d="M43 40.5A17 17 0 0 1 23.5 21a17.1 17.1 0 0 1 1.7-7.4A18 18 0 1 0 50.4 38.8 17.1 17.1 0 0 1 43 40.5Z" fill="#E2E8F0"/>
      <circle cx="46" cy="18" r="2.2" fill="#FDE047"/>
      <circle cx="52" cy="27" r="1.5" fill="#FDE047"/>
    </svg>`,
    "partly-day": `<svg viewBox="0 0 64 64" fill="none">
      <circle cx="24" cy="23" r="10" fill="#FDE047"/>
      <path class="svg-bob" d="M22 48h23a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 30.5 9.5 9.5 0 0 0 22 48Z" fill="#F8FAFC"/>
    </svg>`,
    "partly-night": `<svg viewBox="0 0 64 64" fill="none">
      <path d="M28 29a10 10 0 0 1-11-11 10 10 0 0 1 1-4.3A10.5 10.5 0 1 0 32.3 28a10 10 0 0 1-4.3 1Z" fill="#CBD5E1"/>
      <path class="svg-bob" d="M22 48h23a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 30.5 9.5 9.5 0 0 0 22 48Z" fill="#F1F5F9"/>
    </svg>`,
    cloud: `<svg viewBox="0 0 64 64" fill="none">
      <path class="svg-bob" d="M19 47h27a11 11 0 0 0 1.5-21.9A14 14 0 0 0 20.3 28 10 10 0 0 0 19 47Z" fill="#E2E8F0"/>
    </svg>`,
    fog: `<svg viewBox="0 0 64 64" fill="none">
      <path class="svg-bob" d="M18 37h28a9 9 0 0 0 1-17.9A12 12 0 0 0 23.5 21 8.5 8.5 0 0 0 18 37Z" fill="#CBD5E1"/>
      <path d="M14 44h36M18 51h28" stroke="#94A3B8" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`,
    rain: `<svg viewBox="0 0 64 64" fill="none">
      <path class="svg-bob" d="M18 38h28a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 20.5 9.5 9.5 0 0 0 18 38Z" fill="#CBD5E1"/>
      <g stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round">
        <path class="svg-drop" d="M22 44l-2.5 8"/>
        <path class="svg-drop" d="M32 44l-2.5 8"/>
        <path class="svg-drop" d="M42 44l-2.5 8"/>
      </g>
    </svg>`,
    snow: `<svg viewBox="0 0 64 64" fill="none">
      <path class="svg-bob" d="M18 38h28a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 20.5 9.5 9.5 0 0 0 18 38Z" fill="#E2E8F0"/>
      <circle class="svg-drop" cx="23" cy="47" r="2.8" fill="#BAE6FD"/>
      <circle class="svg-drop" cx="33" cy="50" r="2.8" fill="#BAE6FD"/>
      <circle class="svg-drop" cx="42" cy="46" r="2.8" fill="#BAE6FD"/>
    </svg>`,
    storm: `<svg viewBox="0 0 64 64" fill="none">
      <path class="svg-bob" d="M18 38h28a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 20.5 9.5 9.5 0 0 0 18 38Z" fill="#94A3B8"/>
      <path class="svg-flash" d="M34 38l-6 10h6l-4 10 11-13h-6l4-7Z" fill="#FACC15"/>
    </svg>`
  };
  return icons[type] || icons.cloud;
}

// ---------------- Helpers & Number Count-Up ----------------
function toUnitVal(celsius) {
  return state.unit === "F" ? (celsius * 9) / 5 + 32 : celsius;
}

function formatTemp(celsius) {
  if (celsius === undefined || celsius === null) return "--°";
  return `${Math.round(toUnitVal(celsius))}°`;
}

function animateNumber(el, targetVal, suffix = "°", duration = 450) {
  const startVal = parseFloat(el.dataset.num ?? targetVal);
  el.dataset.num = targetVal;
  const startTime = performance.now();

  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(startVal + (targetVal - startVal) * eased);
    el.textContent = `${current}${suffix}`;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function getWindCompass(deg) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}

function formatHourLabel(isoStr) {
  return new Date(isoStr).toLocaleTimeString([], { hour: "numeric", hour12: true });
}

function showError(msg) {
  els.errorMessage.textContent = msg;
  els.errorBanner.classList.remove("hidden");
}
function hideError() {
  els.errorBanner.classList.add("hidden");
}

// ---------------- Fetch Weather ----------------
async function fetchWeather(showLoader = true) {
  if (showLoader) els.dashboardGrid.classList.add("loading");
  els.refreshIcon.classList.add("spin");
  hideError();

  const { lat, lon } = state.city;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,weather_code,precipitation_probability` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max` +
    `&timezone=auto&forecast_days=6`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`API Error (${res.status})`);
    state.weatherData = await res.json();
    localStorage.setItem("skypulse_last_city", JSON.stringify(state.city));
    state.countdown = 60;
    renderDashboard();
  } catch (err) {
    showError(`Could not fetch weather: ${err.message}`);
  } finally {
    els.dashboardGrid.classList.remove("loading");
    els.refreshIcon.classList.remove("spin");
  }
}

// ---------------- Render Dashboard ----------------
function renderDashboard() {
  const data = state.weatherData;
  if (!data) return;

  const { current, daily, hourly } = data;
  const meta = getWeatherMeta(current.weather_code, current.is_day);

  document.body.className = meta.theme;
  state.particleMode = meta.particles;

  els.cityName.textContent = state.city.name;
  els.countryBadge.textContent = state.city.country || "GLOBAL";
  els.heroIcon.innerHTML = getWeatherSVG(meta.icon);

  animateNumber(els.currentTemp, Math.round(toUnitVal(current.temperature_2m)), "°");
  els.weatherDesc.textContent = meta.label;
  els.feelsLike.textContent = `Feels like ${formatTemp(current.apparent_temperature)}`;
  els.todayHighLow.textContent = `H: ${formatTemp(daily.temperature_2m_max[0])} · L: ${formatTemp(daily.temperature_2m_min[0])}`;

  const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  els.lastUpdated.textContent = `Synced ${nowStr}`;
  updateCityLocalClock();

  renderSunArc(daily.sunrise[0], daily.sunset[0]);

  // Metrics
  animateNumber(els.humidityVal, current.relative_humidity_2m, "%");
  els.humidityBar.style.width = `${current.relative_humidity_2m}%`;

  const windSpeed = state.unit === "F"
    ? Math.round(current.wind_speed_10m * 0.621371)
    : Math.round(current.wind_speed_10m);
  els.windVal.textContent = `${windSpeed} ${state.unit === "F" ? "mph" : "km/h"}`;
  els.windDirArrow.style.transform = `rotate(${current.wind_direction_10m}deg)`;
  els.windDirText.textContent = `${getWindCompass(current.wind_direction_10m)} (${current.wind_direction_10m}°)`;

  const uv = daily.uv_index_max[0];
  els.uvVal.textContent = uv.toFixed(1);
  els.uvBar.style.width = `${Math.min(100, (uv / 11) * 100)}%`;
  els.uvText.textContent = uv < 3 ? "Low" : uv < 6 ? "Moderate" : uv < 8 ? "High" : "Very High";

  els.pressureVal.textContent = `${Math.round(current.surface_pressure)} hPa`;
  els.pressureText.textContent = current.surface_pressure >= 1013 ? "High · Stable" : "Low · Unsettled";

  renderHourlyForecast(hourly, current.time);
  renderFiveDayForecast(daily);
  renderSavedCities();
}

function updateCityLocalClock() {
  if (!state.weatherData?.timezone) return;
  try {
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: state.weatherData.timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(new Date());
    els.localTime.textContent = `${formatted}`;
  } catch {
    els.localTime.textContent = new Date().toLocaleString();
  }
}

function renderSunArc(sunriseISO, sunsetISO) {
  const sunrise = new Date(sunriseISO);
  const sunset = new Date(sunsetISO);
  const now = new Date();

  els.sunriseTime.textContent = sunrise.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  els.sunsetTime.textContent = sunset.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const progress = Math.max(0, Math.min(1, (now - sunrise) / (sunset - sunrise)));
  const totalLen = 213.6; // pi * 68
  els.sunArcProgress.style.strokeDasharray = `${totalLen}`;
  els.sunArcProgress.style.strokeDashoffset = `${totalLen * (1 - progress)}`;

  const angle = Math.PI * (1 - progress);
  els.sunDot.setAttribute("cx", (80 + 68 * Math.cos(angle)).toFixed(1));
  els.sunDot.setAttribute("cy", (62 - 68 * Math.sin(angle)).toFixed(1));
}

// ---------------- Smooth Proportioned 24h Bezier Chart ----------------
let cachedHourlySlice = null;

function renderHourlyForecast(hourly, currentTimeISO) {
  const startIdx = Math.max(0, hourly.time.findIndex((t) => t >= currentTimeISO.slice(0, 13)));
  const sliceEnd = startIdx + 24;

  cachedHourlySlice = {
    times: hourly.time.slice(startIdx, sliceEnd),
    temps: hourly.temperature_2m.slice(startIdx, sliceEnd),
    codes: hourly.weather_code.slice(startIdx, sliceEnd),
    rain: hourly.precipitation_probability.slice(startIdx, sliceEnd)
  };

  drawHourlySVG();

  const { times, temps, codes, rain } = cachedHourlySlice;
  els.hourlyStrip.innerHTML = times
    .map((t, idx) => {
      const meta = getWeatherMeta(codes[idx], 1);
      const label = idx === 0 ? "Now" : formatHourLabel(t);
      return `
        <button class="hour-pill ${idx === state.selectedHourIdx ? "active" : ""}" data-hour-idx="${idx}">
          <span>${label}</span>
          ${getWeatherSVG(meta.icon)}
          <strong>${formatTemp(temps[idx])}</strong>
          <span class="hour-rain">💧 ${rain[idx] ?? 0}%</span>
        </button>
      `;
    })
    .join("");

  els.hourlyStrip.querySelectorAll(".hour-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectHour(Number(btn.dataset.hourIdx));
    });
  });
}

function selectHour(idx) {
  if (!cachedHourlySlice) return;
  state.selectedHourIdx = idx;
  const { times, temps, codes, rain } = cachedHourlySlice;
  const meta = getWeatherMeta(codes[idx], 1);
  const label = idx === 0 ? "Now" : formatHourLabel(times[idx]);
  els.hourlyHoverInfo.textContent = `${label} · ${formatTemp(temps[idx])} · ${meta.label} · ${rain[idx] ?? 0}% rain`;

  els.hourlyStrip.querySelectorAll(".hour-pill").forEach((p, i) => {
    p.classList.toggle("active", i === idx);
  });
  drawHourlySVG();
}

function drawHourlySVG() {
  if (!cachedHourlySlice) return;
  const { temps, times, rain } = cachedHourlySlice;

  const rect = els.chartWrapper.getBoundingClientRect();
  const W = Math.max(320, Math.round(rect.width));
  const H = 150;
  els.hourlyChart.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const padX = 22;
  const padTop = 32;
  const padBottom = 20;
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const range = maxT - minT || 1;

  const pts = temps.map((t, i) => ({
    x: padX + (i / (temps.length - 1)) * (W - padX * 2),
    y: padTop + ((maxT - t) / range) * (H - padTop - padBottom),
    t,
    i
  }));

  // Smooth Cubic Bezier path
  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${H - 6} L ${pts[0].x} ${H - 6} Z`;
  const sel = pts[state.selectedHourIdx] || pts[0];

  els.hourlyChart.innerHTML = `
    <defs>
      <linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.4" />
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0" />
      </linearGradient>
    </defs>
    <path d="${areaPath}" fill="url(#tempArea)" />
    <path d="${linePath}" fill="none" stroke="#38bdf8" stroke-width="2.8" stroke-linecap="round" />
    <line x1="${sel.x}" y1="12" x2="${sel.x}" y2="${H - 6}" stroke="rgba(255,255,255,0.22)" stroke-dasharray="3 3" />
    ${pts
      .filter((_, idx) => idx % 4 === 0 || idx === state.selectedHourIdx)
      .map(
        (p) => `
      <circle cx="${p.x}" cy="${p.y}" r="${p.i === state.selectedHourIdx ? 5.5 : 3.5}"
        fill="${p.i === state.selectedHourIdx ? "#fde047" : "#ffffff"}"
        stroke="#0f172a" stroke-width="1.5" />
      <text x="${p.x}" y="${p.y - 11}" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="700">
        ${formatTemp(p.t)}
      </text>
    `
      )
      .join("")}
  `;

  // Hover Crosshair interaction
  els.chartWrapper.onmousemove = (e) => {
    const r = els.chartWrapper.getBoundingClientRect();
    const relX = Math.max(padX, Math.min(W - padX, e.clientX - r.left));
    const ratio = (relX - padX) / (W - padX * 2);
    const idx = Math.round(ratio * (pts.length - 1));
    if (idx !== state.selectedHourIdx) selectHour(idx);

    const p = pts[idx];
    const label = idx === 0 ? "Now" : formatHourLabel(times[idx]);
    els.chartTooltip.innerHTML = `<strong>${label}</strong> · ${formatTemp(p.t)} · 💧 ${rain[idx] ?? 0}%`;
    els.chartTooltip.style.left = `${Math.max(60, Math.min(W - 60, p.x))}px`;
    els.chartTooltip.classList.remove("hidden");
  };

  els.chartWrapper.onmouseleave = () => {
    els.chartTooltip.classList.add("hidden");
  };
}

new ResizeObserver(() => drawHourlySVG()).observe(els.chartWrapper);

// ---------------- 5-Day Forecast ----------------
function renderFiveDayForecast(daily) {
  const indices = [1, 2, 3, 4, 5];
  const weekMin = Math.min(...indices.map((i) => daily.temperature_2m_min[i]));
  const weekMax = Math.max(...indices.map((i) => daily.temperature_2m_max[i]));
  const totalRange = weekMax - weekMin || 1;

  els.forecastList.innerHTML = indices
    .map((i) => {
      const date = new Date(daily.time[i] + "T12:00:00");
      const dayName = i === 1 ? "Tomorrow" : date.toLocaleDateString("en-US", { weekday: "short" });
      const meta = getWeatherMeta(daily.weather_code[i], 1);
      const minT = daily.temperature_2m_min[i];
      const maxT = daily.temperature_2m_max[i];
      const rainProb = daily.precipitation_probability_max[i] ?? 0;

      const leftPct = ((minT - weekMin) / totalRange) * 100;
      const widthPct = Math.max(14, ((maxT - minT) / totalRange) * 100);

      return `
        <div class="forecast-row ${state.selectedDayIdx === i ? "selected" : ""}" data-day-idx="${i}">
          <div>
            <span class="forecast-day">${dayName}</span>
            <span class="forecast-rain-tag">💧 ${rainProb}%</span>
          </div>
          <div class="forecast-icon">${getWeatherSVG(meta.icon)}</div>
          <div class="temp-range-bar">
            <div class="temp-range-fill" style="left:${leftPct}%; width:${widthPct}%;"></div>
          </div>
          <div class="forecast-temps">
            ${formatTemp(maxT)}<span>${formatTemp(minT)}</span>
          </div>
        </div>
      `;
    })
    .join("");

  els.forecastList.querySelectorAll(".forecast-row").forEach((row) => {
    row.addEventListener("click", () => {
      state.selectedDayIdx = Number(row.dataset.dayIdx);
      renderFiveDayForecast(daily);
      showDayDetail(daily, state.selectedDayIdx);
    });
  });

  showDayDetail(daily, state.selectedDayIdx);
}

function showDayDetail(daily, idx) {
  const safeIdx = idx >= 1 && idx <= 5 ? idx : 1;
  const date = new Date(daily.time[safeIdx] + "T12:00:00");
  const meta = getWeatherMeta(daily.weather_code[safeIdx], 1);
  const daylightHrs = ((new Date(daily.sunset[safeIdx]) - new Date(daily.sunrise[safeIdx])) / 3600000).toFixed(1);

  els.dayDetailBox.classList.remove("hidden");
  els.detailDayTitle.textContent = date.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  els.detailCondition.textContent = meta.label;
  els.detailRain.textContent = `${daily.precipitation_probability_max[safeIdx] ?? 0}%`;
  els.detailUv.textContent = daily.uv_index_max[safeIdx].toFixed(1);
  els.detailDaylight.textContent = `${daylightHrs} hrs`;
}

// ---------------- City Autocomplete & Keyboard Shortcuts ----------------
let searchTimeout = null;
let currentSuggestions = [];

els.cityInput.addEventListener("input", () => {
  const query = els.cityInput.value.trim();
  clearTimeout(searchTimeout);
  state.activeSuggestionIdx = -1;

  if (query.length < 2) {
    els.suggestionsList.classList.add("hidden");
    return;
  }
  searchTimeout = setTimeout(() => fetchCitySuggestions(query), 250);
});

els.cityInput.addEventListener("keydown", (e) => {
  const items = els.suggestionsList.querySelectorAll("li");
  if (!items.length || els.suggestionsList.classList.contains("hidden")) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    state.activeSuggestionIdx = (state.activeSuggestionIdx + 1) % items.length;
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    state.activeSuggestionIdx = (state.activeSuggestionIdx - 1 + items.length) % items.length;
  } else if (e.key === "Enter" && state.activeSuggestionIdx >= 0) {
    e.preventDefault();
    pickSuggestion(state.activeSuggestionIdx);
    return;
  } else if (e.key === "Escape") {
    els.suggestionsList.classList.add("hidden");
    return;
  }

  items.forEach((li, i) => li.classList.toggle("highlighted", i === state.activeSuggestionIdx));
});

// Press "/" anywhere to focus search
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== els.cityInput) {
    e.preventDefault();
    els.cityInput.focus();
  }
});

async function fetchCitySuggestions(query) {
  if (state.searchAbortController) state.searchAbortController.abort();
  state.searchAbortController = new AbortController();

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
    const res = await fetch(url, { signal: state.searchAbortController.signal });
    const data = await res.json();
    currentSuggestions = data.results || [];

    if (!currentSuggestions.length) {
      els.suggestionsList.innerHTML = `<li><span>No cities found</span></li>`;
      els.suggestionsList.classList.remove("hidden");
      return;
    }

    els.suggestionsList.innerHTML = currentSuggestions
      .map(
        (c, idx) => `
      <li data-idx="${idx}" role="option">
        <span><strong>${c.name}</strong>${c.admin1 ? `, ${c.admin1}` : ""}</span>
        <span class="suggestion-meta">${c.country_code || ""}</span>
      </li>`
      )
      .join("");
    els.suggestionsList.classList.remove("hidden");

    els.suggestionsList.querySelectorAll("li").forEach((li) => {
      li.addEventListener("click", () => pickSuggestion(Number(li.dataset.idx)));
    });
  } catch (err) {
    if (err.name !== "AbortError") els.suggestionsList.classList.add("hidden");
  }
}

function pickSuggestion(idx) {
  const picked = currentSuggestions[idx];
  if (!picked) return;
  state.city = {
    name: picked.name,
    country: picked.country_code || "",
    lat: picked.latitude,
    lon: picked.longitude
  };
  state.selectedDayIdx = 1;
  state.selectedHourIdx = 0;
  els.cityInput.value = "";
  els.suggestionsList.classList.add("hidden");
  fetchWeather(true);
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrapper")) els.suggestionsList.classList.add("hidden");
});

// ---------------- Geolocation & Saved Cities ----------------
els.geoBtn.addEventListener("click", () => {
  if (!navigator.geolocation) return showError("Geolocation not supported.");
  navigator.geolocation.getCurrentPosition(
    async ({ coords }) => {
      let name = "My Location";
      let country = "GPS";
      try {
        const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`);
        const g = await r.json();
        name = g.city || g.locality || name;
        country = g.countryCode || country;
      } catch {}
      state.city = { name, country, lat: coords.latitude, lon: coords.longitude };
      fetchWeather(true);
    },
    () => showError("Location permission denied.")
  );
});

function isCurrentCityPinned() {
  return state.savedCities.some(
    (c) => Math.abs(c.lat - state.city.lat) < 0.05 && Math.abs(c.lon - state.city.lon) < 0.05
  );
}

function renderSavedCities() {
  els.savedCitiesList.innerHTML = state.savedCities
    .map((c, idx) => {
      const active = Math.abs(c.lat - state.city.lat) < 0.05 && Math.abs(c.lon - state.city.lon) < 0.05;
      return `<button class="city-chip ${active ? "active" : ""}" data-idx="${idx}">${c.name}</button>`;
    })
    .join("");

  els.savedCitiesList.querySelectorAll(".city-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.city = state.savedCities[Number(btn.dataset.idx)];
      state.selectedDayIdx = 1;
      state.selectedHourIdx = 0;
      fetchWeather(true);
    });
  });

  const pinned = isCurrentCityPinned();
  els.pinCityBtn.classList.toggle("pinned", pinned);
  els.pinBtnText.textContent = pinned ? "Pinned" : "Pin City";
}

els.pinCityBtn.addEventListener("click", () => {
  if (isCurrentCityPinned()) {
    if (state.savedCities.length <= 1) return;
    state.savedCities = state.savedCities.filter(
      (c) => !(Math.abs(c.lat - state.city.lat) < 0.05 && Math.abs(c.lon - state.city.lon) < 0.05)
    );
  } else {
    state.savedCities.push({ ...state.city });
  }
  localStorage.setItem("skypulse_saved_cities", JSON.stringify(state.savedCities));
  renderSavedCities();
});

// ---------------- Controls & Live Timer ----------------
document.querySelectorAll(".unit-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.unit = btn.dataset.unit;
    document.querySelectorAll(".unit-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    renderDashboard();
  });
});

els.refreshBtn.addEventListener("click", () => fetchWeather(false));
els.dismissErrorBtn.addEventListener("click", hideError);

els.liveToggleBtn.addEventListener("click", () => {
  state.autoRefresh = !state.autoRefresh;
  els.liveToggleBtn.classList.toggle("active", state.autoRefresh);
  els.liveStatusText.textContent = state.autoRefresh ? `LIVE • ${state.countdown}s` : "PAUSED";
});

setInterval(() => {
  updateCityLocalClock();
  if (state.autoRefresh) {
    state.countdown -= 1;
    if (state.countdown <= 0) {
      state.countdown = 60;
      fetchWeather(false);
    }
    els.liveStatusText.textContent = `LIVE • ${state.countdown}s`;
  }
}, 1000);

// ---------------- Live Animated Weather Particles Canvas ----------------
(function initParticles() {
  const canvas = document.getElementById("weatherCanvas");
  const ctx = canvas.getContext("2d");
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const particles = Array.from({ length: 65 }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 2.2 + 0.8,
    speed: Math.random() * 1.8 + 0.6,
    alpha: Math.random() * 0.5 + 0.2
  }));

  function loop() {
    ctx.clearRect(0, 0, w, h);
    const mode = state.particleMode;

    for (const p of particles) {
      if (mode === "rain" || mode === "storm") {
        ctx.strokeStyle = `rgba(125, 211, 252, ${p.alpha * 0.7})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 2, p.y + 12);
        ctx.stroke();
        p.y += p.speed * 5.5;
        p.x -= 1;
      } else if (mode === "snow") {
        ctx.fillStyle = `rgba(241, 245, 249, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.2, 0, Math.PI * 2);
        ctx.fill();
        p.y += p.speed * 0.9;
        p.x += Math.sin(p.y * 0.02) * 0.6;
      } else if (mode === "clear-night") {
        const twinkle = 0.25 + 0.45 * Math.abs(Math.sin(Date.now() * 0.001 + p.x));
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.28})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.8, 0, Math.PI * 2);
        ctx.fill();
        p.y -= p.speed * 0.25;
        p.x += p.speed * 0.15;
      }

      if (p.y > h + 20) { p.y = -15; p.x = Math.random() * w; }
      if (p.y < -20) { p.y = h + 15; p.x = Math.random() * w; }
      if (p.x > w + 20) p.x = -10;
      if (p.x < -20) p.x = w + 10;
    }
    requestAnimationFrame(loop);
  }
  loop();
})();

// Boot
fetchWeather(true);