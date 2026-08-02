import React from "react";
import {
  KeyboardAvoidingView,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { AppCard } from "../components/app-card";
import { AppTextInput } from "../components/app-text-input";
import { BrandFooter } from "../components/brand";
import { PrimaryButton } from "../components/primary-button";
import colors from "../theme/colors";

const loginBrandSymbol = require("../../assets/branding/next-pool-symbol-transparent.png");

export type TestUserRole = "owner" | "staff" | "client";

type LoginScreenProps = {
  authErrorMessage?: string | null;
  firstAccessMessage?: string;
  onFirebaseLogin: (email: string, senha: string) => Promise<void>;
  onOpenFirstAccess: () => void;
  onPasswordReset: (email: string) => Promise<void>;
  showFirstAccessButton: boolean;
};

export function LoginScreen({
  authErrorMessage,
  firstAccessMessage,
  onFirebaseLogin,
  onOpenFirstAccess,
  onPasswordReset,
  showFirstAccessButton,
}: LoginScreenProps) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [feedbackMessage, setFeedbackMessage] = React.useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = React.useState<"error" | "success">("error");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isResettingPassword, setIsResettingPassword] = React.useState(false);

  React.useEffect(() => {
    if (!authErrorMessage) {
      return;
    }

    setFeedbackTone("error");
    setFeedbackMessage(authErrorMessage);
  }, [authErrorMessage]);

  React.useEffect(() => {
    if (!firstAccessMessage) {
      return;
    }

    setFeedbackTone("success");
    setFeedbackMessage(firstAccessMessage);
  }, [firstAccessMessage]);

  async function handleFirebaseLogin() {
    setFeedbackMessage(null);
    setIsSubmitting(true);

    try {
      await onFirebaseLogin(email.trim(), password);
    } catch (error) {
      setFeedbackTone("error");
      setFeedbackMessage(error instanceof Error ? error.message : "Nao foi possivel entrar.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handlePasswordReset() {
    setFeedbackMessage(null);

    if (!email.trim()) {
      setFeedbackTone("error");
      setFeedbackMessage("Informe o e-mail para receber o link de redefinicao de senha.");
      return;
    }

    setIsResettingPassword(true);

    try {
      await onPasswordReset(email.trim());
      setFeedbackTone("success");
      setFeedbackMessage("Enviamos um e-mail para redefinir sua senha.");
    } catch (error) {
      setFeedbackTone("error");
      setFeedbackMessage(error instanceof Error ? error.message : "Nao foi possivel enviar o reset de senha.");
    } finally {
      setIsResettingPassword(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <LoginBrand />

        <AppCard style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Entrar</Text>
            <Text style={styles.cardSubtitle}>Acesse o painel operacional com seu login cadastrado.</Text>
          </View>

          <View style={styles.form}>
            <AppTextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              label="E-mail"
              onChangeText={setEmail}
              placeholder="tecnico@nextpool.com"
              value={email}
            />

            <AppTextInput
              autoComplete="password"
              label="Senha"
              onChangeText={setPassword}
              placeholder="********"
              secureTextEntry
              value={password}
            />
          </View>

          {feedbackMessage ? (
            <Text
              selectable
              style={[styles.feedback, feedbackTone === "success" ? styles.feedbackSuccess : styles.feedbackError]}
            >
              {feedbackMessage}
            </Text>
          ) : null}

          <PrimaryButton loading={isSubmitting} title="Entrar" onPress={handleFirebaseLogin} />

          <PrimaryButton
            loading={isResettingPassword}
            onPress={handlePasswordReset}
            title="Esqueci minha senha"
            variant="secondary"
          />

          {showFirstAccessButton ? (
            <PrimaryButton
              onPress={onOpenFirstAccess}
              title="Configurar primeiro acesso"
              variant="success"
            />
          ) : null}

        </AppCard>

        <BrandFooter />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function LoginBrand() {
  return (
    <View style={styles.brandContainer}>
      <View style={styles.brandSymbolFrame}>
        <View style={styles.brandSymbolCrop}>
          <Image
            accessibilityLabel="Símbolo Next Pool"
            resizeMode="contain"
            source={loginBrandSymbol}
            style={styles.brandSymbol}
          />
        </View>
      </View>

      <View style={styles.brandNameContainer}>
        <Text style={[styles.brandName, styles.brandNamePrimary]}>PRÓXIMO</Text>
        <Text style={[styles.brandName, styles.brandNameAccent]}>PISCINA</Text>
      </View>

      <Text style={styles.brandSubtitle}>Gestão Inteligente para Piscinas</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandContainer: {
    alignSelf: "center",
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 0,
    elevation: 0,
    gap: 0,
    justifyContent: "center",
    overflow: "visible",
    shadowOpacity: 0,
    width: "100%",
  },
  brandName: {
    alignSelf: "center",
    fontFamily: "Poppins",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 0.5,
    lineHeight: 32,
    textAlign: "center",
  },
  brandNameAccent: {
    color: colors.primaryLight,
  },
  brandNameContainer: {
    alignItems: "center",
    gap: 2,
    justifyContent: "center",
    marginBottom: 10,
    width: "100%",
  },
  brandNamePrimary: {
    color: colors.white,
  },
  brandSubtitle: {
    alignSelf: "center",
    color: colors.textSecondary,
    fontFamily: "Inter",
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 1,
    textAlign: "center",
  },
  brandSymbol: {
    backgroundColor: "transparent",
    height: 430,
    marginTop: -144,
    width: 430,
  },
  brandSymbolCrop: {
    height: 144,
    overflow: "hidden",
    width: 215,
  },
  brandSymbolFrame: {
    alignSelf: "center",
    backgroundColor: "transparent",
    height: 144,
    marginBottom: 10,
    width: 253,
  },
  card: {
    alignSelf: "center",
    backgroundColor: colors.card,
    borderColor: colors.borderSubtle,
    gap: 16,
    maxWidth: 440,
    width: "100%",
  },
  cardHeader: {
    gap: 6,
  },
  cardSubtitle: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  cardTitle: {
    color: colors.white,
    fontFamily: "Poppins",
    fontSize: 22,
    fontWeight: "700",
  },
  content: {
    flexGrow: 1,
    gap: 22,
    justifyContent: "center",
    padding: 20,
  },
  form: {
    gap: 14,
  },
  feedback: {
    borderCurve: "continuous",
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
    padding: 12,
  },
  feedbackError: {
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderColor: "rgba(239, 68, 68, 0.36)",
    color: colors.textSecondary,
  },
  feedbackSuccess: {
    backgroundColor: "rgba(34, 197, 94, 0.12)",
    borderColor: "rgba(34, 197, 94, 0.38)",
    color: colors.textSecondary,
  },
  root: {
    backgroundColor: colors.background,
    flex: 1,
  },
  title: {
    color: colors.white,
    fontFamily: "Poppins",
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 3,
    textAlign: "center",
    textTransform: "uppercase",
  },
});
