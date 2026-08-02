import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import colors from "../theme/colors";

const brandLogo = require("../../assets/branding/next-pool-logo-dark.png");

type BrandLogoProps = {
  align?: "left" | "center";
  showSubtitle?: boolean;
  showText?: boolean;
  size?: "small" | "medium" | "large";
  style?: StyleProp<ViewStyle>;
};

export function BrandLogo({
  align = "left",
  showSubtitle = false,
  showText = true,
  size = "medium",
  style,
}: BrandLogoProps) {
  const centered = align === "center";
  const compact = size === "small";
  const large = size === "large";

  return (
    <View style={[styles.logoRow, centered && styles.logoCentered, large && styles.logoLarge, style]}>
      <View
        accessibilityLabel="Símbolo Next Pool"
        accessible
        style={[styles.symbolCrop, compact && styles.symbolCropSmall, large && styles.symbolCropLarge]}
      >
        <Image
          resizeMode="contain"
          source={brandLogo}
          style={[styles.symbolSource, compact && styles.symbolSourceSmall, large && styles.symbolSourceLarge]}
        />
      </View>
      {showText || large ? (
        <View style={[styles.logoTextBlock, centered && styles.logoTextCentered, large && styles.logoTextBlockLarge]}>
          <Text style={[styles.brandName, compact && styles.brandNameSmall, large && styles.brandNameLarge]}>
            <Text style={styles.brandNamePrimary}>Next</Text>{" "}
            <Text style={styles.brandNameAccent}>Pool</Text>
          </Text>
          {showSubtitle ? (
            <Text style={styles.brandSubtitle}>Gestão Inteligente para Piscinas</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function BrandFooter() {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>Next Pool</Text>
      <Text style={styles.footerVersion}>Versao 1.0 Beta</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brandName: {
    fontFamily: "Poppins",
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  brandNameSmall: {
    fontSize: 16,
  },
  brandNameAccent: {
    color: colors.primaryLight,
  },
  brandNameLarge: {
    fontSize: 30,
    letterSpacing: 0.5,
  },
  brandNamePrimary: {
    color: colors.white,
  },
  brandSubtitle: {
    color: colors.textSecondary,
    fontFamily: "Inter",
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 1,
  },
  footer: {
    alignItems: "center",
    gap: 3,
    paddingVertical: 4,
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  footerVersion: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  logoCentered: {
    alignItems: "center",
    flexDirection: "column",
    justifyContent: "center",
    width: "100%",
  },
  logoLarge: {
    justifyContent: "center",
    maxWidth: 260,
    width: "100%",
  },
  logoRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  logoTextBlock: {
    gap: 3,
  },
  logoTextBlockLarge: {
    gap: 8,
  },
  logoTextCentered: {
    alignItems: "center",
  },
  symbolCrop: {
    height: 56,
    overflow: "hidden",
    width: 96,
  },
  symbolCropLarge: {
    height: 82,
    width: 138,
  },
  symbolCropSmall: {
    height: 36,
    width: 62,
  },
  symbolSource: {
    height: 160,
    marginTop: -54,
    width: 160,
  },
  symbolSourceLarge: {
    height: 232,
    marginTop: -78,
    width: 232,
  },
  symbolSourceSmall: {
    height: 104,
    marginTop: -35,
    width: 104,
  },
});
