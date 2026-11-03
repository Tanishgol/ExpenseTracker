import { ThemedText } from "@/components/common/themed-text";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

export type ToastKind = "success" | "error";

type ToastMessage = {
  id: number;
  kind: ToastKind;
  message: string;
};

type ToastContextValue = {
  showToast: (message: string, kind?: ToastKind) => void;
};

const TOAST_DURATION_MS = 3200;

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const colors = useAppColors();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => setToast(null), []);

  const showToast = useCallback((message: string, kind: ToastKind = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), kind, message });
    timer.current = setTimeout(hide, TOAST_DURATION_MS);
  }, [hide]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const tone = toast?.kind === "error"
    ? { bg: colors.redTint, border: colors.red, text: colors.red }
    : { bg: colors.incomeTint, border: colors.green, text: colors.green };

  return (
    <ToastContext.Provider value={{ showToast }}>
      <View style={styles.host}>
        {children}
        {toast ? (
          <View pointerEvents="none" style={styles.toast}>
            <View
              key={toast.id}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[
                styles.box,
                { backgroundColor: tone.bg, borderColor: tone.border },
              ]}
            >
              <ThemedText style={{ color: tone.text, fontWeight: "700" }}>
                {toast.message}
              </ThemedText>
            </View>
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
  toast: {
    position: "absolute",
    left: AppSpacing.s4,
    right: AppSpacing.s4,
    bottom: BottomTabInset + AppSpacing.s3,
    alignItems: "center",
  },
  box: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: 720,
    width: "100%",
  },
});
