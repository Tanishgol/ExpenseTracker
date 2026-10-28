import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Svg, {
  Circle,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { ThemedText } from "@/components/themed-text";
import { formatINR } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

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
const INCOME = [
  3000, 3250, 3100, 3600, 3400, 3550, 3700, 3650, 3800, 3750, 3900, 5100,
];
const EXPENSE = [
  1850, 2000, 1950, 2150, 2050, 2200, 2100, 2050, 2180, 2120, 2300, 3450,
];
const MAX = 6000;
const TICKS = [6000, 4500, 3000, 1500, 0];

const LEFT = 44;
const RIGHT = 18;
const TOP = 14;
const BOTTOM = 32;

type Props = { height?: number };

// Month index (0-11) from the device clock. Works for any year.
const getCurrentMonth = () => new Date().getMonth();

export function MonthlyBalanceChart({ height = 300 }: Props) {
  const colors = useAppColors();
  const [currentMonth, setCurrentMonth] = useState(getCurrentMonth);
  const [selected, setSelected] = useState(getCurrentMonth);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [width, setWidth] = useState(0);

  // Keep the "current month" in sync with the device date. When the real month
  // rolls over (app left open past midnight, or resumed from background),
  // move the highlight to the new month.
  const lastMonthRef = useRef(currentMonth);
  useEffect(() => {
    const sync = () => {
      const m = getCurrentMonth();
      if (m !== lastMonthRef.current) {
        lastMonthRef.current = m;
        setCurrentMonth(m);
        setSelected(m);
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
  const xAt = (i: number) => LEFT + (i / (MONTHS.length - 1)) * plotW;
  const yAt = (v: number) => TOP + plotH - (v / MAX) * plotH;
  const toPoints = (values: number[]) =>
    values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(" ");

  // Keep latest width available to the PanResponder (created once).
  const widthRef = useRef(0);
  widthRef.current = width;
  const horizontalDrag = useRef(false);

  const selectAtX = (x: number) => {
    const pw = widthRef.current - LEFT - RIGHT;
    if (pw <= 0) return;
    const ratio = (x - LEFT) / pw;
    const idx = Math.round(ratio * (MONTHS.length - 1));
    setSelected(Math.min(MONTHS.length - 1, Math.max(0, idx)));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        horizontalDrag.current = false;
        selectAtX(e.nativeEvent.locationX);
      },
      onPanResponderMove: (e, g) => {
        if (Math.abs(g.dx) > Math.abs(g.dy)) horizontalDrag.current = true;
        selectAtX(e.nativeEvent.locationX);
      },
      // Let the parent ScrollView take vertical swipes, but never steal a horizontal scrub.
      onPanResponderTerminationRequest: () => !horizontalDrag.current,
    }),
  ).current;

  const incomePoints = useMemo(() => toPoints(INCOME), [width, height]);
  const expensePoints = useMemo(() => toPoints(EXPENSE), [width, height]);
  const guideX = xAt(selected);

  return (
    <View style={styles.wrap}>
      <View style={styles.legend}>
        <Pressable
          onPress={() => setShowIncome((v) => !v)}
          style={[
            styles.legendItem,
            { backgroundColor: colors.bgInner, borderColor: colors.grid },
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
            { backgroundColor: colors.bgInner, borderColor: colors.grid },
            !showExpense && styles.legendOff,
          ]}
        >
          <View
            style={[styles.swatch, { backgroundColor: colors.orange }]}
          />
          <ThemedText style={[styles.legendText, { color: colors.muted }]}>
            Expenses
          </ThemedText>
        </Pressable>
      </View>

      <View
        style={[
          styles.tooltip,
          { backgroundColor: colors.bgInner, borderColor: colors.grid },
        ]}
      >
        <ThemedText style={[styles.tooltipMonth, { color: colors.text }]}>
          {MONTHS[selected]}
        </ThemedText>
        {showIncome ? (
          <ThemedText style={[styles.tooltipIncome, { color: colors.green }]}>
            Income {formatINR(INCOME[selected])}
          </ThemedText>
        ) : null}
        {showExpense ? (
          <ThemedText style={[styles.tooltipExpense, { color: colors.orange }]}>
            Expenses {formatINR(EXPENSE[selected])}
          </ThemedText>
        ) : null}
      </View>

      <View
        style={{ height }}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        {...pan.panHandlers}
      >
        {width > 0 ? (
          <Svg width={width} height={height} pointerEvents="none">
            {TICKS.map((tick) => (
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
            {TICKS.map((tick) => (
              <SvgText
                key={`label-${tick}`}
                x={LEFT - 8}
                y={yAt(tick) + 4}
                fill={colors.muted}
                fontSize={12}
                textAnchor="end"
              >
                {tick === 0 ? "₹0" : `₹${tick / 1000}k`}
              </SvgText>
            ))}
            <Line
              x1={guideX}
              y1={TOP}
              x2={guideX}
              y2={TOP + plotH}
              stroke={colors.muted}
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />
            {showExpense ? (
              <Polyline
                points={expensePoints}
                fill="none"
                stroke={colors.orange}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            ) : null}
            {showIncome ? (
              <Polyline
                points={incomePoints}
                fill="none"
                stroke={colors.green}
                strokeWidth={3}
                strokeLinejoin="round"
              />
            ) : null}
            {showExpense
              ? EXPENSE.map((v, i) => (
                  <Circle
                    key={`e-${i}`}
                    cx={xAt(i)}
                    cy={yAt(v)}
                    r={i === selected ? 6 : 3.5}
                    fill={colors.orange}
                  />
                ))
              : null}
            {showIncome
              ? INCOME.map((v, i) => (
                  <Circle
                    key={`i-${i}`}
                    cx={xAt(i)}
                    cy={yAt(v)}
                    r={i === selected ? 6.5 : 4}
                    fill={colors.green}
                  />
                ))
              : null}

            {/* Selected month: highlighted pill behind its label */}
            <Rect
              x={guideX - 17}
              y={height - 26}
              width={34}
              height={20}
              rx={10}
              fill={colors.bgCardHover}
            />

            {/* One label under every data point: single letters, selected shows "Oct" etc. */}
            {MONTH_INITIALS.map((letter, i) => {
              const isSelected = i === selected;
              return (
                <SvgText
                  key={`m-${i}`}
                  x={xAt(i)}
                  y={height - 12}
                  fill={isSelected ? colors.text : colors.muted}
                  fontSize={isSelected ? 12 : 12}
                  fontWeight={isSelected ? "700" : "400"}
                  textAnchor="middle"
                >
                  {isSelected ? MONTHS[i] : letter}
                </SvgText>
              );
            })}
          </Svg>
        ) : null}
      </View>

      <ThemedText style={[styles.hint, { color: colors.muted }]}>
        Tap or drag the chart to inspect a month. Tap a legend to show or hide a
        series.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  legend: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  legendOff: { opacity: 0.4 },
  swatch: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 12, fontWeight: "600" },
  tooltip: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tooltipMonth: { fontSize: 13, fontWeight: "700" },
  tooltipIncome: { fontSize: 12, fontWeight: "600" },
  tooltipExpense: { fontSize: 12, fontWeight: "600" },
  hint: { fontSize: 11 },
});
