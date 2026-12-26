# PyTeacher

Интерактивная платформа изучения Python: от первых программ до практик Intern-разработчика. Теория, упражнения, автоматическая проверка, прогресс и административная CMS.

## Текущие возможности

### Ученик
- Кабинет с прогрессом, статистикой и историей активности.
- Карта знаний с разделами и статусами Pending / In Progress / Mastered.
- Учебный поток: Markdown-теория → упражнение → запуск кода → обратная связь.
- Monaco Editor с тёмной темой и read-only Code Viewer для эталонного решения.
- Preset Assessment: выполнение кода в одноразовом Docker-контейнере, точное сравнение stdout.

### Администратор
- JWT-аутентификация, роли и защищённые API маршруты.
- Bootstrap администратора из переменных окружения; пароль хранится как Argon2-хеш.
- Сводная статистика учеников, курсов, тем, уроков и попыток.
- CRUD курсов, тем (включая вложенные), уроков и упражнений.
- Редактор Markdown-теории и предпросмотр.
- Конструктор заданий Code / Debug / Pytest, Preset / AI-Challenge, эталонного решения, вывода, таймаута и System Prompt.

> AI-Challenge сейчас можно создавать и сохранять в CMS, но автоматическое LLM-оценивание появится на следующем этапе. Типы Code / Debug / Pytest пока служат метаданными задания; изолированный runner MVP проверяет stdout.

## Архитектура

- frontend/ — React, Vite, React Router, Monaco Editor и React Markdown; production отдаётся Nginx.
- backend/ — FastAPI, SQLAlchemy, PostgreSQL, Alembic, JWT и Argon2.
- sandbox/ — внутренний API, создающий одноразовые контейнеры для исполнения кода. Сервис подключён только к внутренней сети; frontend имеет отдельную edge-сеть для публикации HTTP-порта, а backend остаётся недоступным напрямую с хоста.
- sandbox/runner/ — минимальный образ Python 3.12 без сети.

Поток проверки: браузер → FastAPI → Sandbox API → одноразовый runner-контейнер. Backend не подключён к Docker socket. Runner запускается без сети, read-only, с непривилегированным UID, сброшенными capabilities, запретом повышения привилегий и лимитами ресурсов.

## Запуск

Требуются Docker Engine и Docker Compose v2.

1. Создайте файл окружения:

    cp .env.example .env

2. Обязательно замените POSTGRES_PASSWORD, ADMIN_PASSWORD и JWT_SECRET_KEY на собственные случайные значения. Пароль администратора должен быть не короче 12 символов, секрет JWT — не короче 32 случайных символов. Синхронизируйте пароль в DATABASE_URL с POSTGRES_PASSWORD; URL-кодируйте спецсимволы внутри URL.
3. Соберите и запустите стек:

    docker compose up --build -d

4. Откройте ученическую страницу: http://localhost:8085.
5. Админ-консоль: http://localhost:8085/admin/login. Используйте ADMIN_USERNAME и ADMIN_PASSWORD из .env.

Проверка:

    docker compose ps
    docker compose logs -f backend sandbox

Остановка:

    docker compose down

PostgreSQL хранится в volume postgres_data. Команда docker compose down -v удалит volume с данными.

## Ротация учётных данных администратора

ADMIN_USERNAME и ADMIN_PASSWORD читаются при запуске backend. Для существующей админской записи пароль обновляется из переменной окружения, если он изменился. После изменения .env пересоздайте backend:

    docker compose up -d --force-recreate backend

При изменении JWT_SECRET_KEY все ранее выданные access-токены станут недействительными.

## Локальная разработка

Backend:

    cd backend
    python -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt
    export ADMIN_USERNAME=admin
    export ADMIN_PASSWORD='use-a-long-local-password'
    export JWT_SECRET_KEY='use-a-long-random-local-secret-value'
    alembic upgrade head
    python -m app.seed
    uvicorn app.main:app --reload

Frontend:

    cd frontend
    npm install
    npm run dev

Vite проксирует /api на http://127.0.0.1:8000. При необходимости задайте API_PROXY_TARGET. Документация API: http://localhost:8000/docs.

## Preset Assessment и Sandbox

У упражнения хранятся стартовый код, эталонное решение, ожидаемый stdout, тип, уровень и лимит времени. Эталонный код и expected output не отправляются ученику до неуспешной попытки.

Успешный запуск должен завершиться с кодом 0 и вернуть ожидаемый stdout. Нормализуются только CRLF/CR → LF; пробелы, пустые строки и завершающий перевод строки учитываются. При несовпадении показываются stdout, stderr, expected output и эталон.

Sandbox ограничивает размер исходного кода и каждого потока вывода. Сам сервис Sandbox имеет доступ к Docker socket хоста и должен оставаться доверенным внутренним компонентом. Не публикуйте его API наружу. Эти ограничения повышают безопасность, но не гарантируют абсолютную изоляцию от уязвимостей ядра и Docker Engine.

## Тесты и CI

    cd backend
    pip install -r requirements.txt
    alembic upgrade head
    python -m pytest -q

    cd ../frontend
    npm install
    npm run build

GitHub Actions дополнительно проверяет миграции, Compose config и сборку всех Docker-образов.

## План развития

- [x] MVP: кабинет, учебный маршрут, Markdown-теория, Monaco Editor, Preset-проверка.
- [x] Admin Console: авторизация, роли, CRUD учебного контента и конструктор заданий.
- [ ] Этап AI-Challenge: LLM-провайдеры, безопасное хранение API-ключей, структурированная оценка JSON и аудит.
- [ ] Регистрация учеников, персональные аккаунты и индивидуальный прогресс (сейчас кабинет ученика остаётся демонстрационным профилем).
- [ ] Расширенная аналитика, обратная связь и публикация/черновики контента.

## Ограничения

Перед публичным запуском следует внедрить реальные аккаунты учеников, политику сессий/обновления токенов, rate limiting, резервное копирование БД, аудит действий администратора и мониторинг sandbox. Сейчас используется короткоживущий JWT Bearer token в sessionStorage на frontend.
