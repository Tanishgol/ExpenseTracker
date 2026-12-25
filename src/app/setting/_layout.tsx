import { Stack } from "expo-router";

export const unstable_settings = {
  anchor: "index",
};

export default function SettingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="category-information" />
      <Stack.Screen name="appearance" />
      <Stack.Screen name="display" />
      <Stack.Screen name="regional" />
      <Stack.Screen name="wallet" />
      <Stack.Screen name="transactions" />
      <Stack.Screen name="backup" />
      <Stack.Screen name="about" />
    </Stack>
  );
}
