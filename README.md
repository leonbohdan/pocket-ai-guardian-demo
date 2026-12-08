# Pocket — AI Data Guardian (Interactive Prototype)

Інтерактивний клікабельний прототип AI-фічі **AI Data Guardian** для B2C-застосунку особистих фінансів **Pocket** (Task 2 кейсового завдання).

## Стек технологій

- **Framework:** Vue 3 (Composition API, `<script setup lang="ts">`)
- **Build Tool:** Vite
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Icons:** Lucide Vue Next (`lucide-vue-next`)
- **Testing:** Vitest

## Проблема та архітектура рішення

Аналіз даних (`N=400`, `355` платних користувачів) показав, що **50,4%** платних користувачів стикаються з проблемами якості банківських даних (`sync_failed`, дублікати, помилкові категорії), через що їхній First Renewal Rate падає з **85,2% до 57,0% (-28,2 п.п.)**.

**AI Data Guardian** — це гібридний event-driven валідатор (детерміновані правила + легка LLM-модель лише на тригерних подіях):

1. **Sync Health Guard (0 токенів):** блокує генерацію хибних `$0.00` інсайтів при `sync_failed` або затримці імпорту `> 48 год`.
2. **Smart Deduplicator (`P >= 0,90`):** показує Human-in-the-loop картку «Злити / Залишити» з **Undo в 1 клік** (без автовидалення).
3. **Context Categorizer:** виправляє помилки категоризації за мерчантом (`Uber Eats`, `Bolt`, `IKEA`) із перерахунком бюджетів.
4. **Alert Fatigue & False Positive Protection (`0,70 <= P < 0,90`):** тихий бейдж замість нав'язливого модального вікна для реальних повторних покупок.

## Тест-кейси в прототипі

- **Кейс 1 (`U0006` / `U0018`):** Неповні дані та `sync_failed` — безпечна деградація AI Insights.
- **Кейс 2 (`U0006` — `E00078` / `E00080`):** Дублікат `Zalando $19.23` — картка підтвердження + 1-клік Undo.
- **Кейс 3 (`U0056` — `E00732`–`E00734`):** Автокорекція категорій та перерахунок бюджетних смуг.
- **Кейс 4 (Edge Case):** Дві реальні покупки в `Starbucks` по `$4.50` за день (`P = 0.78`) — захист від хибного злиття.

## Локальний запуск та перевірка

```bash
npm install
npm run dev
```

```bash
npm run test    # запуск unit-тестів (Vitest)
npm run build   # перевірка типів (vue-tsc) та production-збірка (Vite)
npm run preview # локальний перегляд production-білду
```

## Деплой на Vercel

апуск unit-тестів (Vitest)
npm run build # перевірка типів (vue-tsc) та production-збірка (Vite)
npm run preview # локальний перегляд production-білду

```

## Деплой на Vercel

- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- Автоматичний деплой налаштовано з приватного GitHub-репозиторію; у налаштуваннях Vercel **Deployment Protection** для Production має бути вимкнений для публічного доступу за лінком.
```

- **Output Directory:** `dist`
- Автоматичний деплой налаштовано з приватного GitHub-репозиторію; у налаштуваннях Vercel **Deployment Protection** для Production має бути вимкнений для публічного доступу за лінком.
