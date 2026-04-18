import React from "react";
import { StyleSheet, Text, TouchableOpacity } from "react-native";
import { colors, radius, spacing } from "../theme";

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
  size?: "sm" | "md";
};

export default function Chip({ label, selected, onPress, testID, size = "md" }: Props) {
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.base,
        size === "sm" && { paddingVertical: 6, paddingHorizontal: 12 },
        selected ? styles.selected : styles.unselected,
      ]}
    >
      <Text
        style={[
          styles.label,
          size === "sm" && { fontSize: 12 },
          { color: selected ? colors.accent : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  unselected: {
    backgroundColor: "transparent",
    borderColor: colors.border,
  },
  selected: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    letterSpacing: 0.2,
  },
});
