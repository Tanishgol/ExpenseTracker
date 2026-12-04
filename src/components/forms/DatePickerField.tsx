import { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { ThemedText } from "@/components/common/themed-text";
import {
  addDays,
  formatDisplayDate,
  formatLongDate,
  parseISODate,
  toISODate,
  todayISO,
} from "@/utils/dates";
import Svg, { Path, Rect } from "react-native-svg";
import { useAppColors } from "@/hooks/theme-preference";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DatePickerField({
  value,
  onChange,
  presentation = "field",
}: {
  value: string;
  onChange: (next: string) => void;
  presentation?: "field" | "row";
}) {
  const colors = useAppColors();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => parseISODate(value || todayISO()));

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startPad = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const slots: (string | null)[] = [];
    for (let i = 0; i < startPad; i += 1) slots.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      slots.push(toISODate(new Date(year, month, day)));
    }
    return slots;
  }, [cursor]);

  const monthLabel = cursor.toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Choose transaction date"
        onPress={() => {
          setCursor(parseISODate(value || todayISO()));
          setOpen(true);
        }}
        style={[
          presentation === "row" ? styles.row : styles.trigger,
          { backgroundColor: colors.bgInner, borderColor: colors.grid },
        ]}
      >
        {presentation === "row" ? (
          <>
            <View style={styles.rowCopy}>
              <ThemedText style={[styles.rowLabel, { color: colors.muted }]}>
                Date
              </ThemedText>
              <ThemedText style={{ color: colors.text, fontWeight: "700" }}>
                {formatLongDate(value)}
              </ThemedText>
            </View>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Rect
                x={4}
                y={5}
                width={16}
                height={15}
                rx={2}
                stroke={colors.muted}
                strokeWidth={1.8}
              />
              <Path
                d="M8 3.5V7M16 3.5V7M4 10h16"
                stroke={colors.muted}
                strokeWidth={1.8}
                strokeLinecap="round"
              />
            </Svg>
          </>
        ) : (
          <ThemedText style={{ color: colors.text }}>
            {formatDisplayDate(value)}
          </ThemedText>
        )}
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
          />
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.bgCard, borderColor: colors.grid },
            ]}
          >
            <View style={styles.monthRow}>
              <TouchableOpacity
                onPress={() =>
                  setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
                }
              >
                <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                  Prev
                </ThemedText>
              </TouchableOpacity>
              <ThemedText style={[styles.monthLabel, { color: colors.text }]}>
                {monthLabel}
              </ThemedText>
              <TouchableOpacity
                onPress={() =>
                  setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
                }
              >
                <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                  Next
                </ThemedText>
              </TouchableOpacity>
            </View>
            <View style={styles.weekRow}>
              {WEEKDAYS.map((day) => (
                <ThemedText
                  key={day}
                  style={[styles.weekCell, { color: colors.muted }]}
                >
                  {day}
                </ThemedText>
              ))}
            </View>
            <View style={styles.grid}>
              {cells.map((iso, index) => {
                const selected = iso === value;
                const isToday = iso === todayISO();
                return (
                  <TouchableOpacity
                    key={iso ?? `empty-${index}`}
                    disabled={!iso}
                    onPress={() => {
                      if (!iso) return;
                      onChange(iso);
                      setOpen(false);
                    }}
                    style={[
                      styles.day,
                      selected && { backgroundColor: colors.green },
                    ]}
                  >
                    <ThemedText
                      style={{
                        color: selected
                          ? colors.onAccent
                          : isToday
                            ? colors.green
                            : colors.text,
                        fontWeight: selected || isToday ? "700" : "500",
                      }}
                    >
                      {iso ? parseISODate(iso).getDate() : ""}
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.quickRow}>
              <TouchableOpacity
                onPress={() => {
                  onChange(todayISO());
                  setOpen(false);
                }}
              >
                <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                  Today
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  onChange(addDays(todayISO(), -1));
                  setOpen(false);
                }}
              >
                <ThemedText style={{ color: colors.muted, fontWeight: "600" }}>
                  Yesterday
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  row: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowCopy: { flex: 1, gap: 2 },
  rowLabel: { fontSize: 12 },
  overlay: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  monthRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  monthLabel: { fontSize: 16, fontWeight: "700" },
  weekRow: { flexDirection: "row" },
  weekCell: {
    flex: 1,
    textAlign: "center",
    fontSize: 11,
    fontWeight: "700",
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  day: {
    width: "14.28%",
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
