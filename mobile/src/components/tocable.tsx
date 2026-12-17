import { useRef } from "react";
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";

type Props = Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> };

// TARJETA TOCABLE: al presionarla se encoge un poquito y al soltarla vuelve, como un botón físico.
// Reemplaza a TouchableOpacity en las tarjetas (que solo se aclaraba). Mismas props: onPress, disabled...
export default function Tocable({ style, children, disabled, onPressIn, onPressOut, ...props }: Props) {
  const escala = useRef(new Animated.Value(1)).current;
  const animar = (a: number) =>
    Animated.spring(escala, { toValue: a, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  return (
    <Pressable
      disabled={disabled}
      accessibilityRole={disabled ? undefined : "button"}
      onPressIn={(e) => {
        if (!disabled) animar(0.97);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        animar(1);
        onPressOut?.(e);
      }}
      {...props}
    >
      <Animated.View style={[style, { transform: [{ scale: escala }] }]}>
        {children as React.ReactNode}
      </Animated.View>
    </Pressable>
  );
}
