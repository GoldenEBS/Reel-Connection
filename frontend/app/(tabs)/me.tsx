import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, Profile } from "../../src/api";
import Button from "../../src/components/Button";
import { useAuth } from "../../src/auth";
import { colors, radius, spacing, typography } from "../../src/theme";

export default function Me() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        setLoading(true);
        try {
          const { data } = await api.get("/profile/me");
          setProfile(data);
        } catch (e) {
          console.error("Profile load failed", e);
        } finally {
          setLoading(false);
        }
      })();
    }, [])
  );

  const photo = profile?.photos?.[0]?.data || profile?.photos?.[0]?.url;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[typography.label, { color: colors.accent }]}>YOU</Text>
          <Text style={typography.h2}>Profile</Text>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 60 }} />
        ) : profile ? (
          <>
            <View style={styles.heroCard}>
              {photo ? (
                <Image source={{ uri: photo }} style={styles.heroImg} />
              ) : (
                <View style={[styles.heroImg, { backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="person" size={60} color={colors.textDim} />
                </View>
              )}
              <View style={styles.heroOverlay}>
          <Text style={styles.heroName}>
            {profile.name}
            {profile.age ? <Text style={{ fontWeight: "400" }}>, {profile.age}</Text> : null}
          </Text>
          {profile.genre ? (
            <Text style={{ fontFamily: "Georgia", fontStyle: "italic", color: colors.textSecondary, fontSize: 15, marginTop: 2 }}>
              ({profile.genre})
            </Text>
          ) : null}
                {profile.location ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                    <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{profile.location}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={typography.label}>Email</Text>
              <Text style={[typography.body, { color: colors.textPrimary, marginTop: 4 }]}>{user?.email}</Text>
            </View>

            {profile.roles?.length ? (
              <View style={styles.section}>
                <Text style={typography.label}>Creative roles</Text>
                <View style={styles.chipRow}>
                  {profile.roles.map((r) => (
                    <View key={r} style={styles.rolePill}>
                      <Text style={styles.rolePillText}>{r}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {profile.industries?.length ? (
              <View style={styles.section}>
                <Text style={typography.label}>Industries</Text>
                <View style={styles.chipRow}>
                  {profile.industries.map((r) => (
                    <View key={r} style={styles.rolePill}>
                      <Text style={styles.rolePillText}>{r}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {profile.bio ? (
              <View style={styles.section}>
                <Text style={typography.label}>Bio</Text>
                <Text style={[typography.body, { color: colors.textPrimary, marginTop: 6 }]}>{profile.bio}</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <Button
                testID="me-edit-btn"
                label="Edit profile"
                onPress={() => router.push("/onboarding")}
                fullWidth
              />
              <View style={{ height: spacing.sm }} />
              <Button
                testID="me-logout-btn"
                label="Sign out"
                variant="secondary"
                onPress={async () => {
                  await logout();
                  router.replace("/welcome");
                }}
                fullWidth
              />
            </View>
          </>
        ) : (
          <Text style={{ color: colors.textMuted, padding: spacing.lg }}>Unable to load profile.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  heroCard: {
    marginHorizontal: spacing.lg,
    borderRadius: radius.xl,
    overflow: "hidden",
    height: 360,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroImg: { width: "100%", height: "100%" },
  heroOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.lg,
    backgroundColor: "rgba(10,10,11,0.75)",
  },
  heroName: { ...typography.h1, fontSize: 30 },
  section: {
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: spacing.sm },
  rolePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  rolePillText: { color: colors.accent, fontSize: 13, fontWeight: "500" },
  actions: { padding: spacing.lg, marginTop: spacing.xl },
});
