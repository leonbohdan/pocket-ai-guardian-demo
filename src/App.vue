<script setup lang="ts">
import { ref } from "vue";
import ComparisonMatrix from "./components/ComparisonMatrix.vue";
import InspectorPanel from "./components/InspectorPanel.vue";
import PocketPhoneFrame from "./components/PocketPhoneFrame.vue";
import TopControlBar from "./components/TopControlBar.vue";
import { useGuardianDemo } from "./composables/useGuardianDemo";

const mobileView = ref<"app" | "inspector">("app");

const {
  activeVariantId,
  activeVariant,
  activeCaseId,
  activeCase,
  mode,
  isGuardianActive,
  state,
  activeTransactions,
  syncHealth,
  monthlySpendUsd,
  categoryBudgets,
  activeCaseLog,
  rawEventPreview,
  engineeringMetrics,
  pipelineTrace,
  liveAnnouncement,
  selectVariant,
  selectCase,
  setMode,
  reconnectBank,
  mergeDuplicate,
  undoMerge,
  keepBothDuplicates,
  toggleCompGuardianAmazonUndo,
  overrideCategory,
  toggleEdgePopover,
  confirmEdgeLegitimate,
  sendCoachThumbsDown,
  dismissToast,
  pauseToastTimer,
  resumeToastTimer,
  resetDemo,
} = useGuardianDemo();
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <!-- Accessible live announcer -->
    <div class="sr-only" aria-live="polite" aria-atomic="true">
      {{ liveAnnouncement }}
    </div>

    <TopControlBar
      :active-variant-id="activeVariantId"
      :active-case-id="activeCaseId"
      :mode="mode"
      :mobile-view="mobileView"
      @select-variant="selectVariant"
      @select-case="selectCase"
      @set-mode="setMode"
      @set-mobile-view="mobileView = $event"
      @reset="resetDemo"
    />

    <main
      :id="`case-panel-${activeCaseId}`"
      role="tabpanel"
      :aria-labelledby="`case-tab-${activeCaseId}`"
      class="mx-auto max-w-7xl px-4 py-5 sm:px-6"
    >
      <!-- Comparison Mode Summary Bar & Expandable Matrix Table -->
      <ComparisonMatrix
        :active-variant-id="activeVariantId"
        @select-variant="selectVariant"
      />

      <!-- Interactive Flow View: Step 1 Input & Step 2 Processing (Inspector) + Step 3 Output (Mobile UI) -->
      <div
        class="grid items-start gap-6 lg:grid-cols-[410px_minmax(0,1fr)] xl:gap-8"
      >
        <!-- Left/Center: Step 3 Output — Mobile App Frame -->
        <div :class="mobileView === 'app' ? 'block' : 'hidden lg:block'">
          <PocketPhoneFrame
            :active-variant-id="activeVariantId"
            :active-case="activeCase"
            :is-guardian-active="isGuardianActive"
            :transactions="activeTransactions"
            :sync-health="syncHealth"
            :monthly-spend-usd="monthlySpendUsd"
            :category-budgets="categoryBudgets"
            :sync-reconnected="state.syncReconnected"
            :sync-reconnecting="state.syncReconnecting"
            :duplicate-decision="state.duplicateDecision"
            :comp-guardian-dup-decision="state.compGuardianDupDecision"
            :comp-guardian-cat-undone="state.compGuardianCatUndone"
            :edge-popover-open="state.edgePopoverOpen"
            :edge-confirmed-legitimate="state.edgeConfirmedLegitimate"
            :coach-lite-thumbs-down="state.coachLiteThumbsDown"
            :coach-pro-thumbs-down="state.coachProThumbsDown"
            :toast="state.toast"
            @reconnect-bank="reconnectBank"
            @merge-duplicate="mergeDuplicate"
            @keep-both-duplicates="keepBothDuplicates"
            @undo-merge="undoMerge"
            @toggle-amazon-undo="toggleCompGuardianAmazonUndo"
            @override-category="overrideCategory"
            @toggle-edge-popover="toggleEdgePopover"
            @confirm-edge-legitimate="confirmEdgeLegitimate"
            @coach-thumbs-down="sendCoachThumbsDown"
            @dismiss-toast="dismissToast"
            @pause-toast="pauseToastTimer"
            @resume-toast="resumeToastTimer"
          />
        </div>

        <!-- Right: Step 1 Input + Step 2 Processing — Product Engineer Inspector -->
        <div :class="mobileView === 'inspector' ? 'block' : 'hidden lg:block'">
          <InspectorPanel
            :active-variant="activeVariant"
            :active-case="activeCase"
            :is-guardian-active="isGuardianActive"
            :metrics="engineeringMetrics"
            :pipeline-trace="pipelineTrace"
            :raw-event-payload="rawEventPreview"
            :action-log="activeCaseLog"
            @undo-merge="undoMerge"
          />
        </div>
      </div>
    </main>
  </div>
</template>
