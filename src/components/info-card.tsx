import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ColorValue,
  type GestureResponderEvent,
} from "react-native";

import colors from "../theme/colors";

type InfoCardProps = {
  label: string;
  value: string;
  helper?: string;
  tone?: ColorValue;
  onPress?: (event: GestureResponderEvent) => void;
};

export function InfoCard({
  label,
  value,
  helper,
  tone = colors.primary,
  onPress,
}: InfoCardProps) {
  const content = (
    <>
      <View style={[styles.marker, { backgroundColor: tone }]} />
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.value}>
        {value}
      </Text>
      {helper ? (
        <Text selectable style={styles.helper}>
          {helper}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderColor: colors.borderSubtle,
    borderRadius: 14,
    borderCurve: "continuous",
    borderWidth: 1,
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.18)",
    flex: 1,
    flexBasis: 220,
    gap: 8,
    minWidth: 220,
    padding: 16,
  },
  cardPressed: {
    opacity: 0.84,
  },
  helper: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  marker: {
    borderRadius: 999,
    height: 4,
    width: 32,
  },
  value: {
    color: colors.white,
    fontSize: 26,
    fontVariant: ["tabular-nums"],
    fontWeight: "700",
  },
});
