# Antigravity Master Prompt — Pocket AI Data Guardian

Create a modern, interactive clickable product prototype web application for a B2C personal finance mobile app called **"Pocket"**, demonstrating a new AI feature: **"AI Data Guardian"**.

## Tech Stack

- **Framework:** Vue 3 (Composition API with `<script setup lang="ts">`)
- **Build Tool:** Vite
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **Icons:** `lucide-vue-next`
- **State:** Clean Vue composables (`src/composables/useGuardianDemo.ts`) or Pinia
- **Testing:** Vitest (`vitest`) for unit-testing core validation rules

## Visual & Layout Requirements

- **Aesthetic:** Clean fintech UI (white/slate backgrounds, emerald green for verified/safe states, amber for warnings/medium confidence, rose for sync errors/high-risk alerts, indigo for AI Guardian actions).
- **Desktop Layout:** Centered mobile app frame (`390x844px` style) on the left/center, and an interactive **"Product Engineer Inspector & Test Cases"** panel on the right.
- **Mobile Layout:** Responsive tab switcher between **"App View"** and **"Test Cases / Inspector"**.

## Core Purpose

Demonstrate how **"AI Data Guardian"** (an event-driven hybrid validator: deterministic rules + lightweight LLM Lite on trigger events) solves Pocket's #1 retention problem: broken/incomplete bank data (`sync_failed`, duplicate transactions, wrong spending categories, and `$0.00`/misleading AI Insights).

## Interactive Test Cases (Real Case Data)

Provide top/side tabs to switch between 4 test cases:

1. **Case 1 — Incomplete Data & Sync Delay (User `U0006` / `U0018`):**
   - **Scenario:** Bank sync failed for 3+ days (`sync_failed`), transactions from `2026-08-25` (`Zalando $19.23`) were imported only on `2026-09-04` (10-day lag).
   - **Before AI Guardian:** App silently shows incomplete balance and generates a broken/misleading AI Insight (`$0.00` or wrong amount), causing user distrust and a support ticket.
   - **With AI Guardian:** Deterministic `Sync Health Guard` detects `sync_failed` / import lag > 48h (0 LLM tokens). Blocks misleading AI Insights, shows a clear warning banner (_"Bank sync delayed — insights paused to prevent inaccurate advice"_), and offers a **"Reconnect Bank / Refresh"** CTA.

2. **Case 2 — Duplicate Transaction Detection (User `U0006`: `E00078` & `E00080`):**
   - **Scenario:** Two identical transactions on `2026-08-25`: `Zalando`, `$19.23`, `Shopping`.
   - **With AI Guardian:** `Smart Deduplicator` triggers LLM Lite, calculates confidence `P = 0.96` (`>= 0.90` threshold).
   - **Human-in-the-loop UI:** Does NOT auto-delete. Shows an inline verification card _"Possible duplicate detected (96% match)"_ with **"Merge Duplicate"** and **"Keep Both"** buttons.
   - **Interaction:** Clicking **"Merge Duplicate"** updates the monthly total/balance dynamically (`-$19.23`) and shows a toast with a 1-click **"Undo"** button for 5 seconds (plus persistent Undo in the action log).

3. **Case 3 — Context-Aware Auto-Categorization (User `U0056`: `E00732`, `E00733`, `E00734`):**
   - **Scenario:** Raw bank import misclassified `Uber Eats $9.95` as `Transport`, `Bolt $26.69` as `Dining`, and `IKEA $31.20` as `Bills`.
   - **With AI Guardian:** `Context Categorizer` triggers on merchant/category mismatch, automatically corrects categories (`Uber Eats -> Dining`, `Bolt -> Transport`, `IKEA -> Shopping`) with an `"AI updated"` subtle badge and a 1-click override dropdown.
   - **Interaction:** Show recalculated category budget bars before vs after fix.

4. **Case 4 — Edge Case / False Positive Protection (2 Real Coffees):**
   - **Scenario:** User actually bought two identical coffees on the same day (`Starbucks $4.50` at `09:15` and `Starbucks $4.50` at `14:20`).
   - **With AI Guardian:** Confidence is medium (`P = 0.78`, between `0.70` and `0.89`). To prevent alert fatigue and false-positive deletion, no intrusive popup is shown — only a quiet badge `"2 similar charges"`.
   - **Interaction:** Clicking the badge lets user tap **"Keep Both (Legitimate)"**, which logs a `negative_feedback_logged` signal and keeps the balance at `$9.00`.

## Inspector Panel (Right Side on Desktop)

For the active test case, display:

- **Event Pipeline Trace:** `Raw Event Input (JSON)` -> `Rules / Confidence Gate` -> `AI Model Trigger (Lite vs 0 tokens)` -> `UI Action`.
- **Key Engineering Metrics:** Tokens used, estimated cost (`$0.0000` to `$0.0012` at Lite pricing `$0.35/1M` input, `$1.50/1M` output), Confidence Score, and Guardrail status (`Undo Rate < 3%`, `Precision >= 90%`).
- **Global Toggle:** `"Compare: Current Pocket vs AI Data Guardian"`.
- **Reset Button:** `"Reset Demo"` to restore initial state.

## Build & Vercel Compatibility

- Pure client-side Vue 3 SPA (no backend/database required).
- Configure `package.json` scripts:
  - `"dev": "vite"`
  - `"build": "vue-tsc --noEmit && vite build"`
  - `"preview": "vite preview"`
  - `"test": "vitest run"`
- Ensure `npm run build` and `npm run test` succeed with zero TypeScript or test errors.

- Pure client-side Vue 3 SPA (no backend/database required).
- Configure `package.json` scripts:
  - `"dev": "vite"`
  - `"build": "vue-tsc --noEmit && vite build"`
  - `"preview": "vite preview"`
  - `"test": "vitest run"`
- Ensure `npm run build` and `npm run test` succeed with zero TypeScript or test errors.
