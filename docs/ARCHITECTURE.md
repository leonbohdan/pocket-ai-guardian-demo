# Technical Architecture — AI Data Guardian

Документ описує детерміновані правила, пороги впевненості та структури подій, які мають бути реалізовані у `src/utils/guardianEngine.ts` (або аналогічному модулі) та покриті unit-тестами.

## 1. Гібридний пайплайн обробки подій

Кожна вхідна подія проходить через 3 послідовні рівні:

```text
Raw Bank Event (JSON)
  └──► 1. Sync Health Guard (Deterministic, 0 LLM tokens)
         ├── sync_failed === true OR importLagHours > 48
         │     └──► Status: DEGRADED (блокуємо AI Insights, показуємо warning banner)
         └── OK
               └──► 2. Smart Deduplicator (Rule pre-filter + LLM Lite)
                      ├── P >= 0.90 ──► CARD_PROMPT («Схоже на дублікат» + Merge / Keep + 1-click Undo)
                      ├── 0.70 <= P < 0.90 ──► QUIET_BADGE («2 similar charges», без попапу)
                      └── P < 0.70 ──► IGNORE
               └──► 3. Context Categorizer (Rule mismatch + LLM Lite)
                      └── Merchant mismatch ──► Auto-update category + `"AI updated"` badge + 1-click override
```

## 2. Тарифікація та розрахунок вартості (Inspector Metrics)

- **Модель:** Lite (`$0.35 / 1M` input tokens, `$1.50 / 1M` output tokens).
- **Формула вартості виклику:**
  `costUsd = (inputTokens / 1_000_000) * 0.35 + (outputTokens / 1_000_000) * 1.50`
- Для `Sync Health Guard` (Кейс 1) витрати токенів завжди дорівнюють **`0`** (`$0.0000`).

## 3. Точність фінансових розрахунків

- Усі операції з балансом та сумами транзакцій (`-$19.23`, `+$19.23` при Undo) округлювати до 2 знаків після коми (`Math.round(amount * 100) / 100`), щоб уникнути похибок floating-point арифметики JS (`0.1 + 0.2 !== 0.3`).

## 3. Точність фінансових розрахунків

- Усі операції з балансом та сумами транзакцій (`-$19.23`, `+$19.23` при Undo) округлювати до 2 знаків після коми (`Math.round(amount * 100) / 100`), щоб уникнути похибок floating-point арифметики JS (`0.1 + 0.2 !== 0.3`).
