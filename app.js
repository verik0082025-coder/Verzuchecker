"use strict";
const STORAGE_KEY = "verzu-checker-local-records-v1";
const form = document.querySelector("#search-form");
const nicknameInput = document.querySelector("#nickname");
const searchButton = document.querySelector("#search-button");
const message = document.querySelector("#search-message");
const profileSection = document.querySelector("#profile-section");
const profileCard = document.querySelector("#profile-card");
const recordsResults = document.querySelector("#records-results");
const recordCount = document.querySelector("#record-count");
const csvInput = document.querySelector("#csv-file");

let officialRecords = [];
let lastSearch = "";

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}
function normaliseName(value) { return String(value || "").trim().toLowerCase(); }
function setMessage(text, type) {
  message.textContent = text;
  message.className = "message" + (type ? " " + type : "");
}
function setLoading(loading) {
  searchButton.disabled = loading;
  searchButton.querySelector("span").textContent = loading ? "ПОИСК..." : "ПРОВЕРИТЬ";
}
function readLocalRecords() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (error) { return []; }
}
function allRecords() { return officialRecords.concat(readLocalRecords()); }

function renderProfile(profile) {
  const dashedUuid = profile.id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
  const encodedId = encodeURIComponent(profile.id);
  const avatarUrl = "https://crafatar.com/avatars/" + encodedId + "?size=128&overlay";
  const skinUrl = "https://crafatar.com/renders/body/" + encodedId + "?size=180&overlay";
  profileCard.innerHTML =
    '<div class="profile-card">' +
      '<img class="avatar" id="profile-avatar" alt="Minecraft-аватар ' + escapeHtml(profile.name) + '" loading="lazy">' +
      '<div class="profile-main">' +
        '<div class="profile-name">' + escapeHtml(profile.name) + '</div>' +
        '<div class="profile-label">✓ ПРОФИЛЬ НАЙДЕН</div>' +
        '<div class="uuid-row">UUID: <span id="profile-uuid">' + escapeHtml(dashedUuid) + '</span> ' +
          '<button type="button" id="copy-uuid">КОПИРОВАТЬ</button></div>' +
        '<div class="profile-actions">' +
          '<a class="small-link" href="https://namemc.com/search?q=' + encodeURIComponent(profile.name) + '" target="_blank" rel="noopener noreferrer">NameMC ↗</a>' +
          '<a class="small-link" href="' + skinUrl + '" target="_blank" rel="noopener noreferrer">3D-модель ↗</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  const avatar = document.querySelector("#profile-avatar");
  avatar.src = avatarUrl;
  avatar.addEventListener("error", function () { avatar.style.opacity = ".25"; });
  profileSection.classList.remove("hidden");
  document.querySelector("#copy-uuid").addEventListener("click", async function () {
    const button = document.querySelector("#copy-uuid");
    try {
      await navigator.clipboard.writeText(dashedUuid);
      button.textContent = "СКОПИРОВАНО";
    } catch (error) { button.textContent = "НЕ УДАЛОСЬ"; }
  });
}

function renderRecords(username) {
  const key = normaliseName(username);
  const records = allRecords();
  const matches = records.filter(function (record) {
    return normaliseName(record.nickname) === key;
  });
  recordCount.textContent = records.length + " ЗАПИСЕЙ";

  if (!matches.length) {
    recordsResults.className = "records-results empty-state";
    recordsResults.innerHTML =
      '<div class="empty-symbol">∅</div>' +
      '<strong>Совпадений пока нет</strong>' +
      '<span>В подключённом наборе данных не найдено записей для этого ника. Это не доказывает, что игрок никогда не играл на других серверах.</span>';
    return;
  }

  recordsResults.className = "records-results record-list";
  recordsResults.innerHTML = matches.map(function (record) {
    const server = escapeHtml(record.server || "Сервер не указан");
    const date = escapeHtml(record.last_seen || record.first_seen || "Дата не указана");
    const source = escapeHtml(record.source || "Источник не указан");
    let link = "";
    if (record.url && /^https:\/\/[^\s]+$/i.test(record.url)) {
      link = '<a class="record-link" href="' + escapeHtml(record.url) + '" target="_blank" rel="noopener noreferrer">ОТКРЫТЬ ИСТОЧНИК ↗</a>';
    }
    return '<article class="record">' +
      '<div class="record-server">' + server + '</div>' +
      '<div class="record-date">' + date + '</div>' +
      '<div class="record-meta">Источник: <span class="record-source">' + source + '</span></div>' +
      link + '</article>';
  }).join("");
}

async function lookupProfile(name) {
  const response = await fetch("/api/profile/" + encodeURIComponent(name), {
    headers: { "Accept": "application/json" }
  });
  const body = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    const error = new Error(body.error || "Не удалось получить профиль.");
    error.status = response.status;
    throw error;
  }
  return body;
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  const name = nicknameInput.value.trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) {
    setMessage("Некорректный ник. Используй 3–16 латинских букв, цифр или символов _.", "error");
    return;
  }
  lastSearch = name;
  profileSection.classList.add("hidden");
  profileCard.replaceChildren();
  setMessage("Проверяем профиль Minecraft и локальные записи…");
  renderRecords(name);
  setLoading(true);
  try {
    const profile = await lookupProfile(name);
    renderProfile(profile);
    renderRecords(profile.name || name);
    setMessage("Профиль найден. Проверка серверных записей завершена.", "success");
  } catch (error) {
    if (error.status === 404) setMessage("Публичный Minecraft-профиль с таким ником не найден. Проверь написание.", "error");
    else if (error.status === 429) setMessage("Слишком много запросов. Подожди немного и повтори.", "error");
    else if (error.status === 503 || error.status === 502) setMessage("Источник профиля временно недоступен. Повтори попытку позже.", "error");
    else setMessage("Не удалось связаться с API профиля. Статическая версия на GitHub Pages не поддерживает серверный API профилей. Поиск по импортированным и опубликованным серверным записям остаётся доступен.", "error");
  } finally { setLoading(false); }
});

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(cell); cell = ""; }
    else if (char === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (char !== "\r") cell += char;
  }
  row.push(cell);
  if (row.some(function (value) { return value.trim(); })) rows.push(row);
  if (rows.length < 2) throw new Error("CSV пустой или содержит только заголовок.");

  const headers = rows[0].map(function (value) { return value.trim().toLowerCase(); });
  if (!headers.includes("nickname") || !headers.includes("server")) {
    throw new Error("В CSV обязательны столбцы nickname и server.");
  }
  const allowed = ["nickname", "server", "source", "first_seen", "last_seen", "url"];
  return rows.slice(1).map(function (cells) {
    const item = {};
    headers.forEach(function (header, index) {
      if (allowed.includes(header)) item[header] = (cells[index] || "").trim();
    });
    if (!/^[A-Za-z0-9_]{3,16}$/.test(item.nickname || "") || !item.server) return null;
    if (item.url && !/^https:\/\/[^\s]+$/i.test(item.url)) item.url = "";
    return item;
  }).filter(Boolean);
}

csvInput.addEventListener("change", async function () {
  const file = csvInput.files && csvInput.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    setMessage("CSV больше 2 МБ. Выбери файл меньшего размера.", "error");
    csvInput.value = "";
    return;
  }
  try {
    const imported = parseCsv(await file.text());
    const combined = readLocalRecords().concat(imported).slice(-10000);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(combined));
    recordCount.textContent = allRecords().length + " ЗАПИСЕЙ";
    setMessage("Импортировано записей: " + imported.length + ". Данные сохранены только в этом браузере.", "success");
    if (lastSearch) renderRecords(lastSearch);
  } catch (error) {
    setMessage(error.message || "Не удалось прочитать CSV.", "error");
  } finally { csvInput.value = ""; }
});

async function loadDataset() {
  try {
    const response = await fetch("./data/records.json", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json();
      officialRecords = Array.isArray(data.records) ? data.records : [];
    }
  } catch (error) { officialRecords = []; }
  recordCount.textContent = allRecords().length + " ЗАПИСЕЙ";
}
loadDataset();
