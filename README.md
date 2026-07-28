# Cal Clone

[![Hexlet check](https://github.com/amckey/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/amckey/ai-for-developers-project-386/actions)

Небольшой аналог Cal.com: владелец создает типы событий и видит предстоящие встречи, а гость выбирает свободное время и бронирует его без регистрации.

[Опубликованное приложение](https://hexlet-cal-clone.onrender.com)

Проект следует Design First: [TypeSpec-контракт](api/main.tsp) является источником истины для HTTP API, а [доменная модель](docs/domain.md) фиксирует правила, которые не выражаются одной схемой.

## Текущий этап

Готовы доменная модель, API-контракт и интерфейс. Реализуется Rails-бэкенд с временным хранилищем в памяти; frontend также может работать с Prism по примерам из OpenAPI.

## Стек

- **Контракт:** TypeSpec и OpenAPI.
- **Бэкенд:** Ruby on Rails в роли JSON API; на текущем этапе данные хранятся в памяти одного процесса, PostgreSQL запланирован следующим этапом.
- **Фронтенд:** React, TypeScript, Vite и Mantine.
- **Разработка фронтенда до готовности бэкенда:** Prism, запускаемый по сгенерированному OpenAPI.

## Запуск в Docker

```sh
docker build -t cal-clone .
docker run --rm -e PORT=8080 -p 8080:8080 cal-clone
```

Приложение будет доступно на `http://localhost:8080`. Образ включает frontend и Rails API и автоматически запускает Puma на порту из `PORT`. Данные хранятся в памяти одного процесса и сбрасываются при перезапуске контейнера.

## Запуск интерфейса с Prism

Требуется Node.js 20.19+ или 22.12+; рекомендуется актуальная LTS-версия.

1. `npm install`
2. `npm run dev` — одновременно запустить Prism и Vite.
3. Открыть `http://localhost:5173`.

Оба процесса выводят помеченные логи в один терминал и вместе останавливаются по `Ctrl+C`. Отдельные команды `npm run mock:api` и `npm run dev:frontend` остаются доступны для раздельной отладки.

Vite отправляет относительные запросы `/api` в Prism на `http://127.0.0.1:4010`, поэтому отдельная настройка CORS не нужна. Prism возвращает статические примеры контракта: он не сохраняет результаты `POST` и не пересчитывает слоты.

После появления Rails API frontend можно запустить без изменений исходного кода:

`API_PROXY_TARGET=http://localhost:3000 npm run dev:frontend`

Rails API запускается командой `npm run dev:backend`. Таймзона и расписание владельца настраиваются переменными `OWNER_TIME_ZONE` (по умолчанию `Europe/Riga`), `OWNER_WORK_DAYS` (`1,2,3,4,5`), `OWNER_WORK_START` (`09:00`) и `OWNER_WORK_END` (`17:00`). После перезапуска добавленные типы и бронирования сбрасываются; несколько Rails workers на этом этапе не поддерживаются.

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
- `npm run dev:backend` — запустить Rails API на `http://localhost:3000`.
- `npm run test:backend` — запустить тесты Rails API.
- `npm run test:e2e` — запустить Playwright в Chromium против реальных Rails API и Vite.

Перед первым локальным E2E-запуском установите браузер: `npx playwright install chromium`. Playwright сам поднимает изолированные Rails и Vite на портах `3100` и `4173`, а после тестов останавливает их. Тесты выполняются одним worker: хранилище Rails находится в памяти одного процесса и является общим для всего запуска.

### Браузерные сценарии

Playwright проверяет все текущие пользовательские страницы и связывает действия владельца и гостя:

- каталог загружает, сортирует и фильтрует типы встреч;
- владелец валидирует и создает тип, а новый тип появляется в публичном каталоге;
- гость выбирает реальный рассчитанный слот, проходит валидацию контактов и получает подтверждение;
- созданное бронирование появляется в хронологическом списке владельца;
- занятый перед подтверждением слот обновляется без потери введенных контактов;
- страницы показывают состояния пустого списка, отсутствующего типа, отсутствия слотов, сетевой ошибки и успешного повтора;
- глобальная навигация и страница `404` возвращают пользователя к рабочему сценарию.

Основные сценарии проходят через Vite proxy к настоящему Rails API. Только состояния, которые нельзя получить через публичный API при обязательных seed-данных, создаются локальной подменой ответа в браузере: пустые списки, сетевой сбой и синтетический `409`. Правила времени, прошедшие встречи, malformed JSON и атомарная гонка остаются в Rails-тестах, где они воспроизводятся детерминированно.

GitHub Actions запускает отдельные jobs для TypeSpec-контракта, frontend, backend и Playwright. При E2E-сбое workflow сохраняет HTML report, trace, screenshot и video в artifact `playwright-report`.

## Коммиты и релизы

Сообщения коммитов следуют [Conventional Commits](https://www.conventionalcommits.org/):

```text
type(optional-scope): краткое описание
```

Основные типы: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci` и `chore`. Примеры:

```text
feat(booking): add slot conflict recovery
fix(api): reject overlapping bookings
test(e2e): cover owner booking list
feat!: require authentication for owner routes
```

Для pull request рекомендуется squash merge с Conventional Commit заголовком. `fix` повышает patch-версию, `feat` — minor, а `!` или footer `BREAKING CHANGE:` — major. Коммиты `docs`, `test`, `ci` и `chore` сами по себе не создают новую releasable unit для release-please.

Workflow release-please запускается после push в `main`. Он создает или обновляет один release-PR, формирует `CHANGELOG.md` и предлагает версию по SemVer. Первый release-PR обновит `version.txt` с `0.0.0` до `1.0.0`. После merge release-PR workflow создает tag и GitHub Release; следующий `fix` предложит `1.0.1`, а `feat` — `1.1.0`.

В настройках GitHub необходимо разрешить Actions создавать pull requests и выдать workflow read/write permissions. Используется стандартный `GITHUB_TOKEN`, поэтому события от созданного ботом release-PR не запускают другие workflows автоматически. Если проверки самого release-PR станут обязательными, workflow нужно переключить на PAT из repository secret.

## План реализации

1. **Контракт (готово):** домен, TypeSpec, OpenAPI и матрица сценариев.
2. **Фронтенд (готово):** React + TypeScript + Vite + Mantine, типизированный по OpenAPI.
3. **Бэкенд:** Ruby on Rails API, process-local хранилище и атомарная защита от пересечений, тесты запросов по контракту.
4. **Приемка:** проверка OpenAPI, доменных инвариантов и сквозных сценариев гостя и владельца.
5. **Постоянное хранение:** PostgreSQL и ограничение непересечения временных диапазонов.

## Документы

- [API-контракт](api/main.tsp)
- [Доменная модель и покрытие сценариев](docs/domain.md)
- [Правила для агентов](AGENTS.md)
