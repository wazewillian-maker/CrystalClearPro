import { StyleSheet, Text, View } from "react-native";

import colors from "../theme/colors";

export type StatusTone =
  | "pending"
  | "paid"
  | "approved"
  | "rejected"
  | "delivered"
  | "completed"
  | "info";

type StatusBadgeProps = {
  label: string;
  tone?: StatusTone;
};

export function StatusBadge({ label, tone = "info" }: StatusBadgeProps) {
  const safeLabel = typeof label === "string" ? label : String(label ?? "");
  const safeTone = toneStyles[tone] ? tone : "info";

  return (
    <View style={[styles.badge, toneStyles[safeTone]]}>
      <Text style={styles.text}>{safeLabel}</Text>
    </View>
  );
}

const toneStyles = {
  approved: {
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.3)",
  },
  completed: {
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.3)",
  },
  delivered: {
    backgroundColor: "rgba(47, 129, 247, 0.1)",
    borderColor: "rgba(47, 129, 247, 0.3)",
  },
  info: {
    backgroundColor: "rgba(47, 129, 247, 0.1)",
    borderColor: "rgba(47, 129, 247, 0.3)",
  },
  paid: {
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.3)",
  },
  pending: {
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.3)",
  },
  rejected: {
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.3)",
  },
};

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  text: {
    color: colors.white,
    fontSize: 11,
    fontWeight: "600",
  },
});
