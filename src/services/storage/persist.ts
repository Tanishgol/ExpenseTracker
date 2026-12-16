import AsyncStorage from "@react-native-async-storage/async-storage";

export async function loadJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const writes = new Map<string, Promise<void>>();

export async function saveJson(key: string, value: unknown): Promise<void> {
  const write = async () => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can fail when the disk is full; keep the in-memory copy.
    }
  };
  // A slower save of an older list must not finish after a newer one.
  const previous = writes.get(key) ?? Promise.resolve();
  const next = previous.then(write, write);
  writes.set(key, next);
  await next;
}
