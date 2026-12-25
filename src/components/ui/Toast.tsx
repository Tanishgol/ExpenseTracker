import { ThemedText } from "@/components/common/themed-text";
import { ToastIcon } from "@/components/ui/ToastIcon";
import { AppSpacing } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import {
  isDuplicateToast,
  toastDuration,
  type ToastItem,
  type ToastKind,
  type ToastOptions,
} from "@/utils/toast";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type ToastApi = {
  showToast: (message: string, kind?: "success" | "error") => void;
  success: (title: string, options?: ToastOptions) => string;
  error: (title: string, options?: ToastOptions) => string;
  warning: (title: string, options?: ToastOptions) => string;
  info: (title: string, options?: ToastOptions) => string;
  pending: (title: string, options?: ToastOptions) => string;
  loading: (title: string, options?: ToastOptions) => string;
  backup: (title: string, options?: ToastOptions) => string;
  restore: (title: string, options?: ToastOptions) => string;
  dismiss: (id?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

let toastSeq = 0;
let hosted: ToastApi | null = null;

function nextId() {
  toastSeq += 1;
  return `toast-${toastSeq}`;
}

function bindToast(api: ToastApi | null) {
  hosted = api;
}

export const toast: ToastApi = {
  showToast: (message, kind) => hosted?.showToast(message, kind),
  success: (title, options) => hosted?.success(title, options) ?? "",
  error: (title, options) => hosted?.error(title, options) ?? "",
  warning: (title, options) => hosted?.warning(title, options) ?? "",
  info: (title, options) => hosted?.info(title, options) ?? "",
  pending: (title, options) => hosted?.pending(title, options) ?? "",
  loading: (title, options) => hosted?.loading(title, options) ?? "",
  backup: (title, options) => hosted?.backup(title, options) ?? "",
  restore: (title, options) => hosted?.restore(title, options) ?? "",
  dismiss: (id) => hosted?.dismiss(id),
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [current, setCurrent] = useState<ToastItem | null>(null);
  const [leaving, setLeaving] = useState(false);
  const queue = useRef<ToastItem[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentRef = useRef<ToastItem | null>(null);
  const skipEnter = useRef(false);
  const motionSeq = useRef(0);
  const translateY = useSharedValue(-24);
  const opacity = useSharedValue(0);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const showNext = useCallback(() => {
    const next = queue.current.shift() ?? null;
    currentRef.current = next;
    skipEnter.current = false;
    setLeaving(false);
    setCurrent(next);
  }, []);

  const hideCurrent = useCallback(() => {
    clearTimer();
    if (!currentRef.current) return;
    setLeaving(true);
  }, [clearTimer]);

  const armTimer = useCallback(
    (item: ToastItem) => {
      clearTimer();
      const duration = toastDuration(item.kind);
      if (duration == null) return;
      timer.current = setTimeout(hideCurrent, duration);
    },
    [clearTimer, hideCurrent],
  );

  const present = useCallback(
    (item: ToastItem, animate = true) => {
      currentRef.current = item;
      skipEnter.current = !animate;
      setLeaving(false);
      setCurrent(item);
      armTimer(item);
    },
    [armTimer],
  );

  const enqueue = useCallback(
    (kind: ToastKind, title: string, options?: ToastOptions) => {
      const id = options?.id || nextId();
      const item: ToastItem = {
        id,
        kind,
        title,
        description: options?.description,
      };
      const visible = currentRef.current;
      if (options?.id && visible?.id === options.id) {
        present(item, false);
        return id;
      }
      if (options?.id) {
        const index = queue.current.findIndex((entry) => entry.id === options.id);
        if (index >= 0) {
          queue.current[index] = item;
          return id;
        }
      }
      if (isDuplicateToast(visible, item) || queue.current.some((entry) => isDuplicateToast(entry, item))) {
        return visible?.id ?? id;
      }
      if (!visible) {
        present(item);
        return id;
      }
      if (queue.current.length >= 4) queue.current.shift();
      queue.current.push(item);
      return id;
    },
    [present],
  );

  const dismiss = useCallback(
    (id?: string) => {
      if (id && currentRef.current?.id !== id) {
        queue.current = queue.current.filter((entry) => entry.id !== id);
        return;
      }
      hideCurrent();
    },
    [hideCurrent],
  );

  const api = useMemo<ToastApi>(
    () => ({
      showToast: (message, kind = "success") => {
        enqueue(kind, message);
      },
      success: (title, options) => enqueue("success", title, options),
      error: (title, options) => enqueue("error", title, options),
      warning: (title, options) => enqueue("warning", title, options),
      info: (title, options) => enqueue("info", title, options),
      pending: (title, options) => enqueue("pending", title, options),
      loading: (title, options) => enqueue("loading", title, options),
      backup: (title, options) => enqueue("backup", title, options),
      restore: (title, options) => enqueue("restore", title, options),
      dismiss,
    }),
    [dismiss, enqueue],
  );

  useEffect(() => {
    bindToast(api);
    return () => {
      bindToast(null);
      clearTimer();
    };
  }, [api, clearTimer]);

  useEffect(() => {
    if (!current) return;
    if (leaving) {
      const seq = motionSeq.current + 1;
      motionSeq.current = seq;
      const finish = () => {
        if (motionSeq.current !== seq) return;
        currentRef.current = null;
        setCurrent(null);
        showNext();
      };
      if (reduceMotion) {
        finish();
        return;
      }
      opacity.value = withTiming(0, { duration: 220 });
      translateY.value = withTiming(-20, { duration: 220 }, (done) => {
        if (done) runOnJS(finish)();
      });
      return;
    }
    motionSeq.current += 1;
    if (skipEnter.current || reduceMotion) {
      skipEnter.current = false;
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    translateY.value = -24;
    opacity.value = 0;
    translateY.value = withTiming(0, { duration: 280 });
    opacity.value = withTiming(1, { duration: 280 });
  }, [current, leaving, opacity, reduceMotion, showNext, translateY]);

  const tone = current
    ? current.kind === "error"
      ? colors.red
      : current.kind === "warning" || current.kind === "pending"
        ? colors.amber
        : current.kind === "info"
          ? colors.blue
          : current.kind === "backup" ||
              current.kind === "restore" ||
              current.kind === "loading"
            ? colors.accent
            : colors.green
    : colors.green;

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <ToastContext.Provider value={api}>
      <View style={styles.host}>
        {children}
        {current ? (
          <View
            pointerEvents="box-none"
            style={[styles.overlay, { paddingTop: insets.top + 64 }]}
          >
            <Animated.View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[
                styles.card,
                cardStyle,
                {
                  backgroundColor: colors.bgCard,
                  borderColor: colors.grid,
                  shadowColor: colors.text,
                },
              ]}
            >
              <ToastIcon key={`${current.id}-${current.kind}`} kind={current.kind} color={tone} />
              <View style={styles.copy}>
                <ThemedText style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                  {current.title}
                </ThemedText>
                {current.description ? (
                  <ThemedText style={[styles.description, { color: colors.muted }]} numberOfLines={2}>
                    {current.description}
                  </ThemedText>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
                hitSlop={8}
                onPress={() => dismiss(current.id)}
                style={styles.dismiss}
              >
                <ThemedText style={{ color: colors.muted, fontSize: 18, lineHeight: 20 }}>
                  ×
                </ThemedText>
              </Pressable>
            </Animated.View>
          </View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return value;
}

const styles = StyleSheet.create({
  host: { flex: 1 },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: AppSpacing.s4,
    zIndex: 100,
    elevation: 100,
  },
  card: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 14, fontWeight: "700" },
  description: { fontSize: 12, lineHeight: 16 },
  dismiss: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
