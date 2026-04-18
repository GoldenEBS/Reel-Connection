import React, { useEffect } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/auth";
import { api, storage } from "../src/api";
import { colors } from "../src/theme";

export default function Index() {
  const router = useRouter();
  const { user, loading, refresh } = useAuth();

  // Handle OAuth callback for web (session_id in URL fragment)
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (hash && hash.includes("session_id=")) {
      const sessionId = hash.split("session_id=")[1].split("&")[0];
      if (sessionId) {
        (async () => {
          try {
            const { data } = await api.post("/auth/google/session", { session_id: sessionId });
            await storage.setToken(data.session_token);
            // Clear the fragment
            if (window.history.replaceState) {
              window.history.replaceState(null, "", window.location.pathname);
            }
            await refresh();
          } catch (e) {
            console.error("OAuth exchange failed", e);
            router.replace("/welcome");
          }
        })();
      }
    }
  }, [refresh, router]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/welcome");
    } else if (!user.onboarding_complete) {
      router.replace("/onboarding");
    } else {
      router.replace("/discover");
    }
  }, [loading, user, router]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
