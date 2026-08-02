import React from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import colors, { radii, shadows, spacing } from "../theme/colors";

type AppCardProps = {
  accessibilityLabel?: string;
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: "default" | "success" | "warning" | "danger";
};

export function AppCard({
  accessibilityLabel,
  children,
  onPress,
  style,
  tone = "default",
}: AppCardProps) {
  const cardStyle = [styles.card, toneStyles[tone], style];

  if (onPress) {
    return (
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && styles.cardPressed]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={cardStyle}>{children}</View>;
}

const toneStyles = {
  danger: {
    backgroundColor: "rgba(239, 68, 68, 0.08)",
    borderColor: "rgba(239, 68, 68, 0.28)",
  },
  default: {},
  success: {
    backgroundColor: "rgba(34, 197, 94, 0.08)",
    borderColor: "rgba(34, 197, 94, 0.28)",
  },
  warning: {
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    borderColor: "rgba(245, 158, 11, 0.28)",
  },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.borderSubtle,
    borderRadius: radii.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    boxShadow: shadows.card,
    gap: spacing.md,
    padding: spacing.lg,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ translateY: 1 }],
  },
});
