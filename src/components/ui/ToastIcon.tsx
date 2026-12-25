import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import type { ToastKind } from "@/utils/toast";

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function ToastIcon({
  kind,
  color,
}: {
  kind: ToastKind;
  color: string;
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.4);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const draw = useSharedValue(reduceMotion ? 0 : 24);
  const spin = useSharedValue(0);
  const shake = useSharedValue(0);
  const arrow = useSharedValue(reduceMotion ? 0 : 6);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = 1;
      opacity.value = 1;
      draw.value = 0;
      arrow.value = 0;
      pulse.value = 1;
      return;
    }

    scale.value = 0.4;
    opacity.value = 0;
    draw.value = 24;
    shake.value = 0;
    arrow.value = 6;
    pulse.value = 1;

    opacity.value = withTiming(1, { duration: 180 });
    scale.value = withSequence(
      withTiming(1.12, { duration: 220, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 160 }),
    );

    if (kind === "success") {
      draw.value = withDelay(120, withTiming(0, { duration: 320 }));
    } else if (kind === "error") {
      draw.value = withDelay(100, withTiming(0, { duration: 280 }));
      shake.value = withDelay(
        380,
        withSequence(
          withTiming(-3, { duration: 50 }),
          withTiming(3, { duration: 50 }),
          withTiming(-2, { duration: 50 }),
          withTiming(0, { duration: 50 }),
        ),
      );
    } else if (kind === "warning") {
      pulse.value = withDelay(
        280,
        withSequence(withTiming(1.08, { duration: 180 }), withTiming(1, { duration: 180 })),
      );
    } else if (kind === "pending" || kind === "loading") {
      spin.value = withRepeat(withTiming(360, { duration: 1100, easing: Easing.linear }), -1, false);
      pulse.value = withRepeat(
        withSequence(withTiming(1.08, { duration: 500 }), withTiming(1, { duration: 500 })),
        -1,
        false,
      );
    } else if (kind === "backup" || kind === "restore") {
      const travel = kind === "restore" ? 5 : -5;
      const rest = kind === "restore" ? -6 : 6;
      arrow.value = withRepeat(
        withSequence(withTiming(travel, { duration: 420 }), withTiming(rest, { duration: 0 })),
        -1,
        false,
      );
    }

    return () => {
      spin.value = 0;
      pulse.value = 1;
      arrow.value = 0;
    };
  }, [arrow, draw, kind, opacity, pulse, reduceMotion, scale, shake, spin]);

  const wrapStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: scale.value * pulse.value },
      { rotate: `${kind === "pending" || kind === "loading" ? spin.value : 0}deg` },
      { translateX: shake.value },
    ],
  }));

  const drawProps = useAnimatedProps(() => ({
    strokeDashoffset: draw.value,
  }));

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: arrow.value }],
  }));

  return (
    <View style={styles.slot}>
      <Animated.View style={[styles.icon, wrapStyle]}>
        {kind === "success" ? (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
            <AnimatedPath
              animatedProps={drawProps}
              d="M7 12.5 10.5 16 17 8.5"
              stroke={color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="24"
            />
          </Svg>
        ) : null}
        {kind === "error" ? (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
            <AnimatedPath
              animatedProps={drawProps}
              d="M8.5 8.5 15.5 15.5"
              stroke={color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeDasharray="24"
            />
            <AnimatedPath
              animatedProps={drawProps}
              d="M15.5 8.5 8.5 15.5"
              stroke={color}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeDasharray="24"
            />
          </Svg>
        ) : null}
        {kind === "warning" ? (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 4 21 19H3L12 4Z"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <Path d="M12 10v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={12} cy={16.5} r={0.8} fill={color} />
          </Svg>
        ) : null}
        {kind === "info" ? (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
            <Path d="M12 11v5" stroke={color} strokeWidth={2} strokeLinecap="round" />
            <Circle cx={12} cy={8} r={0.9} fill={color} />
          </Svg>
        ) : null}
        {kind === "pending" || kind === "loading" ? (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} opacity={0.28} />
            <AnimatedCircle
              cx={12}
              cy={12}
              r={10}
              stroke={color}
              strokeWidth={2}
              strokeDasharray="18 46"
              strokeLinecap="round"
            />
          </Svg>
        ) : null}
        {kind === "backup" || kind === "restore" ? (
          <View>
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path
                d="M7 18h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6-1.4A3.8 3.8 0 0 0 7 18Z"
                stroke={color}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            </Svg>
            <Animated.View style={[styles.arrow, arrowStyle]}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Path
                  d={
                    kind === "restore"
                      ? "M12 8v7M12 15l-2.4-2.4M12 15l2.4-2.4"
                      : "M12 16V9M12 9l-2.4 2.4M12 9l2.4 2.4"
                  }
                  stroke={color}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </Animated.View>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  icon: { width: 22, height: 22, alignItems: "center", justifyContent: "center" },
  arrow: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});
