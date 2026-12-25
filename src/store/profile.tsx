import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
                                    type ReactNode,
} from "react";

import { STORAGE_KEYS } from "@/constants/storage";
import {
  isLegacyProfileIdentity,
  isPreviewProfileIdentity,
} from "@/services/storage/legacy-sample";
import { loadJson, saveJson } from "@/services/storage/persist";
import type { TransactionType } from "@/types/transaction";

export type Profile = {
  name: string;
  displayName: string;
  email: string;
  phone: string;
  city: string;
  hideBalances: boolean;
  defaultTransactionType: TransactionType;
};

type ProfileValue = Profile & {
  ready: boolean;
  initials: string;
  updateProfile: (patch: Partial<Profile>) => void;
};

const STORAGE_KEY = STORAGE_KEYS.profile;

const EMPTY_PROFILE: Profile = {
  name: "",
  displayName: "",
  email: "",
  phone: "",
  city: "",
  hideBalances: false,
  defaultTransactionType: "expense",
};

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const ProfileContext = createContext<ProfileValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<Profile>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      const merged = { ...EMPTY_PROFILE, ...stored };
      const legacy = isLegacyProfileIdentity(merged);
      const sample = merged.name === "Sample User" && merged.email === "sample@example.com";
      const preview = isPreviewProfileIdentity(merged);
      setProfile(
        legacy || sample || preview
          ? {
              ...merged,
              name: "",
              displayName: "",
              email: "",
              phone: sample || preview ? "" : merged.phone,
              city:
                (legacy && merged.city === "Melbourne") ||
                (sample && merged.city === "Sample City") ||
                (preview && merged.city === "Melbourne")
                  ? ""
                  : merged.city,
            }
          : merged,
      );
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, profile);
  }, [profile, ready]);

  const value = useMemo<ProfileValue>(
    () => ({
      ...profile,
      ready,
      initials: initialsFromName(profile.displayName || profile.name),
      updateProfile: (patch) =>
        setProfile((current) => ({ ...current, ...patch })),
    }),
    [profile, ready],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) {
    throw new Error("useProfile must be used within ProfileProvider");
  }
  return value;
}

export function useDisplayAmount() {
  const { hideBalances } = useProfile();
  return (amount: number, format: (value: number) => string) =>
    hideBalances ? "••••••" : format(amount);
}
