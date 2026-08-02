import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from "react-native";

import colors from "../theme/colors";

type AppTextInputProps = TextInputProps & {
  icon?: string;
  label?: string;
  keyboardType?: KeyboardTypeOptions;
};

export function AppTextInput({ icon, label, multiline, onBlur, onFocus, style, ...inputProps }: AppTextInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrapper, focused && styles.inputWrapperFocused, multiline && styles.textAreaWrapper, style]}>
        {icon ? <Text style={styles.icon}>{icon}</Text> : null}
        <TextInput
          multiline={multiline}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={colors.muted}
          style={[styles.input, multiline && styles.textArea, icon && styles.inputWithIcon]}
          textAlignVertical={multiline ? "top" : "center"}
          {...inputProps}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
  icon: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700",
    minWidth: 20,
    textAlign: "center",
  },
  input: {
    color: colors.white,
    flex: 1,
    fontFamily: "Inter",
    fontSize: 15,
    minHeight: 44,
    padding: 0,
  },
  inputWithIcon: {
    minWidth: 0,
  },
  inputWrapper: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: 11,
    borderCurve: "continuous",
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inputWrapperFocused: {
    borderColor: colors.primary,
    boxShadow: "0 0 0 2px rgba(47, 129, 247, 0.12)",
  },
  label: {
    color: colors.textSecondary,
    fontFamily: "Inter",
    fontSize: 13,
    fontWeight: "600",
  },
  textArea: {
    minHeight: 84,
  },
  textAreaWrapper: {
    alignItems: "flex-start",
    minHeight: 104,
  },
});
