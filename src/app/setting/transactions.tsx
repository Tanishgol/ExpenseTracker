import { ThemedText } from "@/components/common/themed-text";
import {
  Choice,
  SettingsScreen,
  settingsStyles as styles,
} from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors } from "@/hooks/theme-preference";
import { useProfile } from "@/store/profile";
import { View } from "react-native";

export default function TransactionSettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
  const profile = useProfile();

  return (
    <SettingsScreen
      back
      title="Transaction preferences"
      subtitle="Default income or expense type"
    >
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        This type is preselected when you add a transaction.
      </ThemedText>
      <View style={styles.choiceWrap}>
        <Choice
          label="Expense"
          selected={profile.defaultTransactionType === "expense"}
          onPress={() => {
            if (profile.defaultTransactionType === "expense") {
              toast.info("No changes detected.");
              return;
            }
            profile.updateProfile({ defaultTransactionType: "expense" });
            toast.success("Transaction preferences saved.");
          }}
        />
        <Choice
          label="Income"
          selected={profile.defaultTransactionType === "income"}
          onPress={() => {
            if (profile.defaultTransactionType === "income") {
              toast.info("No changes detected.");
              return;
            }
            profile.updateProfile({ defaultTransactionType: "income" });
            toast.success("Transaction preferences saved.");
          }}
        />
      </View>
    </SettingsScreen>
  );
}
