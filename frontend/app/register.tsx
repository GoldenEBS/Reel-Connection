import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Button from "../src/components/Button";
import Input from "../src/components/Input";
import Chip from "../src/components/Chip";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { colors, spacing, typography } from "../src/theme";

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [genre, setGenre] = useState("");
  const [genres, setGenres] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/genres");
        setGenres(data);
      } catch {}
    })();
  }, []);

  const handleRegister = async () => {
    setError("");
    if (!name || !email || !password || !genre) {
      setError("Please fill in all fields and pick a favorite genre");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await register(email.trim().toLowerCase(), password, name.trim(), genre);
      router.replace("/onboarding");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
      const redirectUrl = window.location.origin + "/";
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    } else {
      setError("Google sign-in is available on web preview.");
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity testID="register-back-btn" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={styles.label}>GET STARTED</Text>
          <Text style={styles.title}>Join the{"\n"}creative cast.</Text>

          <View style={{ height: spacing.xl }} />

          <View style={{ gap: spacing.md }}>
            <Input testID="register-name-input" label="First name" placeholder="Your name" value={name} onChangeText={setName} autoCapitalize="words" />
            <Input testID="register-email-input" label="Email" placeholder="you@studio.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <Input testID="register-password-input" label="Password" placeholder="Minimum 6 characters" secureTextEntry value={password} onChangeText={setPassword} />
            <View style={{ gap: 8, marginTop: spacing.sm }}>
              <Text style={typography.label}>Favorite genre</Text>
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>Shown next to your name on your profile.</Text>
              <View style={styles.chipWrap}>
                {genres.map((g) => (
                  <Chip
                    key={g.id}
                    testID={`register-genre-${g.id}`}
                    label={g.name}
                    selected={genre === g.name}
                    onPress={() => setGenre(g.name)}
                  />
                ))}
              </View>
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <View style={{ height: spacing.xl }} />

          <Button testID="register-submit-btn" label="Create account" onPress={handleRegister} loading={loading} fullWidth />

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.line} />
          </View>

          <Button
            testID="register-google-btn"
            label="Continue with Google"
            variant="secondary"
            onPress={handleGoogle}
            fullWidth
            icon={<Ionicons name="logo-google" size={18} color={colors.textPrimary} />}
          />

          <TouchableOpacity testID="register-to-login-btn" onPress={() => router.push("/login")} style={styles.swapLink}>
            <Text style={styles.swapText}>
              Already have an account? <Text style={{ color: colors.accent }}>Sign in</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingTop: spacing.md, maxWidth: 520, width: "100%", alignSelf: "center" },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.border, marginBottom: spacing.lg,
  },
  label: { ...typography.label, color: colors.accent },
  title: { ...typography.h1, marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: 14 },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginVertical: spacing.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: 12, letterSpacing: 1 },
  swapLink: { marginTop: spacing.xl, alignItems: "center" },
  swapText: { color: colors.textMuted, fontSize: 14 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
