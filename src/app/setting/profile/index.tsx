import { PillButton, TextField } from "@/components/budget/shared";
import { ThemedText } from "@/components/common/themed-text";
import { FormField } from "@/components/forms/FormField";
import { FormSheet } from "@/components/forms/FormSheet";
import { AppCard } from "@/components/ui/AppCard";
import { AppSpacing, BottomTabInset } from "@/constants/theme";
import { useAppColors, useThemePreference } from "@/hooks/theme-preference";
import { useCurrency } from "@/hooks/use-currency";
import { useDisplayAmount, useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import {
    EMAIL_MAX,
    isValidEmail,
    isValidPhone,
    NAME_MAX,
    sanitizePhone,
} from "@/utils/validation";
import { router, type Href } from "expo-router";
import { useState } from "react";
import {
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const colors = useAppColors();
  const formatINR = useCurrency().format;
  const { scheme, setScheme } = useThemePreference();
  const profile = useProfile();
  const { totals, transactions } = useTransactions();
  const displayAmount = useDisplayAmount();
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: profile.name,
    displayName: profile.displayName,
    email: profile.email,
    phone: profile.phone,
    city: profile.city,
  });
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
  }>({});
  const [saved, setSaved] = useState(false);

  const openEditor = () => {
    setDraft({
      name: profile.name,
      displayName: profile.displayName,
      email: profile.email,
      phone: profile.phone,
      city: profile.city,
    });
    setErrors({});
    setSaved(false);
    setEditorOpen(true);
  };

  const saveProfile = () => {
    const nextErrors: { name?: string; email?: string; phone?: string } = {};
    const name = draft.name.trim();
    if (!name) nextErrors.name = "Enter your name.";
    else if (name.length > NAME_MAX) {
      nextErrors.name = `Use ${NAME_MAX} characters or fewer.`;
    }
    if (draft.email.trim() && !isValidEmail(draft.email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (draft.phone.trim() && !isValidPhone(draft.phone)) {
      nextErrors.phone = "Enter a phone number with 8 to 15 digits.";
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    profile.updateProfile({
      name: draft.name.trim(),
      displayName: draft.displayName.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      city: draft.city.trim(),
    });
    setEditorOpen(false);
    setSaved(true);
  };

  const money = (value: number) => displayAmount(value, formatINR);

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ThemedText style={[styles.title, { color: colors.text }]}>
              Profile
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.muted }]}>
              Your identity, privacy, and shortcuts for ExpenseTracker
            </ThemedText>

            {saved ? (
              <View
                style={[
                  styles.notice,
                  {
                    backgroundColor: colors.incomeTint,
                    borderColor: colors.green,
                  },
                ]}
              >
                <ThemedText style={{ color: colors.green, fontWeight: "700" }}>
                  Profile updated.
                </ThemedText>
              </View>
            ) : null}

            <AppCard style={styles.hero}>
              <View style={[styles.avatar, { backgroundColor: colors.green }]}>
                <ThemedText
                  style={[styles.avatarText, { color: colors.onAccent }]}
                >
                  {profile.initials}
                </ThemedText>
              </View>
              <ThemedText style={[styles.heroName, { color: colors.text }]}>
                {profile.name}
              </ThemedText>
              <ThemedText style={{ color: colors.muted }}>
                {profile.email || "Add an email so receipts can find you"}
              </ThemedText>
              {profile.city ? (
                <ThemedText style={{ color: colors.muted }}>
                  {profile.city}
                </ThemedText>
              ) : null}
              <PillButton label="Edit profile" tone="primary" onPress={openEditor} />
            </AppCard>

            <AppCard style={styles.statsCard}>
              <View style={styles.stat}>
                <ThemedText style={[styles.statValue, { color: colors.text }]}>
                  {money(totals.balance)}
                </ThemedText>
                <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                  Balance
                </ThemedText>
              </View>
              <View style={[styles.statRule, { backgroundColor: colors.grid }]} />
              <View style={styles.stat}>
                <ThemedText style={[styles.statValue, { color: colors.text }]}>
                  {transactions.length}
                </ThemedText>
                <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                  Transactions
                </ThemedText>
              </View>
              <View style={[styles.statRule, { backgroundColor: colors.grid }]} />
              <View style={styles.stat}>
                <ThemedText style={[styles.statValue, { color: colors.green }]}>
                  {Math.round(totals.savingsRate)}%
                </ThemedText>
                <ThemedText style={{ color: colors.muted, fontSize: 12 }}>
                  Saved
                </ThemedText>
              </View>
            </AppCard>

            <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
              ACCOUNT
            </ThemedText>
            <AppCard style={styles.listCard}>
              <InfoRow label="Name" value={profile.name} />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <InfoRow label="Email" value={profile.email || "Not set"} />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <InfoRow label="Phone" value={profile.phone || "Not set"} />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <InfoRow label="City" value={profile.city || "Not set"} />
            </AppCard>

            <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
              PRIVACY & PREFERENCES
            </ThemedText>
            <AppCard style={styles.listCard}>
              <ToggleRow
                title="Hide amounts on Dashboard"
                hint="Replace totals with dots on the home screen"
                value={profile.hideBalances}
                onValueChange={(value) => {
                  profile.updateProfile({ hideBalances: value });
                  setSaved(false);
                }}
              />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <ToggleRow
                title="Dark mode"
                hint="Match the rest of ExpenseTracker"
                value={scheme === "dark"}
                onValueChange={(value) => setScheme(value ? "dark" : "light")}
              />
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <View style={styles.prefBlock}>
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                  Default transaction type
                </ThemedText>
                <ThemedText style={[styles.rowHint, { color: colors.muted }]}>
                  Used when you open Add Transaction
                </ThemedText>
                <View style={styles.typeRow}>
                  {(["expense", "income"] as const).map((type) => {
                    const selected = profile.defaultTransactionType === type;
                    const accent = type === "income" ? colors.green : colors.red;
                    return (
                      <Pressable
                        key={type}
                        onPress={() =>
                          profile.updateProfile({ defaultTransactionType: type })
                        }
                        style={[
                          styles.typeChip,
                          {
                            borderColor: selected ? accent : colors.grid,
                            backgroundColor: selected
                              ? type === "income"
                                ? colors.incomeTint
                                : colors.redTint
                              : colors.bgInner,
                          },
                        ]}
                      >
                        <ThemedText
                          style={{
                            color: selected ? accent : colors.muted,
                            fontWeight: "700",
                          }}
                        >
                          {type === "income" ? "Income" : "Expense"}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </AppCard>

            <ThemedText style={[styles.sectionLabel, { color: colors.muted }]}>
              SHORTCUTS
            </ThemedText>
            <AppCard style={styles.listCard}>
              <Pressable
                onPress={() => router.push("/setting" as Href)}
                style={styles.linkRow}
              >
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                  Settings
                </ThemedText>
                <ThemedText style={{ color: colors.muted }}>Currency, about</ThemedText>
              </Pressable>
              <View style={[styles.divider, { backgroundColor: colors.grid }]} />
              <Pressable
                onPress={() =>
                  router.push("/setting/category-information" as Href)
                }
                style={styles.linkRow}
              >
                <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
                  Categories
                </ThemedText>
                <ThemedText style={{ color: colors.muted }}>
                  How expenses are grouped
                </ThemedText>
              </Pressable>
            </AppCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <FormSheet
        visible={editorOpen}
        title="Edit profile"
        onClose={() => setEditorOpen(false)}
      >
        <FormField label="Full name" required error={errors.name}>
          <TextField
            value={draft.name}
            onChange={(value) => {
              setDraft((current) => ({ ...current, name: value }));
              setErrors((current) => ({ ...current, name: undefined }));
            }}
            placeholder="Your name"
            error={Boolean(errors.name)}
            autoCapitalize="words"
            maxLength={NAME_MAX}
            returnKeyType="next"
            accessibilityLabel="Full name"
          />
        </FormField>
        <FormField label="Display name">
          <TextField
            value={draft.displayName}
            onChange={(value) =>
              setDraft((current) => ({ ...current, displayName: value }))
            }
            placeholder="Shown on the dashboard"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Display name"
          />
        </FormField>
        <FormField label="Email" error={errors.email}>
          <TextField
            value={draft.email}
            onChange={(value) => {
              setDraft((current) => ({ ...current, email: value }));
              setErrors((current) => ({ ...current, email: undefined }));
            }}
            placeholder="you@email.com"
            error={Boolean(errors.email)}
            keyboard="email"
            maxLength={EMAIL_MAX}
            accessibilityLabel="Email"
          />
        </FormField>
        <FormField label="Phone" error={errors.phone}>
          <TextField
            value={draft.phone}
            onChange={(value) => {
              setDraft((current) => ({
                ...current,
                phone: sanitizePhone(value),
              }));
              setErrors((current) => ({ ...current, phone: undefined }));
            }}
            placeholder="Optional"
            error={Boolean(errors.phone)}
            keyboard="phone"
            accessibilityLabel="Phone"
          />
        </FormField>
        <FormField label="City">
          <TextField
            value={draft.city}
            onChange={(value) =>
              setDraft((current) => ({ ...current, city: value }))
            }
            placeholder="Melbourne"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="City"
          />
        </FormField>
        <PillButton label="Save profile" tone="primary" onPress={saveProfile} />
      </FormSheet>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.infoRow}>
      <ThemedText style={[styles.rowHint, { color: colors.muted }]}>
        {label}
      </ThemedText>
      <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
        {value}
      </ThemedText>
    </View>
  );
}

function ToggleRow({
  title,
  hint,
  value,
  onValueChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.rowCopy}>
        <ThemedText style={[styles.rowTitle, { color: colors.text }]}>
          {title}
        </ThemedText>
        <ThemedText style={[styles.rowHint, { color: colors.muted }]}>
          {hint}
        </ThemedText>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.track, true: colors.green }}
        thumbColor={colors.onAccent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  safeArea: { flex: 1 },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s3,
    gap: 12,
  },
  title: { fontSize: 24, fontWeight: "700" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  notice: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  hero: { padding: 20, alignItems: "center", gap: 8, borderRadius: 16 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 24, fontWeight: "800" },
  heroName: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  statsCard: {
    paddingVertical: 16,
    paddingHorizontal: 8,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
  },
  stat: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { fontSize: 16, fontWeight: "700" },
  statRule: { width: StyleSheet.hairlineWidth, height: 36 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginTop: 6,
  },
  listCard: { padding: 4, borderRadius: 16 },
  infoRow: { paddingHorizontal: 12, paddingVertical: 12, gap: 4 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  prefBlock: { paddingHorizontal: 12, paddingVertical: 12, gap: 8 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowHint: { fontSize: 12 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },
  typeRow: { flexDirection: "row", gap: 8 },
  typeChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  linkRow: { paddingHorizontal: 12, paddingVertical: 14, gap: 2 },
});
