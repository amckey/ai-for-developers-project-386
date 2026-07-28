# Cal Clone

[![Hexlet check](https://github.com/amckey/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/amckey/ai-for-developers-project-386/actions)

Небольшой аналог Cal.com: владелец создает типы событий и видит предстоящие встречи, а гость выбирает свободное время и бронирует его без регистрации.

Проект следует Design First: [TypeSpec-контракт](api/main.tsp) является источником истины для HTTP API, а [доменная модель](docs/domain.md) фиксирует правила, которые не выражаются одной схемой.

## Текущий этап

Готовы доменная модель, API-контракт и интерфейс. Rails-бэкенд еще не реализован; frontend работает с Prism по примерам из OpenAPI.

## Стек

- **Контракт:** TypeSpec и OpenAPI.
- **Бэкенд:** Ruby on Rails в роли JSON API и PostgreSQL.
- **Фронтенд:** React, TypeScript, Vite и Mantine.
- **Разработка фронтенда до готовности бэкенда:** Prism, запускаемый по сгенерированному OpenAPI.

## Запуск интерфейса с Prism

Требуется Node.js 20.19+ или 22.12+; рекомендуется актуальная LTS-версия.

1. `npm install`
2. `npm run dev` — одновременно запустить Prism и Vite.
3. Открыть `http://localhost:5173`.

Оба процесса выводят помеченные логи в один терминал и вместе останавливаются по `Ctrl+C`. Отдельные команды `npm run mock:api` и `npm run dev:frontend` остаются доступны для раздельной отладки.

Vite отправляет относительные запросы `/api` в Prism на `http://127.0.0.1:4010`, поэтому отдельная настройка CORS не нужна. Prism возвращает статические примеры контракта: он не сохраняет результаты `POST` и не пересчитывает слоты.

После появления Rails API frontend можно запустить без изменений исходного кода:

`API_PROXY_TARGET=http://localhost:3000 npm run dev:frontend`

## Страницы

- `/` — публичный каталог типов встреч.
- `/event-types/:eventTypeId` — выбор слота, контакты гостя и подтверждение записи.
- `/admin/bookings` — предстоящие встречи владельца.
- `/admin/event-types/new` — создание типа встречи.

Административные страницы намеренно не защищены в первой учебной версии.

## Проверки

- `npm run check` — проверить TypeSpec.
- `npm run build:api` — сгенерировать OpenAPI.
- `npm run generate:api-types` — обновить `frontend/src/api/schema.d.ts` из OpenAPI.
- `npm run lint:frontend` — запустить Oxlint.
- `npm run test:frontend` — запустить Vitest.
- `npm run build:frontend` — обновить API-типы, проверить TypeScript и собрать frontend.

## План реализации

1. **Контракт (готово):** домен, TypeSpec, OpenAPI и матрица сценариев.
2. **Фронтенд (готово):** React + TypeScript + Vite + Mantine, типизированный по OpenAPI.
3. **Бэкенд:** Ruby on Rails API, PostgreSQL, транзакционная защита от пересечений, тесты запросов по контракту.
4. **Приемка:** проверка OpenAPI, доменных инвариантов и сквозных сценариев гостя и владельца.

## Документы

- [API-контракт](api/main.tsp)
- [Доменная модель и покрытие сценариев](docs/domain.md)
- [Правила для агентов](AGENTS.md)
