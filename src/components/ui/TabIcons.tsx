import Svg, { Rect, Path, Circle } from "react-native-svg";

type IconProps = { color: string; size?: number };

export function OverviewIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3.5"
        y="3.5"
        width="7"
        height="7"
        rx="1.5"
        stroke={color}
        strokeWidth={1.8}
      />
      <Rect
        x="13.5"
        y="3.5"
        width="7"
        height="7"
        rx="1.5"
        stroke={color}
        strokeWidth={1.8}
      />
      <Rect
        x="3.5"
        y="13.5"
        width="7"
        height="7"
        rx="1.5"
        stroke={color}
        strokeWidth={1.8}
      />
      <Rect
        x="13.5"
        y="13.5"
        width="7"
        height="7"
        rx="1.5"
        stroke={color}
        strokeWidth={1.8}
      />
    </Svg>
  );
}

export function StatisticsIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3.5" y="12" width="4.5" height="8.5" rx="1.2" fill={color} />
      <Rect x="9.75" y="3.5" width="4.5" height="17" rx="1.2" fill={color} />
      <Rect x="16" y="8.5" width="4.5" height="12" rx="1.2" fill={color} />
    </Svg>
  );
}

export function AddExpenseIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 7.5v9M7.5 12h9"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function TransactionsIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5.5 3.5h13v17l-2.17-1.6-2.16 1.6-2.17-1.6-2.17 1.6-2.16-1.6-2.17 1.6z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M9 9h6M9 13h6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ReportIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 3.5h8.5L19.5 9v11.5H6V3.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M14.5 3.5V9h5.5M8.5 13h7M8.5 16.5h5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SettingsIcon({ color, size = 22 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="3" stroke={color} strokeWidth={1.8} />
      <Path
        d="M19.4 14.5a1.6 1.6 0 0 0 .3 1.8l.05.05a1.95 1.95 0 1 1-2.76 2.76l-.05-.05a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-.97 1.46V21a1.95 1.95 0 1 1-3.9 0v-.08A1.6 1.6 0 0 0 9.3 19.46a1.6 1.6 0 0 0-1.8.3l-.05.05a1.95 1.95 0 1 1-2.76-2.76l.05-.05a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.46-.97H3a1.95 1.95 0 1 1 0-3.9h.08A1.6 1.6 0 0 0 4.54 9.3a1.6 1.6 0 0 0-.3-1.8l-.05-.05a1.95 1.95 0 1 1 2.76-2.76l.05.05a1.6 1.6 0 0 0 1.8.3h.08a1.6 1.6 0 0 0 .97-1.46V3a1.95 1.95 0 1 1 3.9 0v.08a1.6 1.6 0 0 0 .97 1.46 1.6 1.6 0 0 0 1.8-.3l.05-.05a1.95 1.95 0 1 1 2.76 2.76l-.05.05a1.6 1.6 0 0 0-.3 1.8v.08a1.6 1.6 0 0 0 1.46.97H21a1.95 1.95 0 1 1 0 3.9h-.08a1.6 1.6 0 0 0-1.46.97z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
