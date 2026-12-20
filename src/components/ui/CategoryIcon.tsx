import { getCategoryColor, isIncomeCategory } from "@/constants/categories";
import { colorWithAlpha } from "@/constants/theme";
import { useAppColors } from "@/hooks/theme-preference";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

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

function TransferIcon({
  color,
  size,
  incoming,
}: IconProps & { incoming?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 9.5h11M14.5 9.5 12 7m2.5 2.5L12 12"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={incoming ? 0.35 : 1}
      />
      <Path
        d="M20.5 14.5h-11M9.5 14.5 12 12m-2.5 2.5L12 17"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={incoming ? 1 : 0.35}
      />
    </Svg>
  );
}

function OtherIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8.5 12 4l8 4.5-8 4.5-8-4.5zM4 12.5 12 17l8-4.5M4 16.5 12 21l8-4.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HealthcareIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2C10.5 3.5 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5L12 21l7-7z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M4 12h3l2-3 2.5 5 2-3H20"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function PersonalCareIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5 13.2 7h3.7L13.9 9.4 15.1 13 12 10.8 8.9 13l1.2-3.6L6.1 7h3.7L12 3.5z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M18 14.5 18.7 16.6H21l-1.8 1.3.7 2.1L18 18.7 16.1 20l.7-2.1-1.8-1.3h2.3L18 14.5zM6 14.5 6.7 16.6H9l-1.8 1.3.7 2.1L6 18.7 4.1 20l.7-2.1-1.8-1.3h2.3L6 14.5z"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function EducationIcon({ color, size }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 10.5 12 6l9 4.5-9 4.5-9-4.5z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M7 12.5v5.2c0 .4 2.2 2.3 5 2.3s5-1.9 5-2.3v-5.2"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M21 10.5v6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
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
  Healthcare: HealthcareIcon,
  "Personal Care": PersonalCareIcon,
  Education: EducationIcon,
  Other: OtherIcon,
};

export function CategoryIcon({
  category,
  size = 18,
  boxSize = 36,
  shape = "rounded",
  incoming = false,
}: {
  category: string;
  size?: number;
  boxSize?: number;
  shape?: "rounded" | "circle";
  incoming?: boolean;
}) {
  const colors = useAppColors();
  const color = getCategoryColor(category, colors.muted);
  const Icon =
    ICONS[category] ?? (isIncomeCategory(category) ? IncomeIcon : OtherIcon);
  const circle = shape === "circle";
  const ink = circle ? "#ffffff" : color;

  return (
    <View
      style={[
        styles.box,
        {
          width: boxSize,
          height: boxSize,
          borderRadius: circle ? boxSize / 2 : boxSize * 0.28,
          backgroundColor: circle ? color : colorWithAlpha(color, 0.12),
        },
      ]}
    >
      {category === "Transfer" ? (
        <TransferIcon color={ink} size={size} incoming={incoming} />
      ) : (
        <Icon color={ink} size={size} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
  },
});
