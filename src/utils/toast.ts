import type { ToastCreateOptions } from "@awesome.me/webawesome/dist/components/toast/toast.js";

export interface ToastDetail {
  message: string;
  options?: ToastCreateOptions;
}

export const TOAST_EVENT = "app-toast";

/**
 * Dispatches a custom toast notification event that bubbles up to `<app-toast>`.
 */
export function dispatchToast(
  target: EventTarget,
  message: string,
  options?: ToastCreateOptions
): void {
  target.dispatchEvent(
    new CustomEvent<ToastDetail>(TOAST_EVENT, {
      detail: { message, options },
      bubbles: true,
      composed: true,
    })
  );
}
