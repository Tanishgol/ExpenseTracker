import { useEffect, useRef } from "react";

import { buildPreviewData } from "@/services/storage/preview-data";
import { useBudget } from "@/store/budget";
import { useProfile } from "@/store/profile";
import { useTransactions } from "@/store/transactions";
import { useWallets } from "@/store/wallets";

export function PreviewData() {
  const seeded = useRef(false);
  const transactions = useTransactions();
  const wallets = useWallets();
  const budget = useBudget();
  const profile = useProfile();

  useEffect(() => {
    if (seeded.current) return;
    if (!transactions.ready || !wallets.ready || !budget.ready || !profile.ready) return;
    seeded.current = true;
    const empty =
      transactions.transactions.length === 0 &&
      wallets.wallets.length === 0 &&
      budget.monthlyBudget === 0 &&
      budget.goals.length === 0 &&
      budget.autocuts.length === 0;
    if (!empty) return;
    const data = buildPreviewData();
    transactions.replaceTransactions(data.transactions);
    wallets.replaceWallets(data.wallets, data.transfers);
    budget.replaceBudget(data.budget);
    if (!profile.name.trim()) profile.updateProfile(data.profile);
  }, [budget, profile, transactions, wallets]);

  return null;
}
