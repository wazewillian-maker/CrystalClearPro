import { Component, type ErrorInfo, type PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import colors from "../theme/colors";

type State = {
  error: Error | null;
};

export class AppErrorBoundary extends Component<PropsWithChildren, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Erro inesperado ao renderizar o aplicativo.", error, info);
  }

  private retry = () => {
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <View style={styles.screen}>
        <Text style={styles.title}>Não foi possível carregar o aplicativo</Text>
        <Text style={styles.message}>
          Tente novamente. Seus clientes, piscinas e fotos não serão apagados.
        </Text>
        {__DEV__ ? <Text style={styles.details}>{this.state.error.message}</Text> : null}
        <Pressable accessibilityRole="button" onPress={this.retry} style={styles.primaryButton}>
          <Text style={styles.primaryLabel}>Tentar novamente</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={this.retry} style={styles.secondaryButton}>
          <Text style={styles.secondaryLabel}>Voltar à tela inicial</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  details: {
    color: colors.danger,
    fontSize: 13,
    marginBottom: 20,
    maxWidth: 560,
  },
  message: {
    color: colors.textSecondary,
    fontSize: 16,
    marginBottom: 16,
    maxWidth: 560,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    marginBottom: 10,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  primaryLabel: {
    color: "#ffffff",
    fontWeight: "700",
  },
  screen: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  secondaryButton: {
    borderColor: colors.primary,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  secondaryLabel: {
    color: colors.primary,
    fontWeight: "700",
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 12,
    textAlign: "center",
  },
});
