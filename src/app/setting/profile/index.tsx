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
import { Fragment, memo, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

type Draft = {
  name: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
};
type ProfileErrors = Partial<Record<"name" | "email" | "phone", string>>;

const EMPTY_DRAFT: Draft = {
  name: "",
  displayName: "",
  email: "",
  phone: "",
  city: "",
};
const TRANSACTION_TYPES = ["expense", "income"] as const;
const NOTICE_MS = 3000;

function validate(draft: Draft): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = draft.name.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim();

  if (!name) errors.name = "Enter your name.";
  else if (name.length > NAME_MAX) {
    errors.name = `Use ${NAME_MAX} characters or fewer.`;
  }
  if (email && !isValidEmail(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (phone && !isValidPhone(phone)) {
    errors.phone = "Enter a phone number with 8 to 15 digits.";
  }
  return errors;
}

export default function ProfileScreen() {
  const colors = useAppColors();
  const { format } = useCurrency();
  const { scheme, setScheme } = useThemePreference();
  const profile = useProfile();
  const { totals, transactions } = useTransactions();
  const displayAmount = useDisplayAmount();

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  const balance = useMemo(
    () => displayAmount(totals.balance, format),
    [displayAmount, format, totals.balance],
  );
  const savingsRate = Number.isFinite(totals.savingsRate)
    ? Math.round(totals.savingsRate)
    : 0;

  const stats = useMemo(
    () => [
      { label: "Balance", value: balance, color: colors.text },
      {
        label: "Transactions",
        value: `${transactions.length}`,
        color: colors.text,
      },
      {
        label: "Saved",
        value: `${savingsRate}%`,
        color: savingsRate < 0 ? colors.red : colors.green,
      },
    ],
    [balance, colors.green, colors.red, colors.text, savingsRate, transactions.length],
  );

  const details = useMemo(
    () => [
      { label: "Display name", value: profile.displayName, icon: "user" as const },
      { label: "Email", value: profile.email, icon: "mail" as const },
      { label: "Phone", value: profile.phone, icon: "phone" as const },
      { label: "City", value: profile.city, icon: "pin" as const },
    ],
    [profile.city, profile.displayName, profile.email, profile.phone],
  );

  const openEditor = useCallback(() => {
    const { name, displayName, email, phone, city } = profile;
    setDraft({ name, displayName, email, phone, city });
    setErrors({});
    setSaved(false);
    setEditorOpen(true);
  }, [profile]);

  const setField = useCallback(
    (field: keyof Draft) => (value: string) => {
      setDraft((current) => ({ ...current, [field]: value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
    },
    [],
  );

  const saveProfile = useCallback(() => {
    const nextErrors = validate(draft);
    if (Object.keys(nextErrors).length > 0) {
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
  }, [draft, profile]);

  const divider = (
    <View style={[styles.divider, { backgroundColor: colors.grid }]} />
  );
  const muted = { color: colors.muted };

  return (
    <View style={[styles.page, { backgroundColor: colors.bgApp }]}>
      <SafeAreaView edges={["left", "right"]} style={styles.page}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerBlock}>
            <ThemedText accessibilityRole="header" style={styles.title}>
              Profile
            </ThemedText>
            <ThemedText style={[styles.subtitle, muted]}>
              Your identity, privacy, and shortcuts
            </ThemedText>
          </View>

          {saved ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.notice,
                {
                  backgroundColor: colors.incomeTint,
                  borderColor: colors.green,
                },
              ]}
            >
              <ThemedText style={[styles.strong, { color: colors.green }]}>
                Profile updated.
              </ThemedText>
            </View>
          ) : null}

          {/* Summary Hero */}
          <AppCard style={styles.summary}>
            <View style={styles.identity}>
              <View
                style={[
                  styles.avatarRing,
                  { borderColor: `${colors.green}33` },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: colors.green }]}>
                  <ThemedText
                    maxFontSizeMultiplier={1.2}
                    style={[styles.avatarText, { color: colors.onAccent }]}
                  >
                    {profile.initials}
                  </ThemedText>
                </View>
              </View>
              <View style={styles.copy}>
                <ThemedText style={styles.name} numberOfLines={2}>
                  {profile.name}
                </ThemedText>
                <ThemedText style={[styles.hint, muted]} numberOfLines={1}>
                  {profile.email || "No email added"}
                </ThemedText>
                {profile.city ? (
                  <ThemedText style={[styles.cityText, muted]} numberOfLines={1}>
                    {profile.city}
                  </ThemedText>
                ) : null}
              </View>
            </View>

            <View
              style={[
                styles.stats,
                {
                  borderColor: colors.grid,
                  backgroundColor: colors.bgInner,
                },
              ]}
            >
              {stats.map((stat, index) => (
                <Fragment key={stat.label}>
                  {index > 0 ? (
                    <View
                      style={[
                        styles.statDivider,
                        { backgroundColor: colors.grid },
                      ]}
                    />
                  ) : null}
                  <View
                    accessible
                    accessibilityLabel={
                      stat.label === "Balance" && profile.hideBalances
                        ? "Balance hidden"
                        : `${stat.label}: ${stat.value}`
                    }
                    style={styles.stat}
                  >
                    <ThemedText
                      style={[styles.statValue, { color: stat.color }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                    >
                      {stat.value}
                    </ThemedText>
                    <ThemedText style={[styles.statLabel, muted]}>
                      {stat.label}
                    </ThemedText>
                  </View>
                </Fragment>
              ))}
            </View>

            <PillButton
              label="Edit profile"
              tone="primary"
              onPress={openEditor}
            />
          </AppCard>

          {/* Details */}
          <SectionTitle title="YOUR DETAILS" />
          <AppCard style={styles.list}>
            {details.map((item, index) => (
              <Fragment key={item.label}>
                {index > 0 ? divider : null}
                <View accessible style={styles.row}>
                  <View
                    style={[
                      styles.iconTile,
                      { backgroundColor: colors.bgInner },
                    ]}
                  >
                    <RowIcon name={item.icon} color={colors.muted} />
                  </View>
                  <ThemedText style={[styles.detailLabel, muted]}>
                    {item.label}
                  </ThemedText>
                  <ThemedText
                    selectable
                    numberOfLines={1}
                    style={[
                      styles.detailValue,
                      !item.value && { color: colors.muted, fontWeight: "500" },
                    ]}
                  >
                    {item.value || "Not set"}
                  </ThemedText>
                </View>
              </Fragment>
            ))}
          </AppCard>

          {/* Privacy & Preferences */}
          <SectionTitle title="PRIVACY & PREFERENCES" />
          <AppCard style={styles.list}>
            <ToggleRow
              title="Hide amounts"
              hint="Show dots instead of totals"
              value={profile.hideBalances}
              onValueChange={(hideBalances) => {
                profile.updateProfile({ hideBalances });
                setSaved(false);
              }}
            />
            {divider}
            <ToggleRow
              title="Dark mode"
              hint="Use a dark background across the app"
              value={scheme === "dark"}
              onValueChange={(dark) => setScheme(dark ? "dark" : "light")}
            />
            {divider}
            <View style={styles.typeBlock}>
              <View style={styles.typeCopy}>
                <ThemedText style={styles.rowTitle}>
                  Default transaction type
                </ThemedText>
                <ThemedText style={[styles.hint, muted]}>
                  Preselected when you add a transaction
                </ThemedText>
              </View>
              <View
                accessibilityRole="radiogroup"
                style={[
                  styles.segment,
                  {
                    backgroundColor: colors.bgInner,
                    borderColor: colors.grid,
                  },
                ]}
              >
                {TRANSACTION_TYPES.map((type) => {
                  const selected = profile.defaultTransactionType === type;
                  const income = type === "income";
                  const accent = income ? colors.green : colors.red;
                  const tint = income ? colors.incomeTint : colors.redTint;
                  return (
                    <Pressable
                      key={type}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() =>
                        profile.updateProfile({ defaultTransactionType: type })
                      }
                      style={({ pressed }) => [
                        styles.segmentItem,
                        selected && {
                          backgroundColor: tint,
                          borderColor: accent,
                          borderWidth: 1,
                        },
                        !selected && pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText
                        style={[
                          styles.segmentText,
                          { color: selected ? accent : colors.muted },
                        ]}
                      >
                        {income ? "Income" : "Expense"}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </AppCard>

          {/* Shortcuts */}
          <SectionTitle title="SHORTCUTS" />
          <AppCard style={styles.list}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings, currency and about"
              onPress={() => router.push("/setting" as Href)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.iconTile,
                  { backgroundColor: `${colors.green}1A` },
                ]}
              >
                <RowIcon name="settings" color={colors.green} />
              </View>
              <View style={styles.copy}>
                <ThemedText style={styles.rowTitle}>Settings</ThemedText>
                <ThemedText style={[styles.hint, muted]}>
                  Currency, backups, and about
                </ThemedText>
              </View>
              <ThemedText style={[styles.chevron, muted]}>›</ThemedText>
            </Pressable>
            {divider}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Categories, how expenses are grouped"
              onPress={() =>
                router.push("/setting/category-information" as Href)
              }
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View
                style={[
                  styles.iconTile,
                  { backgroundColor: `${colors.blue}1A` },
                ]}
              >
                <RowIcon name="grid" color={colors.blue} />
              </View>
              <View style={styles.copy}>
                <ThemedText style={styles.rowTitle}>Categories</ThemedText>
                <ThemedText style={[styles.hint, muted]}>
                  How expenses are grouped
                </ThemedText>
              </View>
              <ThemedText style={[styles.chevron, muted]}>›</ThemedText>
            </Pressable>
          </AppCard>
        </ScrollView>
      </SafeAreaView>

      <FormSheet
        visible={editorOpen}
        title="Edit profile"
        onClose={() => setEditorOpen(false)}
      >
        <FormField label="Full name" required error={errors.name}>
          <TextField
            value={draft.name}
            onChange={setField("name")}
            placeholder="Your name"
            error={Boolean(errors.name)}
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Full name"
          />
        </FormField>
        <FormField label="Display name">
          <TextField
            value={draft.displayName}
            onChange={setField("displayName")}
            placeholder="Shown on the dashboard"
            autoCapitalize="words"
            maxLength={NAME_MAX}
            accessibilityLabel="Display name"
          />
        </FormField>
        <FormField label="Email" error={errors.email}>
          <TextField
            value={draft.email}
            onChange={setField("email")}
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
            onChange={(value) => setField("phone")(sanitizePhone(value))}
            placeholder="Optional"
            error={Boolean(errors.phone)}
            keyboard="phone"
            accessibilityLabel="Phone"
          />
        </FormField>
        <FormField label="City">
          <TextField
            value={draft.city}
            onChange={setField("city")}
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

const SectionTitle = memo(function SectionTitle({ title }: { title: string }) {
  const colors = useAppColors();
  return (
    <ThemedText
      accessibilityRole="header"
      style={[styles.sectionTitle, { color: colors.muted }]}
    >
      {title}
    </ThemedText>
  );
});

const ToggleRow = memo(function ToggleRow({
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
    <View style={styles.row}>
      <View style={styles.copy}>
        <ThemedText style={styles.rowTitle}>{title}</ThemedText>
        <ThemedText style={[styles.hint, { color: colors.muted }]}>
          {hint}
        </ThemedText>
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={hint}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.track, true: colors.green }}
        thumbColor={colors.onAccent}
      />
    </View>
  );
});

const RowIcon = memo(function RowIcon({
  name,
  color,
}: {
  name: "user" | "mail" | "phone" | "pin" | "settings" | "grid";
  color: string;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      {name === "user" ? (
        <>
          <Path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" {...stroke} />
          <Path d="M5 20a7 7 0 0 1 14 0" {...stroke} />
        </>
      ) : null}
      {name === "mail" ? (
        <>
          <Path d="M4 6h16v12H4z" {...stroke} />
          <Path d="M4 7l8 6 8-6" {...stroke} />
        </>
      ) : null}
      {name === "phone" ? (
        <Path
          d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"
          {...stroke}
        />
      ) : null}
      {name === "pin" ? (
        <>
          <Path
            d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z"
            {...stroke}
          />
          <Path d="M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" {...stroke} />
        </>
      ) : null}
      {name === "settings" ? (
        <>
          <Path
            d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
            {...stroke}
          />
          <Path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c0 .66.39 1.26 1 1.51H21a2 2 0 0 1 0 4h-.09c-.66 0-1.26.39-1.51 1z"
            {...stroke}
          />
        </>
      ) : null}
      {name === "grid" ? (
        <Path
          d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"
          {...stroke}
        />
      ) : null}
    </Svg>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: AppSpacing.s4,
    paddingTop: AppSpacing.s3,
    paddingBottom: BottomTabInset + AppSpacing.s4,
    gap: 12,
  },
  headerBlock: { gap: 2 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  subtitle: { fontSize: 13, lineHeight: 18 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 12 },
  strong: { fontWeight: "700" },
  summary: { padding: 16, gap: 14, borderRadius: 20 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  avatarRing: {
    padding: 3,
    borderRadius: 38,
    borderWidth: 2,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 21, lineHeight: 26, fontWeight: "800" },
  name: { fontSize: 20, lineHeight: 26, fontWeight: "800" },
  cityText: { fontSize: 12, lineHeight: 16, marginTop: 1 },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 2,
  },
  statDivider: { width: StyleSheet.hairlineWidth, height: 30 },
  statValue: { fontSize: 16, fontWeight: "800", fontVariant: ["tabular-nums"] },
  statLabel: { fontSize: 11, fontWeight: "600" },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.7,
    marginTop: 8,
    paddingHorizontal: 4,
  },
  list: { padding: 4, borderRadius: 18 },
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  detailLabel: { fontSize: 14, flexShrink: 0 },
  detailValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "right",
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  hint: { fontSize: 12, lineHeight: 17 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },
  typeBlock: { paddingHorizontal: 12, paddingVertical: 12, gap: 10 },
  typeCopy: { gap: 2 },
  segment: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentText: { fontSize: 13, fontWeight: "700" },
  chevron: { fontSize: 22, lineHeight: 24 },
  pressed: { opacity: 0.7 },
});
