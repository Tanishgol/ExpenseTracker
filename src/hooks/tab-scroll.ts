import { useEffect, useRef } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

export const TAB_DOUBLE_TAP_MS = 350;

type TabScroll = {
  offset: number;
  scrollToTop: () => void;
};

const tabs = new Map<string, TabScroll>();

export function isTabDoubleTap(
  last: { name: string; at: number },
  name: string,
  now: number,
) {
  return last.name === name && last.at > 0 && now - last.at <= TAB_DOUBLE_TAP_MS;
}

export function scrollTabToTop(name: string) {
  const tab = tabs.get(name);
  if (!tab || tab.offset <= 1) return;
  tab.scrollToTop();
}

export function useTabScroll(name: string, scrollToTop: () => void) {
  const scrollToTopRef = useRef(scrollToTop);

  useEffect(() => {
    scrollToTopRef.current = scrollToTop;
  }, [scrollToTop]);

  useEffect(() => {
    const entry: TabScroll = {
      offset: 0,
      scrollToTop: () => scrollToTopRef.current(),
    };
    tabs.set(name, entry);
    return () => {
      if (tabs.get(name) === entry) tabs.delete(name);
    };
  }, [name]);

  return {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const entry = tabs.get(name);
      if (entry) entry.offset = event.nativeEvent.contentOffset.y;
    },
    scrollEventThrottle: 16,
  };
}
