import { AutoCutSection } from "@/components/budget/AutoCutSection";
import { MonthlyBudgetSection } from "@/components/budget/MonthlyBudgetSection";
import { SavingGoalsSection } from "@/components/budget/SavingGoalsSection";
import { ThemedText } from "@/components/common/themed-text";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useTabScroll } from "@/hooks/tab-scroll";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TABS = [
  { id: "monthly", label: "Monthly Budget" },
  { id: "goals", label: "Saving Goals" },
  { id: "autocut", label: "AutoCut" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function BudgetScreen() {
  const colors = useAppColors();
  const [tab, setTab] = useState<TabId>("monthly");
  const [trackWidth, setTrackWidth] = useState(0);

  const activeIndex = TABS.findIndex((item) => item.id === tab);
  const [progress] = useState(() => new Animated.Value(activeIndex));

  useEffect(() => {
    Animated.spring(progress, {
      toValue: activeIndex,
      useNativeDriver: true,
      damping: 20,
      stiffness: 200,
      mass: 0.8,
    }).start();
  }, [activeIndex, progress]);

  const tabWidth = trackWidth > 0 ? (trackWidth - 8) / TABS.length : 0;
  const translateX = progress.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, tabWidth, tabWidth * 2],
  });

  const scrollRef = useRef<ScrollViewInstance>(null);
  const tabScroll = useTabScroll("budget", () => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  });

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScroll={tabScroll.onScroll}
            scrollEventThrottle={tabScroll.scrollEventThrottle}
          >
            <View style={styles.heading}>
              <ThemedText style={[styles.title, { color: colors.text }]}>
                Budget
              </ThemedText>
              <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
                Track monthly limits, savings goals, and recurring expenses
              </ThemedText>
            </View>

            {/* Animated Segmented Tabs */}
            <View
              onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
              style={[
                styles.tabs,
                { backgroundColor: colors.bgInner, borderColor: colors.grid },
              ]}
            >
              {tabWidth > 0 ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.activePill,
                    {
                      width: tabWidth,
                      backgroundColor: colors.bgCard,
                      transform: [{ translateX }],
                    },
                  ]}
                />
              ) : null}

              {TABS.map((item) => {
                const selected = tab === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setTab(item.id)}
                    style={({ pressed }) => [
                      styles.tab,
                      !selected && pressed && { opacity: 0.7 },
                    ]}
                  >
                    <ThemedText
                      numberOfLines={1}
                      style={[
                        styles.tabText,
                        { color: selected ? colors.text : colors.muted },
                      ]}
                    >
                      {item.label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {tab === "monthly" ? <MonthlyBudgetSection /> : null}
            {tab === "goals" ? <SavingGoalsSection /> : null}
            {tab === "autocut" ? <AutoCutSection /> : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 14,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  heading: { gap: 4 },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  tabs: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 14,
    padding: 4,
    position: "relative",
  },
  activePill: {
    position: "absolute",
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 10,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    zIndex: 1,
  },
  tabText: {
    fontWeight: "700",
    fontSize: 12,
    textAlign: "center",
  },
});
