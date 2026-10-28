import { Redirect, type Href } from "expo-router";

export default function SettingAliasScreen() {
  return <Redirect href={"/setting" as Href} />;
}
