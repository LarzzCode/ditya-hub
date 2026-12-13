export const HUB_VIEW_ORDER = ['home', 'shift', 'finance', 'quran', 'tools'] as const;

export type SwipeHubView = (typeof HUB_VIEW_ORDER)[number];

export function resolveSwipeTargetView(
  current: SwipeHubView,
  deltaX: number,
  deltaY: number,
  elapsedMs: number
): SwipeHubView | null {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY) || !Number.isFinite(elapsedMs)) {
    return null;
  }
  if (elapsedMs < 0 || elapsedMs > 650) return null;
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < 68) return null;
  if (absX <= absY * 1.6) return null;

  const idx = HUB_VIEW_ORDER.indexOf(current);
  if (idx === -1) return null;

  if (deltaX < 0 && idx < HUB_VIEW_ORDER.length - 1) {
    return HUB_VIEW_ORDER[idx + 1];
  }
  if (deltaX > 0 && idx > 0) {
    return HUB_VIEW_ORDER[idx - 1];
  }
  return null;
}

export function computePullRefreshProgress(
  deltaY: number,
  threshold = 76
): { pullPx: number; ready: boolean; progress: number } {
  if (!Number.isFinite(deltaY) || deltaY <= 0) {
    return { pullPx: 0, ready: false, progress: 0 };
  }
  const damped = Math.min(108, Math.max(0, Math.round(deltaY * 0.52)));
  const progress = Math.min(1, Math.max(0, damped / threshold));
  return {
    pullPx: damped,
    ready: damped >= threshold,
    progress,
  };
}

export function computeHorizontalDragOffset(
  current: SwipeHubView,
  deltaX: number
): number {
  if (!Number.isFinite(deltaX) || Math.abs(deltaX) < 6) {
    return 0;
  }
  const isAtEdge =
    (current === 'home' && deltaX > 0) ||
    (current === 'tools' && deltaX < 0);
  if (isAtEdge) {
    return Math.max(-36, Math.min(36, Math.round(deltaX * 0.22)));
  }
  return Math.max(-110, Math.min(110, Math.round(deltaX * 0.62)));
}

export function shouldIgnoreGestureTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== 'function') return false;
  const el = target as Element;
  return Boolean(
    el.closest(
      '.dh-chip-scroller, .dh-chip-rail, .dh-tablist, .dh-wx-hourly-strip, .dh-radar-stage, .dh-island-wrap, .dh-stage-window, .dh-stage-capsule, dialog, [role="dialog"], input, textarea, select, [contenteditable="true"]'
    )
  );
}
