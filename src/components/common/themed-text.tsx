import { Text, type TextProps } from "react-native";

import { useAppColors } from "@/hooks/theme-preference";

export function ThemedText({ style, ...rest }: TextProps) {
  const colors = useAppColors();

  return <Text style={[{ color: colors.text }, style]} {...rest} />;
}
