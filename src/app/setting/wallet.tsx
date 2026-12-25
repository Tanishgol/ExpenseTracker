import { ThemedText } from "@/components/common/themed-text";
import {
  Choice,
  SettingsScreen,
  settingsStyles as styles,
} from "@/components/settings/ui";
import { useToast } from "@/components/ui/Toast";
import { useAppColors } from "@/hooks/theme-preference";
import { useWallets } from "@/store/wallets";
import { useMemo } from "react";
import { View } from "react-native";

export default function WalletSettingsScreen() {
  const colors = useAppColors();
  const toast = useToast();
  const { wallets, setDefaultWallet } = useWallets();
  const activeWallets = useMemo(
    () => wallets.filter((wallet) => !wallet.archived),
    [wallets],
  );

  return (
    <SettingsScreen
      back
      title="Wallet preferences"
      subtitle="Default wallet for new transactions"
    >
      <ThemedText style={[styles.helper, { color: colors.muted }]}>
        The default wallet is used for a new transaction. Older transactions keep
        their wallet.
      </ThemedText>
      {activeWallets.length === 0 ? (
        <ThemedText style={{ color: colors.muted }}>
          Add a wallet before choosing a default.
        </ThemedText>
      ) : (
        <View style={styles.choiceWrap}>
          {activeWallets.map((wallet) => (
            <Choice
              key={wallet.id}
              label={wallet.name}
              selected={wallet.isDefault}
              onPress={() => {
                if (wallet.isDefault) {
                  toast.info("No changes detected.");
                  return;
                }
                setDefaultWallet(wallet.id);
                toast.success("Default wallet updated.");
              }}
            />
          ))}
        </View>
      )}
    </SettingsScreen>
  );
}
