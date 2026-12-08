<script setup lang="ts">
import { ref } from 'vue'
import InspectorPanel from './components/InspectorPanel.vue'
import PocketPhoneFrame from './components/PocketPhoneFrame.vue'
import TopControlBar from './components/TopControlBar.vue'
import { useGuardianDemo } from './composables/useGuardianDemo'

const mobileView = ref<'app' | 'inspector'>('app')

const {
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
  selectCase,
  setMode,
  reconnectBank,
  mergeDuplicate,
  undoMerge,
  keepBothDuplicates,
  overrideCategory,
  toggleEdgePopover,
  confirmEdgeLegitimate,
  dismissToast,
  pauseToastTimer,
  resumeToastTimer,
  resetDemo,
} = useGuardianDemo()
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <!-- Accessible live announcer -->
    <div class="sr-only" aria-live="polite" aria-atomic="true">
      {{ liveAnnouncement }}
    </div>

    <TopControlBar
      :active-case-id="activeCaseId"
      :mode="mode"
      :mobile-view="mobileView"
      @select-case="selectCase"
      @set-mode="setMode"
      @set-mobile-view="mobileView = $event"
      @reset="resetDemo"
    />

    <main
      :id="`case-panel-${activeCaseId}`"
      role="tabpanel"
      :aria-labelledby="`case-tab-${activeCaseId}`"
      class="mx-auto max-w-7xl px-4 py-6 sm:px-6"
    >
      <div class="grid items-start gap-6 lg:grid-cols-[410px_minmax(0,1fr)] xl:gap-8">
        <!-- Left/Center: Mobile App Frame -->
        <div :class="mobileView === 'app' ? 'block' : 'hidden lg:block'">
          <PocketPhoneFrame
            :active-case="activeCase"
            :is-guardian-active="isGuardianActive"
            :transactions="activeTransactions"
            :sync-health="syncHealth"
            :monthly-spend-usd="monthlySpendUsd"
            :category-budgets="categoryBudgets"
            :sync-reconnected="state.syncReconnected"
            :sync-reconnecting="state.syncReconnecting"
            :duplicate-decision="state.duplicateDecision"
            :edge-popover-open="state.edgePopoverOpen"
            :edge-confirmed-legitimate="state.edgeConfirmedLegitimate"
            :toast="state.toast"
            @reconnect-bank="reconnectBank"
            @merge-duplicate="mergeDuplicate"
            @keep-both-duplicates="keepBothDuplicates"
            @undo-merge="undoMerge"
            @override-category="overrideCategory"
            @toggle-edge-popover="toggleEdgePopover"
            @confirm-edge-legitimate="confirmEdgeLegitimate"
            @dismiss-toast="dismissToast"
            @pause-toast="pauseToastTimer"
            @resume-toast="resumeToastTimer"
          />
        </div>

        <!-- Right: Product Engineer Inspector Panel -->
        <div :class="mobileView === 'inspector' ? 'block' : 'hidden lg:block'">
          <InspectorPanel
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
