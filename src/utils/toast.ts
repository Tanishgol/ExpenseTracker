export type ToastKind =
  | "success"
  | "error"
  | "warning"
  | "info"
  | "pending"
  | "loading"
  | "backup"
  | "restore";

export type ToastOptions = {
  id?: string;
  description?: string;
};

export type ToastItem = {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
};

export const TOAST_DURATION_MS: Record<ToastKind, number | null> = {
  success: 2500,
  info: 3000,
  warning: 3500,
  error: 4000,
  pending: null,
  loading: null,
  backup: null,
  restore: null,
};

export function toastDuration(kind: ToastKind): number | null {
  return TOAST_DURATION_MS[kind];
}

export function isStickyToast(kind: ToastKind): boolean {
  return toastDuration(kind) == null;
}

export function isDuplicateToast(
  current: Pick<ToastItem, "kind" | "title"> | null,
  next: Pick<ToastItem, "kind" | "title">,
): boolean {
  return Boolean(current && current.kind === next.kind && current.title === next.title);
}
