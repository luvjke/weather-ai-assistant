# AI-ассистент по погоде

Выбираешь город — видишь почасовой прогноз погоды на 7 дней. Описываешь дело,
которое хочешь сделать, — AI подбирает лучший день и время для него на основе
прогноза и коротко объясняет, почему.

## Стек

- Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS
- Погода: [Open-Meteo](https://open-meteo.com/) (бесплатно, без API-ключа)
- AI: [Groq](https://console.groq.com/) Chat Completions API (бесплатный тариф)

## Запуск локально

1. Установить зависимости:

   ```bash
   npm install
   ```

2. Получить бесплатный API-ключ на [console.groq.com](https://console.groq.com/keys)
   и скопировать `.env.local.example` в `.env.local`:

   ```bash
   cp .env.local.example .env.local
   ```

   Вписать ключ в `.env.local`:

   ```
   GROQ_API_KEY=твой_ключ
   ```

3. Запустить дев-сервер:

   ```bash
   npm run dev
   ```

   Приложение будет доступно на http://localhost:3000.

## Тесты

```bash
npm test
```

## Деплой на Vercel

1. Запушить репозиторий на GitHub.
2. Импортировать проект в [Vercel](https://vercel.com/new).
3. В настройках проекта (Settings → Environment Variables) добавить
   `GROQ_API_KEY` со своим ключом.
4. Задеплоить — Vercel автоматически соберёт Next.js-приложение и
   `app/api/recommend` route handler как serverless-функцию.
