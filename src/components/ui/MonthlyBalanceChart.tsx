import { ThemedText } from "@/components/common/themed-text";
import { formatINR } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polyline,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const MONTH_INITIALS = [
  "J",
  "F",
  "M",
  "A",
  "M",
  "J",
  "J",
  "A",
  "S",
  "O",
  "N",
  "D",
];

const LEFT = 52;
const RIGHT = 12;
const TOP = 14;
const BOTTOM = 28;

type Props = { title?: string; height?: number };

const getCurrentMonth = () => new Date().getMonth();

function chartMax(peak: number) {
  if (peak <= 0) return 1000;
  const padded = peak * 1.1;
  const pow = Math.pow(10, Math.floor(Math.log10(padded)));
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * pow;
    if (candidate >= padded) return candidate;
  }
  return 10 * pow;
}

function compactAmount(value: number, unit: "L" | "k" | "n") {
  if (value === 0) return "₹0";
  if (unit === "L") {
    const lakhs = value / 100000;
    const label = Number.isInteger(lakhs) ? String(lakhs) : lakhs.toFixed(1);
    return `₹${label}L`;
  }
  if (unit === "k") {
    const thousands = value / 1000;
    const label = Number.isInteger(thousands)
      ? String(thousands)
      : thousands.toFixed(1);
    return `₹${label}k`;
  }
  return `₹${Math.round(value)}`;
}

export function MonthlyBalanceChart({ title, height = 300 }: Props) {
  const colors = useAppColors();
  const { transactions } = useTransactions();
  const { hideBalances } = useProfile();
  const money = (value: number) => (hideBalances ? "••••••" : formatINR(value));

  const [selected, setSelected] = useState(getCurrentMonth);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [width, setWidth] = useState(0);

  const touchStart = useRef({ x: 0, y: 0 });
  const horizontalDrag = useRef(false);
  const lastMonthRef = useRef(getCurrentMonth());

  const year = new Date().getFullYear();
  const { income, expense } = useMemo(() => {
    const nextIncome = Array.from({ length: 12 }, () => 0);
    const nextExpense = Array.from({ length: 12 }, () => 0);
    const prefix = `${year}-`;
    for (const tx of transactions) {
      if (!tx.date.startsWith(prefix)) continue;
      const month = Number(tx.date.slice(5, 7)) - 1;
      if (month < 0 || month > 11) continue;
      if (tx.type === "income") nextIncome[month] += tx.amount;
      else nextExpense[month] += tx.amount;
    }
    return { income: nextIncome, expense: nextExpense };
  }, [transactions, year]);

  const max = useMemo(() => {
    const peak = Math.max(0, ...income, ...expense);
    return chartMax(peak);
  }, [income, expense]);
  const ticks = useMemo(
    () => [max, max * 0.75, max * 0.5, max * 0.25, 0],
    [max],
  );
  const tickUnit: "L" | "k" | "n" =
    max >= 100000 ? "L" : max >= 1000 ? "k" : "n";

  useEffect(() => {
    const sync = () => {
      const month = getCurrentMonth();
      if (month !== lastMonthRef.current) {
        lastMonthRef.current = month;
        setSelected(month);
      }
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    const timer = setInterval(sync, 60 * 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  const plotW = Math.max(0, width - LEFT - RIGHT);
  const plotH = height - TOP - BOTTOM;
  const baseY = TOP + plotH;
  const xAt = (i: number) => LEFT + (i / (MONTHS.length - 1)) * plotW;
  const yAt = (v: number) => TOP + plotH - (max <= 0 ? 0 : (v / max) * plotH);
  const toPoints = (values: number[]) =>
    values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");
  const toArea = (values: number[]) =>
    `M ${xAt(0)},${baseY} ` +
    values.map((v, i) => `L ${xAt(i)},${yAt(v)}`).join(" ") +
    ` L ${xAt(values.length - 1)},${baseY} Z`;

  const selectAtX = (x: number) => {
    if (plotW <= 0) return;
    const ratio = (x - LEFT) / plotW;
    const idx = Math.round(ratio * (MONTHS.length - 1));
    setSelected(Math.min(MONTHS.length - 1, Math.max(0, idx)));
  };

  const guideX = xAt(selected);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        {title ? (
          <ThemedText style={[styles.title, { color: colors.text }]}>
            {title}
          </ThemedText>
        ) : (
          <View />
        )}
        <View style={styles.legend}>
          <Pressable
            onPress={() => setShowIncome((v) => !v)}
            style={[
              styles.legendItem,
              { backgroundColor: colors.bgInner },
              !showIncome && styles.legendOff,
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: colors.green }]} />
            <ThemedText style={[styles.legendText, { color: colors.muted }]}>
              Income
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={() => setShowExpense((v) => !v)}
            style={[
              styles.legendItem,
              { backgroundColor: colors.bgInner },
              !showExpense && styles.legendOff,
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: colors.orange }]} />
            <ThemedText style={[styles.legendText, { color: colors.muted }]}>
              Expenses
            </ThemedText>
          </Pressable>
        </View>
      </View>

      <View style={[styles.summary, { backgroundColor: colors.bgInner }]}>
        <ThemedText style={[styles.month, { color: colors.text }]}>
          {MONTHS[selected]} {year}
        </ThemedText>
        <View style={styles.statsRow}>
          {showIncome ? (
            <View style={styles.stat}>
              <ThemedText style={[styles.statLabel, { color: colors.muted }]}>
                Income
              </ThemedText>
              <ThemedText
                style={[styles.statValue, { color: colors.green }]}
                numberOfLines={1}
              >
                {money(income[selected])}
              </ThemedText>
            </View>
          ) : null}
          {showExpense ? (
            <View style={styles.stat}>
              <ThemedText style={[styles.statLabel, { color: colors.muted }]}>
                Expenses
              </ThemedText>
              <ThemedText
                style={[styles.statValue, { color: colors.orange }]}
                numberOfLines={1}
              >
                {money(expense[selected])}
              </ThemedText>
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          horizontalDrag.current = false;
          touchStart.current = {
            x: e.nativeEvent.pageX,
            y: e.nativeEvent.pageY,
          };
          selectAtX(e.nativeEvent.locationX);
        }}
        onResponderMove={(e) => {
          const dx = Math.abs(e.nativeEvent.pageX - touchStart.current.x);
          const dy = Math.abs(e.nativeEvent.pageY - touchStart.current.y);
          if (dx > dy) horizontalDrag.current = true;
          selectAtX(e.nativeEvent.locationX);
        }}
        onResponderTerminationRequest={() => !horizontalDrag.current}
      >
        {width > 0 ? (
          <Svg width={width} height={height} pointerEvents="none">
            <Defs>
              <LinearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.green} stopOpacity={0.22} />
                <Stop offset="1" stopColor={colors.green} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.orange} stopOpacity={0.2} />
                <Stop offset="1" stopColor={colors.orange} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {ticks.map((tick) => (
              <Line
                key={tick}
                x1={LEFT}
                y1={yAt(tick)}
                x2={width - RIGHT}
                y2={yAt(tick)}
                stroke={colors.grid}
                strokeWidth={1}
              />
            ))}
            {ticks.map((tick) => (
              <SvgText
                key={`label-${tick}`}
                x={LEFT - 8}
                y={yAt(tick) + 4}
                fill={colors.muted}
                fontSize={10}
                textAnchor="end"
              >
                {compactAmount(tick, tickUnit)}
              </SvgText>
            ))}

            <Line
              x1={guideX}
              y1={TOP}
              x2={guideX}
              y2={baseY}
              stroke={colors.muted}
              strokeOpacity={0.55}
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />

            {showExpense ? (
              <Path d={toArea(expense)} fill="url(#expenseFill)" />
            ) : null}
            {showIncome ? (
              <Path d={toArea(income)} fill="url(#incomeFill)" />
            ) : null}

            {showExpense ? (
              <Polyline
                points={toPoints(expense)}
                fill="none"
                stroke={colors.orange}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {showIncome ? (
              <Polyline
                points={toPoints(income)}
                fill="none"
                stroke={colors.green}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}

            {showExpense ? (
              <Circle
                cx={guideX}
                cy={yAt(expense[selected])}
                r={11}
                fill={colors.orange}
                fillOpacity={0.2}
              />
            ) : null}
            {showIncome ? (
              <Circle
                cx={guideX}
                cy={yAt(income[selected])}
                r={11}
                fill={colors.green}
                fillOpacity={0.2}
              />
            ) : null}

            {showExpense
              ? expense.map((value, i) => (
                  <Circle
                    key={`e-${i}`}
                    cx={xAt(i)}
                    cy={yAt(value)}
                    r={i === selected ? 5.5 : 3.5}
                    fill={colors.orange}
                  />
                ))
              : null}
            {showIncome
              ? income.map((value, i) => (
                  <Circle
                    key={`i-${i}`}
                    cx={xAt(i)}
                    cy={yAt(value)}
                    r={i === selected ? 6 : 4}
                    fill={colors.green}
                  />
                ))
              : null}

            <Rect
              x={guideX - 11}
              y={height - 24}
              width={22}
              height={18}
              rx={9}
              fill={colors.bgCardHover}
            />
            {MONTH_INITIALS.map((letter, i) => {
              const isSelected = i === selected;
              return (
                <SvgText
                  key={`m-${i}`}
                  x={xAt(i)}
                  y={height - 11}
                  fill={isSelected ? colors.text : colors.muted}
                  fontSize={11}
                  fontWeight={isSelected ? "700" : "400"}
                  textAnchor="middle"
                >
                  {letter}
                </SvgText>
              );
            })}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  legend: { flexDirection: "row", flexShrink: 0, gap: 6 },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
  },
  legendOff: { opacity: 0.4 },
  swatch: { width: 7, height: 7, borderRadius: 4 },
  legendText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  summary: {
    gap: 8,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  month: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  statsRow: { flexDirection: "row", gap: 12 },
  stat: { flex: 1, minWidth: 0, gap: 2 },
  statLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },
  statValue: { fontSize: 15, lineHeight: 20, fontWeight: "700" },
});
