import { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { ThemedText } from "@/components/themed-text";
import { AppCard } from "@/components/ui/AppCard";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { EXPENSE_CATEGORY_GUIDE } from "@/constants/categories";
import {
  AppSpacing,
  BottomTabInset,
  colorWithAlpha,
  getCategoryColor,
} from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { useTransactions } from "@/store/transactions";

export default function CategoryInformationScreen() {
  const colors = useAppColors();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const { transactions } = useTransactions();

  const counts = useMemo(() => {
    const next: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type !== "expense") continue;
      next[tx.category] = (next[tx.category] ?? 0) + 1;
    }
    return next;
  }, [transactions]);

  const openCategory = (category: string) => {
    router.push(
      `/transaction?category=${encodeURIComponent(category)}` as Href,
    );
  };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <ThemedText style={[styles.title, { color: colors.text }]}>
            Expense Categories
          </ThemedText>
          <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
            Understand how your spending is organized
          </ThemedText>

          <View style={[styles.grid, isWide && styles.gridWide]}>
            {EXPENSE_CATEGORY_GUIDE.map((category) => {
              const accent = getCategoryColor(category.name, colors);
              const count = counts[category.name] ?? 0;

              return (
                <AppCard
                  key={category.name}
                  style={[styles.card, isWide && styles.cardWide]}
                >
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: colorWithAlpha(accent, 0.12),
                        borderColor: colors.grid,
                      },
                    ]}
                  >
                    <ThemedText style={[styles.badgeText, { color: accent }]}>
                      Total Transactions: {count}
                    </ThemedText>
                  </View>

                  <CategoryIcon
                    category={category.name}
                    size={24}
                    boxSize={48}
                  />

                  <ThemedText style={[styles.cardTitle, { color: accent }]}>
                    {category.name}
                  </ThemedText>
                  <ThemedText
                    style={[styles.cardDescription, { color: colors.muted }]}
                  >
                    {category.description}
                  </ThemedText>

                  <ThemedText style={[styles.typicalLabel, { color: colors.text }]}>
                    Typical expenses include:
                  </ThemedText>
                  <View style={styles.typicalList}>
                    {category.typical.map((item) => (
                      <View key={item} style={styles.typicalRow}>
                        <ThemedText style={{ color: accent }}>• </ThemedText>
                        <ThemedText
                          style={[styles.typicalItem, { color: colors.muted }]}
                        >
                          {item}
                        </ThemedText>
                      </View>
                    ))}
                  </View>

                  <Pressable
                    onPress={() => openCategory(category.name)}
                    style={[
                      styles.viewButton,
                      { backgroundColor: colors.green },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${category.name} transactions`}
                  >
                    <ThemedText
                      style={[
                        styles.viewButtonText,
                        { color: colors.onAccent },
                      ]}
                    >
                      View Transactions
                    </ThemedText>
                  </Pressable>
                </AppCard>
              );
            })}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 12,
  },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  grid: { gap: 14 },
  gridWide: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  card: {
    overflow: "hidden",
    borderRadius: 24,
    padding: 18,
    paddingTop: 22,
    gap: 8,
  },
  cardWide: {
    flexBasis: "47%",
    flexGrow: 1,
    maxWidth: "49%",
  },
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomLeftRadius: 14,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  cardTitle: { fontSize: 18, fontWeight: "800", marginTop: 8 },
  cardDescription: { fontSize: 12, lineHeight: 18, marginBottom: 8 },
  typicalLabel: { fontSize: 13, fontWeight: "600" },
  typicalList: { gap: 6, marginBottom: 8 },
  typicalRow: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  typicalItem: { flex: 1, fontSize: 13, lineHeight: 18 },
  viewButton: {
    alignSelf: "flex-end",
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  viewButtonText: { fontSize: 13, fontWeight: "700" },
});
