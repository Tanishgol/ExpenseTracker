import { View, StyleSheet } from "react-native";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { isIncomeCategory } from "@/constants/categories";
import { getCategoryColor } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";

type IconProps = { color: string; size: number };

function FoodIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 3v8M6 3v5.5c0 1.4 1 2.5 2 2.5s2-1.1 2-2.5V3M8 13v8M16 8v13M16 8c1.8 0 3-1.5 3-4h-6c0 2.5 1.2 4 3 4z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function IncomeIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3.5"
        y="6.5"
        width="17"
        height="11"
        rx="2"
        stroke={color}
        strokeWidth={1.8}
      />
      <Circle cx="12" cy="12" r="2.2" stroke={color} strokeWidth={1.8} />
      <Path
        d="M3.5 10h17"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function UtilitiesIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M13 3 6 13h6l-1 8 7-10h-6l1-8z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HousingIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function TransportIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 14.5 5.5 8.5A2 2 0 0 1 7.4 7h9.2a2 2 0 0 1 1.9 1.5L20 14.5v3a1 1 0 0 1-1 1h-1.2v-1.2a1.3 1.3 0 1 0-2.6 0V18.5H8.8v-1.2a1.3 1.3 0 1 0-2.6 0V18.5H5a1 1 0 0 1-1-1v-3z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M4 14.5h16"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function ShoppingIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 8.5h11l-1 11h-9l-1-11z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M9 8.5V7a3 3 0 0 1 6 0v1.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function EntertainmentIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3.5"
        y="6.5"
        width="17"
        height="12"
        rx="2"
        stroke={color}
        strokeWidth={1.8}
      />
      <Path
        d="M10.5 10.5v5l5-2.5-5-2.5z"
        fill={color}
        stroke={color}
        strokeWidth={1}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function OtherIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 4.5 14.2 9l5 .7-3.6 3.5.9 4.9L12 16.3 7.5 18.1l.9-4.9L4.8 9.7l5-.7L12 4.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const ICONS: Record<string, (props: IconProps) => React.JSX.Element> = {
  Food: FoodIcon,
  Income: IncomeIcon,
  Utilities: UtilitiesIcon,
  Housing: HousingIcon,
  Transportation: TransportIcon,
  Shopping: ShoppingIcon,
  Entertainment: EntertainmentIcon,
  Other: OtherIcon,
};

export function CategoryIcon({
  category,
  size = 18,
  boxSize = 36,
}: {
  category: string;
  size?: number;
  boxSize?: number;
}) {
  const colors = useAppColors();
  const color = getCategoryColor(category, colors);
  const Icon =
    ICONS[category] ?? (isIncomeCategory(category) ? IncomeIcon : OtherIcon);

  return (
    <View
      style={[
        styles.box,
        {
          width: boxSize,
          height: boxSize,
          borderRadius: boxSize * 0.28,
          backgroundColor: `${color}22`,
        },
      ]}
    >
      <Icon color={color} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
  },
});
