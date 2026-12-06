// Tells the sidebar to re-read /api/progress after a write (confirm, draft,
// test send, status change), so the step ticks update without a reload.
export const PROGRESS_EVENT = "common-ground:progress";

export function notifyProgress() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_EVENT));
}
