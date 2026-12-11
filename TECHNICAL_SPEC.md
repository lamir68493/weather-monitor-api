# Weather Monitor API — Technical Specification

Base URL локально: `http://localhost:3000`. Формат: JSON.

## GET /api/health
`200 OK`. Повертає `status`, `service`, `timestamp`.

## GET /api/weather?city={city}
`city` обов'язковий рядок, максимум 100 символів.
- `200 OK` — погода знайдена.
- `400 Bad Request` — параметр відсутній/некоректний.
- `404 Not Found` — місто не знайдено.
- `502 Bad Gateway` — помилка Open-Meteo.

Відповідь містить `location`, `current` (temperature, apparentTemperature, humidity, windSpeed, windDirection, precipitation, precipitationProbability, pressure, weatherCode) та масив `forecast` на 12 годин. Значення залежать від реальних даних Open-Meteo.

## GET /api/reports
Параметри: `page` — ціле >=1, default 1; `limit` — ціле 1..100, default 10.
Очікувана відповідь: `{ "page": 1, "limit": 2, "total": 5, "items": [] }`. `total` — загальна кількість збережених повідомлень. Нові повідомлення першими.
Некоректні параметри: `400 Bad Request`.

## POST /api/reports
Content-Type: application/json. Обов'язкові поля:
- `city`: непорожній рядок після trim, максимум 100 символів.
- `type`: `incorrect_data`, `missing_data`, `display_issue` або `other`.
- `message`: непорожній рядок після trim, максимум 1000 символів.

Успіх: `201 Created`; валідація: `400 Bad Request`; помилка збереження: `500 Internal Server Error`.
Успішна відповідь має `message` і `item` з `id`, `city`, `type`, `message`, `status`, `createdAt`.

## Загальні правила
Невідомий endpoint: `404`. Некоректний JSON: `400`. `id` унікальний, `createdAt` — ISO 8601.
