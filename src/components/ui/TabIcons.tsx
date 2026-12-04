import { SymbolView } from "expo-symbols";

type IconProps = { color: string; size?: number };

export function OverviewIcon({ color, size = 22 }: IconProps) {
  return (
    <SymbolView
      name={{ ios: "square.grid.2x2", android: "grid_view", web: "grid_view" }}
      tintColor={color}
      size={size}
    />
  );
}

export function StatisticsIcon({ color, size = 22 }: IconProps) {
  return (
    <SymbolView
      name={{ ios: "chart.bar.fill", android: "bar_chart", web: "bar_chart" }}
      tintColor={color}
      size={size}
    />
  );
}

export function TransactionsIcon({ color, size = 22 }: IconProps) {
  return (
    <SymbolView
      name={{
        ios: "list.bullet.rectangle",
        android: "receipt_long",
        web: "receipt_long",
      }}
      tintColor={color}
      size={size}
    />
  );
}

export function ReportIcon({ color, size = 22 }: IconProps) {
  return (
    <SymbolView
      name={{ ios: "doc.text", android: "description", web: "description" }}
      tintColor={color}
      size={size}
    />
  );
}
