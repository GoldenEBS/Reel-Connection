import React from "react";
import { Image, Platform, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Button from "../src/components/Button";
import { colors, spacing, typography } from "../src/theme";

export default function Welcome() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Image
        source={{
          uri: "https://images.unsplash.com/photo-1766153550988-121007d31002?crop=entropy&cs=srgb&fm=jpg&w=1600&q=85",
        }}
        style={styles.bg}
      />
      <LinearGradient
        colors={["rgba(10,10,11,0.4)", "rgba(10,10,11,0.85)", "rgba(10,10,11,1)"]}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.content} edges={["top", "bottom"]}>
        <View style={styles.top}>
          <Text style={styles.label}>REEL · CONNECTION</Text>
        </View>

        <View style={styles.middle}>
          <Text style={styles.title}>Where creatives find{"\n"}their people.</Text>
          <Text style={styles.subtitle}>
            A dating space designed for filmmakers, editors, photographers, and the crews behind the lens.
            {"\n\n"}Live in PA, TX, GA, CA, NY, and IL. More cities coming soon.
          </Text>
        </View>

        <View style={styles.bottom}>
          <Button
            testID="welcome-get-started-btn"
            label="Create an account"
            onPress={() => router.push("/register")}
            fullWidth
          />
          <View style={{ height: 12 }} />
          <Button
            testID="welcome-signin-btn"
            label="I already have an account"
            variant="secondary"
            onPress={() => router.push("/login")}
            fullWidth
          />
          <Text style={styles.footer}>By continuing you agree to our Terms & Privacy.</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  bg: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.75,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    justifyContent: "space-between",
  },
  top: { paddingTop: Platform.OS === "web" ? spacing.lg : 0 },
  label: {
    ...typography.label,
    color: colors.accent,
  },
  middle: { gap: spacing.md, maxWidth: 560 },
  title: {
    ...typography.display,
    fontSize: 44,
    lineHeight: 50,
  },
  subtitle: {
    ...typography.body,
    fontSize: 17,
    lineHeight: 26,
    color: colors.textSecondary,
    maxWidth: 480,
  },
  bottom: { gap: spacing.sm, maxWidth: 520, width: "100%", alignSelf: "center" },
  footer: {
    ...typography.caption,
    textAlign: "center",
    marginTop: spacing.md,
    color: colors.textDim,
  },
});
