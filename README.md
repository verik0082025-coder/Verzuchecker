# VERZU CHECKER

Веб-приложение для поиска публичного Minecraft Java-профиля и сопоставления ника с разрешёнными серверными записями.

## Реализовано в первой версии

- Поиск текущего Minecraft Java-профиля по нику через Minecraft Services API с резервным запросом к Mojang API.
- Отображение текущего ника и UUID.
- Ссылки на NameMC и рендер аватара/модели через Crafatar.
- Поиск точных совпадений по `data/records.json`.
- Импорт CSV в браузер. Импортированные записи остаются в localStorage этого браузера.
- Адаптивный интерфейс для телефона и ПК.
- Сборка статических файлов в `dist/` и команда проверки синтаксиса JS.

## Важно о данных

В проекте намеренно нет поиска по похищенным базам, паролям, токенам, cookie, закрытым аккаунтам или другим секретам. Для серверных совпадений используй только наборы данных, на обработку которых у тебя есть право, либо открытые источники. В записях хранятся только ник, сервер, источник, дата и публичная ссылка.

Mojang больше не предоставляет старый публичный endpoint истории имён, поэтому приложение не заявляет, что показывает полную историю ников. Отсутствие совпадений в локальном наборе не означает, что игрок никогда не был на других серверах.

## Развёртывание сайта

Для полной работы API-функции нужен **Cloudflare Pages**: GitHub Pages не запускает серверные функции из папки `functions`.

1. Открой Cloudflare Dashboard → **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
2. Подключи GitHub и выбери репозиторий `verik0082025-coder/Verzuchecker`.
3. Framework preset: **None**.
4. Build command: `npm run build`.
5. Build output directory: `dist`.
6. Production branch: `main`.
7. Нажми **Save and Deploy**.

Cloudflare Pages обнаружит `functions/api/profile/[name].js` в корне репозитория. После публикации маршрут `/api/profile/Notch` будет делать запрос к публичному API профилей на серверной стороне. После подключения GitHub новые коммиты смогут автоматически развёртываться в Pages.

## CSV

Пример заголовков:

```csv
nickname,server,source,first_seen,last_seen,url
Notch,Example Server,Official public stats,2024-01-01,2024-02-01,https://example.com/player/notch
```

Файл-шаблон: `data/example-import.csv`.

Обязательные поля: `nickname` и `server`. Остальные необязательны. CSV импортируется локально в браузер, максимум 2 МБ.

## Команды

```bash
npm run build
npm run check
npx wrangler pages dev dist
```

## Структура

- `index.html` — интерфейс.
- `styles.css` — оформление.
- `app.js` — поиск, CSV-импорт и отображение.
- `functions/api/profile/[name].js` — серверная функция для публичного API профилей.
- `data/records.json` — основной набор серверных записей.
- `build.mjs` — сборка файлов сайта в `dist/`.
