const DEFAULT_PLACE = {
  id: "chengdu",
  name: "成都",
  latitude: 30.5728,
  longitude: 104.0668,
  admin1: "四川省",
  country: "中国",
  timezone: "Asia/Shanghai",
};

const state = {
  unit: "c",
  place: DEFAULT_PLACE,
  days: [],
};

const nodes = {
  cityName: document.querySelector("#cityName"),
  locationLine: document.querySelector("#locationLine"),
  weatherGlyph: document.querySelector("#weatherGlyph"),
  currentTemp: document.querySelector("#currentTemp"),
  maxTemp: document.querySelector("#maxTemp"),
  minTemp: document.querySelector("#minTemp"),
  avgTemp: document.querySelector("#avgTemp"),
  statusLine: document.querySelector("#statusLine"),
  resultList: document.querySelector("#resultList"),
  forecastGrid: document.querySelector("#forecastGrid"),
  forecastTitle: document.querySelector("#forecastTitle"),
  dateRange: document.querySelector("#dateRange"),
  searchForm: document.querySelector("#searchForm"),
  searchInput: document.querySelector("#citySearch"),
  unitButtons: document.querySelectorAll(".unit-button"),
};

const weatherMap = {
  0: { glyph: "☀", label: "晴" },
  1: { glyph: "🌤", label: "大部晴朗" },
  2: { glyph: "⛅", label: "多云" },
  3: { glyph: "☁", label: "阴" },
  45: { glyph: "🌫", label: "雾" },
  48: { glyph: "🌫", label: "雾凇" },
  51: { glyph: "🌦", label: "小毛毛雨" },
  53: { glyph: "🌦", label: "毛毛雨" },
  55: { glyph: "🌧", label: "强毛毛雨" },
  61: { glyph: "🌧", label: "小雨" },
  63: { glyph: "🌧", label: "中雨" },
  65: { glyph: "🌧", label: "大雨" },
  80: { glyph: "🌦", label: "阵雨" },
  81: { glyph: "🌧", label: "阵雨" },
  82: { glyph: "⛈", label: "强阵雨" },
  95: { glyph: "⛈", label: "雷雨" },
  96: { glyph: "⛈", label: "雷雨伴冰雹" },
  99: { glyph: "⛈", label: "强雷雨伴冰雹" },
};

function formatTemp(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "--°";
  const temp = state.unit === "f" ? value * 1.8 + 32 : value;
  return `${Math.round(temp)}°`;
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
  }).format(date);
}

function formatWeekday(dateString) {
  const date = new Date(`${dateString}T00:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(date);
}

function normalizePlace(result) {
  return {
    id: result.id,
    name: result.name,
    latitude: result.latitude,
    longitude: result.longitude,
    admin1: result.admin1 || result.admin2 || "",
    country: result.country || "中国",
    timezone: result.timezone || "Asia/Shanghai",
  };
}

function normalizeNominatimPlace(result) {
  const parts = result.display_name
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    id: `osm-${result.osm_type}-${result.osm_id}`,
    name: result.name || parts[0] || "中国地点",
    latitude: Number(result.lat),
    longitude: Number(result.lon),
    admin1: parts.slice(-3, -1).join(" · "),
    country: "中国",
    timezone: "Asia/Shanghai",
    source: "osm",
    rank: Number(result.place_rank || 99),
    importance: Number(result.importance || 0),
  };
}

function describePlace(place) {
  return [place.admin1, place.country].filter(Boolean).join(" · ");
}

function getWeatherMeta(code) {
  return weatherMap[code] || { glyph: "☁", label: "天气" };
}

function fitCityTitle(name) {
  const length = Array.from(name).length;
  let size = "clamp(56px, 12vw, 128px)";

  if (length > 8) {
    size = "clamp(30px, 4.4vw, 48px)";
  } else if (length > 5) {
    size = "clamp(34px, 5vw, 58px)";
  } else if (length > 3) {
    size = "clamp(48px, 8vw, 98px)";
  }

  nodes.cityName.style.fontSize = size;
  nodes.cityName.style.lineHeight = length > 5 ? "1.03" : "0.95";
}

function setStatus(message, tone = "normal") {
  nodes.statusLine.textContent = message;
  nodes.statusLine.dataset.tone = tone;
}

function renderLoading() {
  nodes.forecastGrid.innerHTML = '<div class="loading-card">正在加载温度数据...</div>';
}

function renderError(message) {
  nodes.forecastGrid.innerHTML = `<div class="error-card">${message}</div>`;
}

function renderForecast() {
  if (!state.days.length) {
    renderError("还没有可显示的温度数据。");
    return;
  }

  const latest = state.days[state.days.length - 1];
  const meta = getWeatherMeta(latest.weatherCode);
  const title = `${state.place.name}最近 15 天温度`;
  const range = `${formatDate(state.days[0].date)} - ${formatDate(latest.date)}`;

  nodes.cityName.textContent = state.place.name;
  fitCityTitle(state.place.name);
  nodes.searchInput.value = state.place.name;
  nodes.locationLine.textContent = describePlace(state.place);
  nodes.weatherGlyph.textContent = meta.glyph;
  nodes.currentTemp.textContent = formatTemp(latest.mean);
  nodes.maxTemp.textContent = formatTemp(latest.max);
  nodes.minTemp.textContent = formatTemp(latest.min);
  nodes.avgTemp.textContent = formatTemp(latest.mean);
  nodes.forecastTitle.textContent = title;
  nodes.dateRange.textContent = `${range} · ${state.unit === "c" ? "摄氏度" : "华氏度"}`;

  const globalMin = Math.min(...state.days.map((day) => day.min));
  const globalMax = Math.max(...state.days.map((day) => day.max));
  const spread = Math.max(globalMax - globalMin, 1);
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  nodes.forecastGrid.innerHTML = state.days
    .map((day) => {
      const width = Math.max(((day.max - day.min) / spread) * 100, 12);
      const metaForDay = getWeatherMeta(day.weatherCode);
      const todayClass = day.date === todayIso ? " today" : "";

      return `
        <article class="forecast-card${todayClass}">
          <div class="card-date">
            <strong>${formatDate(day.date)}</strong>
            <span>${formatWeekday(day.date)}</span>
          </div>
          <div class="card-weather" title="${metaForDay.label}">
            <span aria-hidden="true">${metaForDay.glyph}</span>
            <span class="mean-temp">${formatTemp(day.mean)}</span>
          </div>
          <div class="range-row">
            <span>${formatTemp(day.min)}</span>
            <span class="range-bar" aria-hidden="true">
              <span class="range-fill" style="transform: scaleX(${width / 100})"></span>
            </span>
            <span>${formatTemp(day.max)}</span>
          </div>
        </article>
      `;
    })
    .join("");
}

async function fetchWeather(place) {
  state.place = place;
  renderLoading();
  setStatus(`正在加载${place.name}温度...`);

  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    daily: "temperature_2m_max,temperature_2m_min,temperature_2m_mean,weather_code",
    past_days: "14",
    forecast_days: "1",
    timezone: place.timezone || "Asia/Shanghai",
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error("天气接口请求失败");
  const payload = await response.json();
  const daily = payload.daily;

  state.days = daily.time.map((date, index) => ({
    date,
    max: daily.temperature_2m_max[index],
    min: daily.temperature_2m_min[index],
    mean: daily.temperature_2m_mean[index],
    weatherCode: daily.weather_code[index],
  }));

  renderForecast();
  setStatus(`${place.name}温度已更新，共 ${state.days.length} 天。`);
}

async function searchPlaces(query) {
  const coordinatePlace = parseCoordinatePlace(query);
  if (coordinatePlace) return [coordinatePlace];

  const params = new URLSearchParams({
    name: query,
    count: "10",
    language: "zh",
    format: "json",
  });

  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  if (!response.ok) throw new Error("城市搜索失败");
  const payload = await response.json();
  const openMeteoResults = (payload.results || [])
    .filter((item) => item.country_code === "CN")
    .map(normalizePlace);

  if (openMeteoResults.length) return openMeteoResults;

  return searchOpenStreetMapPlaces(query);
}

function parseCoordinatePlace(query) {
  const match = query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,， ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!match) return null;

  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  const inChinaBounds = latitude >= 18 && latitude <= 54 && longitude >= 73 && longitude <= 135;
  if (!inChinaBounds) return null;

  return {
    id: `coordinates-${latitude}-${longitude}`,
    name: "坐标位置",
    latitude,
    longitude,
    admin1: `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`,
    country: "中国",
    timezone: "Asia/Shanghai",
  };
}

async function searchOpenStreetMapPlaces(query) {
  const params = new URLSearchParams({
    format: "jsonv2",
    q: `${query}, 中国`,
    countrycodes: "cn",
    limit: "10",
    "accept-language": "zh-CN",
  });

  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!response.ok) throw new Error("地名搜索失败");
  const payload = await response.json();
  const compactQuery = query.replace(/\s/g, "");

  return payload
    .map(normalizeNominatimPlace)
    .filter((place) => Number.isFinite(place.latitude) && Number.isFinite(place.longitude))
    .sort((left, right) => {
      const leftNameHit = left.name.replace(/\s/g, "").includes(compactQuery) ? 1 : 0;
      const rightNameHit = right.name.replace(/\s/g, "").includes(compactQuery) ? 1 : 0;
      if (leftNameHit !== rightNameHit) return rightNameHit - leftNameHit;
      if (left.rank !== right.rank) return left.rank - right.rank;
      return right.importance - left.importance;
    })
    .slice(0, 8);
}

function renderResults(results) {
  if (!results.length) {
    nodes.resultList.innerHTML = "";
    setStatus("没有找到中国境内匹配地点，请换个名称试试。", "warning");
    return;
  }

  nodes.resultList.innerHTML = results
    .map(
      (place, index) => `
        <button class="result-button" type="button" data-index="${index}">
          <strong>${place.name}</strong>
          <span>${describePlace(place)} · ${place.latitude.toFixed(2)}, ${place.longitude.toFixed(2)}</span>
        </button>
      `,
    )
    .join("");

  nodes.resultList.querySelectorAll(".result-button").forEach((button) => {
    button.addEventListener("click", () => {
      const place = results[Number(button.dataset.index)];
      nodes.resultList.innerHTML = "";
      nodes.searchInput.value = place.name;
      fetchWeather(place).catch((error) => {
        setStatus(error.message, "error");
        renderError("温度数据加载失败，请稍后重试。");
      });
    });
  });

  setStatus(`找到 ${results.length} 个中国境内地点，选择一个切换。`);
}

nodes.searchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = nodes.searchInput.value.trim();

  if (!query) {
    setStatus("请输入城市、区县或地名。", "warning");
    nodes.searchInput.focus();
    return;
  }

  setStatus(`正在搜索“${query}”...`);
  nodes.resultList.innerHTML = "";

  try {
    const results = await searchPlaces(query);
    renderResults(results);
  } catch (error) {
    setStatus(error.message, "error");
  }
});

nodes.unitButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.unit = button.dataset.unit;
    nodes.unitButtons.forEach((unitButton) => {
      unitButton.classList.toggle("active", unitButton === button);
    });
    renderForecast();
  });
});

fetchWeather(DEFAULT_PLACE).catch((error) => {
  setStatus(error.message, "error");
  renderError("成都温度数据加载失败，请检查网络后刷新页面。");
});
