import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/api";
import { colors, radius, spacing, typography } from "../../src/theme";

type CallBack = {
  user_id: string;
  name: string;
  genre?: string;
  age?: number;
  location?: string;
  roles: string[];
  photos: { id: string; url?: string; data?: string; order: number }[];
  added_at: string;
  mutual: boolean;
};

type CallSheetResp = {
  picks: (CallBack & { mutual_audition: boolean })[];
  slots_used: number;
  slots_total: number;
  base_slots: number;
  extra_slots: number;
  can_buy_more: boolean;
};

export default function CallSheetScreen() {
  const router = useRouter();
  const [callbacks, setCallbacks] = useState<CallBack[]>([]);
  const [callsheet, setCallsheet] = useState<CallSheetResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"callbacks" | "audition">("audition");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cb, cs] = await Promise.all([api.get("/callbacks"), api.get("/callsheet")]);
      setCallbacks(cb.data);
      setCallsheet(cs.data);
    } catch (e) {
      console.error("Call Sheet load failed", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const promote = async (userId: string) => {
    try {
      await api.post("/callsheet", { user_id: userId });
      await load();
    } catch (e: any) {
      Alert.alert("Can't promote", e?.response?.data?.detail || "Try again");
    }
  };

  const removeFromAudition = async (userId: string) => {
    try {
      await api.delete(`/callsheet/${userId}`);
      await load();
    } catch {
      Alert.alert("Error", "Failed to remove");
    }
  };

  const buySlot = async () => {
    try {
      const { data } = await api.post("/callsheet/buy-slot");
      Alert.alert("Slot added", data.note || "Extra Audition slot unlocked.");
      await load();
    } catch (e: any) {
      Alert.alert("Can't buy", e?.response?.data?.detail || "Try again");
    }
  };

  const removeFromCallbacks = async (userId: string) => {
    try {
      await api.delete(`/callbacks/${userId}`);
      await load();
    } catch {
      Alert.alert("Error", "Failed to remove");
    }
  };

  const renderCallback = ({ item }: { item: CallBack }) => {
    const photo = item.photos?.[0]?.data || item.photos?.[0]?.url;
    const canPromote = callsheet && callsheet.slots_used < callsheet.slots_total;
    return (
      <View style={styles.row}>
        <TouchableOpacity
          testID={`callback-profile-${item.user_id}`}
          onPress={() => router.push(`/user/${item.user_id}`)}
          style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 }}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.surface }]} />
          )}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.age ? <Text style={styles.ageMeta}>, {item.age}</Text> : null}
              {item.genre ? <Text style={styles.genre}>({item.genre})</Text> : null}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {item.mutual ? "● Mutual Call Back · " : ""}
              {(item.roles || []).slice(0, 2).join(" · ")}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          testID={`callback-promote-${item.user_id}`}
          onPress={() => promote(item.user_id)}
          disabled={!canPromote}
          style={[styles.promoteBtn, !canPromote && { opacity: 0.4 }]}
        >
          <Ionicons name="star" size={14} color={colors.accent} />
          <Text style={styles.promoteText}>AUDITION</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID={`callback-remove-${item.user_id}`}
          onPress={() =>
            Alert.alert("Remove from Call Sheet?", `${item.name} will be removed from your Call Sheet.`, [
              { text: "Cancel", style: "cancel" },
              { text: "Remove", style: "destructive", onPress: () => removeFromCallbacks(item.user_id) },
            ])
          }
          style={styles.removeBtn}
        >
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderAudition = ({ item }: { item: CallBack & { mutual_audition: boolean } }) => {
    const photo = item.photos?.[0]?.data || item.photos?.[0]?.url;
    return (
      <View style={styles.row}>
        <TouchableOpacity
          testID={`audition-profile-${item.user_id}`}
          onPress={() => router.push(`/user/${item.user_id}`)}
          style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 }}
        >
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.surface }]} />
          )}
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.age ? <Text style={styles.ageMeta}>, {item.age}</Text> : null}
              {item.genre ? <Text style={styles.genre}>({item.genre})</Text> : null}
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {item.mutual_audition ? "★ Mutual Audition · " : ""}
              {(item.roles || []).slice(0, 2).join(" · ")}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          testID={`audition-remove-${item.user_id}`}
          onPress={() => removeFromAudition(item.user_id)}
          style={styles.removeBtn}
        >
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={[typography.label, { color: colors.accent }]}>YOUR PICKS</Text>
        <Text style={typography.h2}>Call Sheet</Text>
        {callsheet ? (
          <Text style={{ color: colors.textMuted, marginTop: 4, fontSize: 13 }}>
            Call Sheet {callbacks.length}/10 · Audition {callsheet.slots_used}/{callsheet.slots_total}
          </Text>
        ) : null}
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          testID="tab-audition"
          onPress={() => setTab("audition")}
          style={[styles.tab, tab === "audition" && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === "audition" && styles.tabTextActive]}>
            Audition · {callsheet?.slots_used ?? 0}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="tab-callbacks"
          onPress={() => setTab("callbacks")}
          style={[styles.tab, tab === "callbacks" && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === "callbacks" && styles.tabTextActive]}>
            Call Sheet · {callbacks.length}/10
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 50 }} />
      ) : tab === "audition" ? (
        <FlatList
          data={callsheet?.picks || []}
          keyExtractor={(i) => i.user_id}
          renderItem={renderAudition}
          contentContainerStyle={{ paddingBottom: 160 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="star-outline" size={42} color={colors.textMuted} />
              <Text style={[typography.h3, { marginTop: spacing.sm, textAlign: "center" }]}>
                Your Audition is empty.
              </Text>
              <Text style={[typography.body, { color: colors.textMuted, textAlign: "center", maxWidth: 320, marginTop: 6 }]}>
                Promote your top picks from Call Backs. You've got {callsheet?.slots_total || 3} slots.
              </Text>
            </View>
          }
          ListFooterComponent={
            callsheet?.can_buy_more ? (
              <TouchableOpacity testID="buy-slot-btn" onPress={buySlot} style={styles.buyBtn}>
                <Ionicons name="add" size={18} color={colors.accent} />
                <Text style={styles.buyText}>Buy extra slot ({callsheet.extra_slots}/3)</Text>
              </TouchableOpacity>
            ) : null
          }
        />
      ) : (
        <FlatList
          data={callbacks}
          keyExtractor={(i) => i.user_id}
          renderItem={renderCallback}
          contentContainerStyle={{ paddingBottom: 160 }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="bookmark-outline" size={42} color={colors.textMuted} />
              <Text style={[typography.h3, { marginTop: spacing.sm }]}>Your Call Sheet is empty.</Text>
              <Text style={[typography.body, { color: colors.textMuted, textAlign: "center", maxWidth: 320, marginTop: 6 }]}>
                Head to The Agency and Call Back someone. Up to 10 profiles can live here at a time.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
  tabs: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tab: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
  tabText: { color: colors.textSecondary, fontSize: 13, fontWeight: "500" },
  tabTextActive: { color: colors.accent },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  name: { ...typography.bodyLarge, fontWeight: "600" },
  ageMeta: { color: colors.textMuted, fontSize: 14 },
  genre: {
    fontFamily: "Georgia", fontStyle: "italic", color: colors.textMuted, fontSize: 13, fontWeight: "300",
  },
  meta: { color: colors.textMuted, marginTop: 3, fontSize: 13 },
  separator: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.lg },
  promoteBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  promoteText: { color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  removeBtn: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: colors.border,
  },
  empty: { alignItems: "center", padding: spacing.xxl, gap: spacing.xs },
  buyBtn: {
    marginHorizontal: spacing.lg, marginTop: spacing.lg,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingVertical: spacing.md, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.accentBorder, borderStyle: "dashed",
  },
  buyText: { color: colors.accent, fontSize: 14, fontWeight: "600" },
});
