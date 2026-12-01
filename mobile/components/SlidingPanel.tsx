import { useEffect, useRef, type ReactNode } from "react"; // ✅ 수정
import { Animated, Easing, useWindowDimensions, type StyleProp, type ViewStyle } from "react-native"; // ✅ 수정

// 배경과 분리된 패널에만 이동 애니메이션을 적용합니다. // ✅ 수정
export function SlidingPanel({ visible, direction = "bottom", style, children }: { visible: boolean; direction?: "bottom" | "left"; style?: StyleProp<ViewStyle>; children: ReactNode }) { // ✅ 수정
  const { height, width } = useWindowDimensions(); // ✅ 수정
  const progress = useRef(new Animated.Value(0)).current; // ✅ 수정
  useEffect(() => { // ✅ 수정
    progress.setValue(0); // ✅ 수정
    if (!visible) return; // ✅ 수정
    const animation = Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }); // ✅ 수정
    animation.start(); // ✅ 수정
    return () => animation.stop(); // ✅ 수정
  }, [visible, progress]); // ✅ 수정
  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [direction === "left" ? -width : height, 0] }); // ✅ 수정
  return <Animated.View style={[style, { transform: direction === "left" ? [{ translateX: offset }] : [{ translateY: offset }] }]}>{children}</Animated.View>;
} // ✅ 수정
