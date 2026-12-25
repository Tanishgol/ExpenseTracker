import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { router, type Href } from "expo-router";
import { useRef } from "react";
import {
  OverviewIcon,
  ReportIcon,
  StatisticsIcon,
  TransactionsIcon,
} from "@/components/ui/TabIcons";
import { useAppColors } from "@/hooks/theme-preference";
import { isTabDoubleTap, scrollTabToTop } from "@/hooks/tab-scroll";

function PlusIcon({ color }: { color: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M5 12h14"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const TABS = [
  {
    name: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    Icon: OverviewIcon,
  },
  {
    name: "transaction",
    label: "Transactions",
    href: "/transaction",
    Icon: TransactionsIcon,
  },
  {
    name: "add-transaction",
    label: "Add",
    href: "/add-transaction",
    fab: true,
    Icon: OverviewIcon,
  },
  {
    name: "budget",
    label: "Budget",
    href: "/budget",
    Icon: StatisticsIcon,
  },
  {
    name: "report",
    label: "Reports",
    href: "/report",
    Icon: ReportIcon,
  },
] as const;

type BottomTabBarProps = {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
};

function findRoute(
  routes: { key: string; name: string }[],
  name: string,
) {
  return routes.find(
    (route) =>
      route.name === name ||
      route.name === `${name}/index` ||
      route.name.startsWith(`${name}/`),
  );
}

export function BottomTabBar({
  state,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const colors = useAppColors();
  const activeName = state.routes[state.index]?.name ?? "";
  const lastTap = useRef({ name: "", at: 0 });

  const goTo = (name: string, href: string) => {
    if (name === "add-transaction") {
      router.navigate({ pathname: "/add-transaction", params: { edit: "0", id: "" } } as Href);
      return;
    }
    const route = findRoute(state.routes, name);
    if (route) {
      navigateToTab(route.key);
      return;
    }
    router.navigate(href as Href);
  };

  const onTabPress = (
    name: string,
    href: string,
    isActive: boolean,
    now: number,
  ) => {
    if (!isActive) {
      lastTap.current = { name: "", at: 0 };
      goTo(name, href);
      return;
    }
    if (isTabDoubleTap(lastTap.current, name, now)) {
      lastTap.current = { name: "", at: 0 };
      scrollTabToTop(name);
      return;
    }
    lastTap.current = { name, at: now };
  };

  return (
    <View
      style={[
        styles.safeArea,
        {
          backgroundColor: colors.bgApp,
          borderTopColor: colors.grid,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View style={styles.bar}>
        {TABS.map((tab) => {
          const isActive =
            activeName === tab.name ||
            activeName === `${tab.name}/index` ||
            activeName.startsWith(`${tab.name}/`);

          if ("fab" in tab && tab.fab) {
            return (
              <TouchableOpacity
                key={tab.name}
                style={styles.fabSlot}
                onPress={() => goTo(tab.name, tab.href)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Add Transaction"
              >
                <View
                  style={[
                    styles.fab,
                    {
                      backgroundColor: colors.accent,
                      shadowColor: colors.accent,
                    },
                  ]}
                >
                  <PlusIcon color={colors.accentText} />
                </View>
              </TouchableOpacity>
            );
          }

          const color = isActive ? colors.accent : colors.muted;
          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.item}
              onPress={(event) =>
                onTabPress(
                  tab.name,
                  tab.href,
                  isActive,
                  event.nativeEvent.timestamp ??
                    (event as { timeStamp?: number }).timeStamp ??
                    0,
                )
              }
              activeOpacity={0.7}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <tab.Icon color={color} size={20} />
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    borderTopWidth: 1,
    overflow: "visible",
  },
  bar: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 4,
  },
  label: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: "700",
  },
  fabSlot: {
    width: 72,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -18,
  },
  fab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
