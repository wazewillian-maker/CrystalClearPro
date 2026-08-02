import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import colors, { radii } from "../theme/colors";

type PrimaryButtonProps = {
  title: string;
  onPress: (event: GestureResponderEvent) => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "success" | "danger" | "secondary" | "warning";
  icon?: string;
  style?: StyleProp<ViewStyle>;
};

const variantColors = {
  danger: "#1A1118",
  primary: colors.card,
  secondary: "transparent",
  success: "#101B19",
  warning: "#1B1810",
};

const variantBorders = {
  danger: "#7F1D1D",
  primary: colors.primary,
  secondary: colors.border,
  success: "rgba(34, 197, 94, 0.58)",
  warning: "rgba(245, 158, 11, 0.58)",
};

const variantPressedColors = {
  danger: "#25151D",
  primary: colors.cardElevated,
  secondary: colors.backgroundSecondary,
  success: "#14251F",
  warning: "#262014",
};

const variantTextColors = {
  danger: "#FCA5A5",
  primary: colors.white,
  secondary: "#CBD5E1",
  success: "#BBF7D0",
  warning: "#FDE68A",
};

const variantShadows = {
  danger: "0 0 0 1px rgba(127, 29, 29, 0.28), 0 8px 22px rgba(127, 29, 29, 0.12)",
  primary: "0 0 0 1px rgba(47, 129, 247, 0.3), 0 8px 24px rgba(47, 129, 247, 0.16)",
  secondary: "0 6px 16px rgba(0, 0, 0, 0.18)",
  success: "0 0 0 1px rgba(34, 197, 94, 0.18), 0 8px 22px rgba(34, 197, 94, 0.1)",
  warning: "0 0 0 1px rgba(245, 158, 11, 0.18), 0 8px 22px rgba(245, 158, 11, 0.1)",
};

const variantHoveredShadows = {
  ...variantShadows,
  primary: "0 0 0 1px rgba(47, 129, 247, 0.38), 0 10px 26px rgba(47, 129, 247, 0.2)",
  secondary: "0 0 0 1px rgba(47, 129, 247, 0.18), 0 8px 20px rgba(0, 0, 0, 0.2)",
};

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary",
  style,
}: PrimaryButtonProps) {
  const foregroundColor = variantTextColors[variant];

  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={(state) => {
        const hovered = "hovered" in state && Boolean(state.hovered);

        return [
          styles.button,
          {
            backgroundColor: variantColors[variant],
            borderColor: variantBorders[variant],
            boxShadow: variantShadows[variant],
          },
          variant === "secondary" && styles.secondaryButton,
          hovered && [
            styles.hovered,
            { boxShadow: variantHoveredShadows[variant] },
            variant === "secondary" && styles.secondaryHovered,
          ],
          state.pressed && [styles.pressed, { backgroundColor: variantPressedColors[variant] }],
          (loading || disabled) && styles.disabled,
          style,
        ];
      }}
    >
      {loading ? (
        <ActivityIndicator color={foregroundColor} />
      ) : (
        <View style={styles.content}>
          <Text style={[styles.text, { color: foregroundColor }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    borderCurve: "continuous",
    borderWidth: 1,
    elevation: 4,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 20,
    width: "100%",
  },
  content: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.72,
  },
  hovered: {
    transform: [{ translateY: -1 }],
  },
  pressed: {
    boxShadow: "0 10px 22px rgba(0, 0, 0, 0.28)",
    opacity: 0.9,
    transform: [{ translateY: 1 }],
  },
  secondaryButton: {
    boxShadow: "0 6px 16px rgba(0, 0, 0, 0.18)",
    elevation: 2,
  },
  secondaryHovered: {
    borderColor: colors.primary,
  },
  text: {
    color: colors.white,
    fontFamily: "Inter",
    fontSize: 14,
    fontWeight: "600",
  },
});
