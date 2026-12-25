import { ThemedText } from "@/components/common/themed-text";
import {
  SettingsGroup,
  SettingsIcon,
  SettingsNavRow,
  SettingsScreen,
  SettingsSection,
} from "@/components/settings/ui";
import { useAppColors } from "@/hooks/theme-preference";
import { useProfile } from "@/store/profile";
import { router, type Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

export default function SettingScreen() {
  const colors = useAppColors();
  const profile = useProfile();
  const name = profile.name.trim() || "Your profile";

  return (
    <SettingsScreen
      title="Settings"
      subtitle="Preferences, backups, and app information"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, personal profile`}
        onPress={() => router.push("/setting/profile" as Href)}
        style={({ pressed }) => [
          styles.profile,
          {
            backgroundColor: colors.bgCard,
            borderColor: colors.grid,
          },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
          <ThemedText style={[styles.avatarText, { color: colors.accentText }]}>
            {profile.initials}
          </ThemedText>
        </View>
        <View style={styles.profileCopy}>
          <ThemedText
            style={[styles.profileName, { color: colors.text }]}
            numberOfLines={1}
          >
            {name}
          </ThemedText>
          <ThemedText style={[styles.profileHint, { color: colors.muted }]}>
            Personal profile
          </ThemedText>
        </View>
        <ThemedText style={[styles.chevron, { color: colors.muted }]}>›</ThemedText>
      </Pressable>

      <SettingsSection label="PREFERENCES">
        <SettingsGroup>
          <SettingsNavRow
            title="Appearance"
            description="Theme and accent colour"
            tone={colors.amber}
            icon={<SettingsIcon name="appearance" color={colors.amber} />}
            onPress={() => router.push("/setting/appearance" as Href)}
          />
          <SettingsNavRow
            title="Display preferences"
            description="Amounts, decimals, and number formatting"
            tone={colors.blue}
            icon={<SettingsIcon name="display" color={colors.blue} />}
            onPress={() => router.push("/setting/display" as Href)}
          />
          <SettingsNavRow
            title="Regional preferences"
            description="Default currency and date format"
            tone={colors.green}
            icon={<SettingsIcon name="regional" color={colors.green} />}
            onPress={() => router.push("/setting/regional" as Href)}
          />
          <SettingsNavRow
            title="Wallet preferences"
            description="Default wallet for new transactions"
            tone={colors.purple}
            icon={<SettingsIcon name="wallet" color={colors.purple} />}
            onPress={() => router.push("/setting/wallet" as Href)}
          />
          <SettingsNavRow
            title="Transaction preferences"
            description="Default income or expense type"
            tone={colors.orange}
            icon={<SettingsIcon name="transactions" color={colors.orange} />}
            last
            onPress={() => router.push("/setting/transactions" as Href)}
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection label="SECURITY & DATA">
        <SettingsGroup>
          <SettingsNavRow
            title="Backup and restore"
            description="Automatic backup, export, and restore"
            tone={colors.green}
            icon={<SettingsIcon name="backup" color={colors.green} />}
            last
            onPress={() => router.push("/setting/backup" as Href)}
          />
        </SettingsGroup>
      </SettingsSection>

      <SettingsSection label="INFORMATION">
        <SettingsGroup>
          <SettingsNavRow
            title="About"
            description="App version and information"
            tone={colors.blue}
            icon={<SettingsIcon name="about" color={colors.blue} />}
            last
            onPress={() => router.push("/setting/about" as Href)}
          />
        </SettingsGroup>
      </SettingsSection>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  profile: {
    minHeight: 76,
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "800" },
  profileCopy: { flex: 1, minWidth: 0, gap: 2 },
  profileName: { fontSize: 18, fontWeight: "800" },
  profileHint: { fontSize: 13 },
  chevron: { fontSize: 22, fontWeight: "500" },
  pressed: { opacity: 0.72 },
});
