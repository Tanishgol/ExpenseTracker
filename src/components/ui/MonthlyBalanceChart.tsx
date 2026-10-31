import { ThemedText } from "@/components/themed-text";
import { AppColors, formatINR } from "@/constants/theme";
import { useEffect, useRef, useState } from "react";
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
const INCOME = [
  3000, 3250, 3100, 3600, 3400, 3550, 3700, 3650, 3800, 3750, 3900, 5100,
];
const EXPENSE = [
  1850, 2000, 1950, 2150, 2050, 2200, 2100, 2050, 2180, 2120, 2300, 3450,
];
const MAX = 6000;
const TICKS = [6000, 4500, 3000, 1500, 0];

const LEFT = 40;
const RIGHT = 16;
const TOP = 10;
const BOTTOM = 30;

type Props = { title?: string; height?: number };

// Month index (0-11) from the device clock. Works for any year.
const getCurrentMonth = () => new Date().getMonth();

export function MonthlyBalanceChart({ title, height = 300 }: Props) {
  const [selected, setSelected] = useState(getCurrentMonth);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpense, setShowExpense] = useState(true);
  const [width, setWidth] = useState(0);

  // Touch tracking (only read/written inside event handlers).
  const touchStart = useRef({ x: 0, y: 0 });
  const horizontalDrag = useRef(false);

  // Keep the highlight in sync with the device date. When the real month rolls
  // over (app left open past midnight, or resumed from background), move the
  // highlight to the new month.
  const lastMonthRef = useRef(getCurrentMonth());
  useEffect(() => {
    const sync = () => {
      const m = getCurrentMonth();
      if (m !== lastMonthRef.current) {
        lastMonthRef.current = m;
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
  const baseY = TOP + plotH;
  const xAt = (i: number) => LEFT + (i / (MONTHS.length - 1)) * plotW;
  const yAt = (v: number) => TOP + plotH - (v / MAX) * plotH;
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
      {/* Header: title left, legend right */}
      <View style={styles.header}>
        {title ? (
          <ThemedText style={styles.title}>{title}</ThemedText>
        ) : (
          <View />
        )}
        <View style={styles.legend}>
          <Pressable
            onPress={() => setShowIncome((v) => !v)}
            style={[styles.legendItem, !showIncome && styles.legendOff]}
          >
            <View
              style={[styles.swatch, { backgroundColor: AppColors.green }]}
            />
            <ThemedText style={styles.legendText}>Income</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => setShowExpense((v) => !v)}
            style={[styles.legendItem, !showExpense && styles.legendOff]}
          >
            <View
              style={[styles.swatch, { backgroundColor: AppColors.orange }]}
            />
            <ThemedText style={styles.legendText}>Expenses</ThemedText>
          </Pressable>
        </View>
      </View>

      {/* Readout: one slim line */}
      <View style={styles.summary}>
        <ThemedText style={styles.month}>{MONTHS[selected]}</ThemedText>
        {showIncome ? (
          <View style={styles.stat}>
            <ThemedText style={styles.statLabel}>Income</ThemedText>
            <ThemedText style={[styles.statValue, { color: AppColors.green }]}>
              {formatINR(INCOME[selected])}
            </ThemedText>
          </View>
        ) : null}
        {showExpense ? (
          <View style={styles.stat}>
            <ThemedText style={styles.statLabel}>Expenses</ThemedText>
            <ThemedText style={[styles.statValue, { color: AppColors.orange }]}>
              {formatINR(EXPENSE[selected])}
            </ThemedText>
          </View>
        ) : null}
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
        // Let the parent ScrollView take vertical swipes, but never steal a horizontal scrub.
        onResponderTerminationRequest={() => !horizontalDrag.current}
      >
        {width > 0 ? (
          <Svg width={width} height={height} pointerEvents="none">
            <Defs>
              <LinearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0"
                  stopColor={AppColors.green}
                  stopOpacity={0.22}
                />
                <Stop offset="1" stopColor={AppColors.green} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0"
                  stopColor={AppColors.orange}
                  stopOpacity={0.2}
                />
                <Stop offset="1" stopColor={AppColors.orange} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {TICKS.map((tick) => (
              <Line
                key={tick}
                x1={LEFT}
                y1={yAt(tick)}
                x2={width - RIGHT}
                y2={yAt(tick)}
                stroke={AppColors.grid}
                strokeWidth={1}
              />
            ))}
            {TICKS.map((tick) => (
              <SvgText
                key={`label-${tick}`}
                x={LEFT - 8}
                y={yAt(tick) + 4}
                fill={AppColors.muted}
                fontSize={11}
                textAnchor="end"
              >
                {tick === 0 ? "₹0" : `₹${tick / 1000}k`}
              </SvgText>
            ))}

            <Line
              x1={guideX}
              y1={TOP}
              x2={guideX}
              y2={baseY}
              stroke={AppColors.muted}
              strokeOpacity={0.55}
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />

            {showExpense ? (
              <Path d={toArea(EXPENSE)} fill="url(#expenseFill)" />
            ) : null}
            {showIncome ? (
              <Path d={toArea(INCOME)} fill="url(#incomeFill)" />
            ) : null}

            {showExpense ? (
              <Polyline
                points={toPoints(EXPENSE)}
                fill="none"
                stroke={AppColors.orange}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {showIncome ? (
              <Polyline
                points={toPoints(INCOME)}
                fill="none"
                stroke={AppColors.green}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}

            {/* Soft halo behind the selected points */}
            {showExpense ? (
              <Circle
                cx={guideX}
                cy={yAt(EXPENSE[selected])}
                r={11}
                fill={AppColors.orange}
                fillOpacity={0.2}
              />
            ) : null}
            {showIncome ? (
              <Circle
                cx={guideX}
                cy={yAt(INCOME[selected])}
                r={11}
                fill={AppColors.green}
                fillOpacity={0.2}
              />
            ) : null}

            {showExpense
              ? EXPENSE.map((v, i) => (
                  <Circle
                    key={`e-${i}`}
                    cx={xAt(i)}
                    cy={yAt(v)}
                    r={i === selected ? 5.5 : 3.5}
                    fill={AppColors.orange}
                  />
                ))
              : null}
            {showIncome
              ? INCOME.map((v, i) => (
                  <Circle
                    key={`i-${i}`}
                    cx={xAt(i)}
                    cy={yAt(v)}
                    r={i === selected ? 6 : 4}
                    fill={AppColors.green}
                  />
                ))
              : null}

            {/* Selected month: highlighted pill behind its label */}
            <Rect
              x={guideX - 17}
              y={height - 25}
              width={34}
              height={20}
              rx={10}
              fill={AppColors.bgCardHover}
            />
            {MONTH_INITIALS.map((letter, i) => {
              const isSelected = i === selected;
              return (
                <SvgText
                  key={`m-${i}`}
                  x={xAt(i)}
                  y={height - 11}
                  fill={isSelected ? AppColors.text : AppColors.muted}
                  fontSize={12}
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
    color: AppColors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  legend: { flexDirection: "row", gap: 6 },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: AppColors.bgInner,
  },
  legendOff: { opacity: 0.4 },
  swatch: { width: 7, height: 7, borderRadius: 4 },
  legendText: {
    color: AppColors.muted,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  summary: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 14,
    rowGap: 2,
    backgroundColor: AppColors.bgInner,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  month: {
    color: AppColors.text,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  stat: { flexDirection: "row", alignItems: "baseline", gap: 5 },
  statLabel: {
    color: AppColors.muted,
    fontSize: 11,
    lineHeight: 18,
    fontWeight: "600",
  },
  statValue: { fontSize: 13, lineHeight: 18, fontWeight: "700" },
});
