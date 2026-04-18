import React from "react";
import { StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme";

type Props = TextInputProps & {
  label?: string;
  error?: string;
  testID?: string;
};

export default function Input({ label, error, style, testID, ...rest }: Props) {
  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={typography.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        placeholderTextColor={colors.textDim}
        style={[styles.input, style]}
        {...rest}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.textPrimary,
  },
  error: {
    color: colors.danger,
    fontSize: 13,
  },
});
