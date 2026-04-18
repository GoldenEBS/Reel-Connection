import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import Button from "../src/components/Button";
import Chip from "../src/components/Chip";
import Input from "../src/components/Input";
import { api } from "../src/api";
import { useAuth } from "../src/auth";
import { colors, radius, spacing, typography } from "../src/theme";

const WORK_STYLES = ["Freelance", "Agency", "On-set heavy", "Remote"];
const TRAVEL_FREQ = ["Low", "Medium", "High"];
const RELATIONSHIP_INTENTS = ["Long-term", "Short-term", "Casual", "Figuring it out"];
const GENDERS = ["Female", "Male", "Non-binary", "Prefer to self-describe"];
const ORIENTATIONS = ["Straight", "Gay", "Bi", "Queer", "Prefer not to say"];
const STATES = [
  { code: "PA", name: "Pennsylvania" },
  { code: "TX", name: "Texas" },
  { code: "GA", name: "Georgia" },
  { code: "CA", name: "California" },
  { code: "NY", name: "New York" },
  { code: "IL", name: "Illinois" },
];

const MIN_PHOTOS = 3;
const MAX_PHOTOS = 6;

type Photo = { id: string; data: string; order: number };

export default function Onboarding() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const [roles, setRoles] = useState<string[]>([]);
  const [industries, setIndustries] = useState<string[]>([]);
  const [workStyle, setWorkStyle] = useState<string>("");
  const [travel, setTravel] = useState<string>("");
  const [intent, setIntent] = useState<string>("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [orientation, setOrientation] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [bio, setBio] = useState("");
  const [currentlyOn, setCurrentlyOn] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [promptAnswers, setPromptAnswers] = useState<Record<string, string>>({});

  const [rolesList, setRolesList] = useState<{ id: string; name: string }[]>([]);
  const [industriesList, setIndustriesList] = useState<{ id: string; name: string }[]>([]);
  const [promptsList, setPromptsList] = useState<{ id: string; question: string }[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const [r, i, p, me] = await Promise.all([
          api.get("/roles"),
          api.get("/industries"),
          api.get("/prompts"),
          api.get("/profile/me"),
        ]);
        setRolesList(r.data);
        setIndustriesList(i.data);
        setPromptsList(p.data);
        // Prefill from existing profile
        const prof = me.data;
        if (prof.name) setName(prof.name);
        if (prof.age) setAge(String(prof.age));
        if (prof.gender) setGender(prof.gender);
        if (prof.orientation) setOrientation(prof.orientation);
        if (prof.location) setLocation(prof.location);
        if (prof.bio) setBio(prof.bio);
        if (prof.relationship_intent) setIntent(prof.relationship_intent);
        if (prof.work_style) setWorkStyle(prof.work_style);
        if (prof.travel_frequency) setTravel(prof.travel_frequency);
        if (prof.currently_working_on) setCurrentlyOn(prof.currently_working_on);
        if (prof.portfolio_url) setPortfolioUrl(prof.portfolio_url);
        if (prof.roles?.length) setRoles(prof.roles);
        if (prof.industries?.length) setIndustries(prof.industries);
        if (prof.photos?.length) setPhotos(prof.photos);
        if (prof.prompt_answers?.length) {
          const map: Record<string, string> = {};
          prof.prompt_answers.forEach((pa: any) => (map[pa.prompt_id] = pa.answer));
          setPromptAnswers(map);
        }
      } catch (e) {
        console.error("Failed to load onboarding data", e);
      }
    })();
  }, []);

  const toggle = (arr: string[], v: string, set: (x: string[]) => void) => {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };

  const pickImage = async () => {
    if (photos.length >= MAX_PHOTOS) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to add images.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.6,
      base64: true,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset.base64) return;
    const data = `data:image/jpeg;base64,${asset.base64}`;
    setPhotos((cur) => [
      ...cur,
      { id: `p_${Date.now()}`, data, order: cur.length },
    ]);
  };

  const removePhoto = (id: string) => {
    setPhotos((cur) => cur.filter((p) => p.id !== id).map((p, i) => ({ ...p, order: i })));
  };

  const stepValid = useMemo(() => {
    switch (step) {
      case 0: // basics
        return name.trim().length > 0 && !!age && Number(age) >= 18 && city.trim().length > 0 && !!state;
      case 1: // roles
        return roles.length > 0;
      case 2: // industries
        return industries.length > 0;
      case 3: // lifestyle
        return workStyle && travel && intent;
      case 4: // photos
        return photos.length >= MIN_PHOTOS;
      case 5: // bio & prompts
        return bio.trim().length > 0;
      case 6: // prefs (auto-computed from age)
        return !!age && Number(age) >= 18;
      default:
        return true;
    }
  }, [step, name, age, city, state, roles, industries, workStyle, travel, intent, photos, bio]);

  const totalSteps = 7;
  const progress = ((step + 1) / totalSteps) * 100;

  const submit = async () => {
    setLoading(true);
    try {
      const prompt_answers = promptsList
        .filter((p) => (promptAnswers[p.id] || "").trim().length > 0)
        .map((p) => ({
          prompt_id: p.id,
          question: p.question,
          answer: promptAnswers[p.id].trim(),
        }));

      const ageNum = Number(age);
      const computedMin = Math.max(18, ageNum - 5);
      const computedMax = ageNum + 5;

      await api.put("/profile/me", {
        name: name.trim(),
        age: ageNum,
        gender: gender || null,
        orientation: orientation || null,
        city: city.trim(),
        state: state,
        bio: bio.trim(),
        relationship_intent: intent,
        work_style: workStyle,
        travel_frequency: travel,
        currently_working_on: currentlyOn.trim() || null,
        portfolio_url: portfolioUrl.trim() || null,
        roles,
        industries,
        photos,
        prompt_answers,
        preferences: {
          min_age: computedMin,
          max_age: computedMax,
        },
      });
      await refresh();
      router.replace("/discover");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || "Failed to save profile");
    } finally {
      setLoading(false);
    }
  };

  const next = () => {
    if (step < totalSteps - 1) setStep(step + 1);
    else submit();
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            testID="onboarding-back-btn"
            onPress={back}
            disabled={step === 0}
            style={[styles.iconBtn, step === 0 && { opacity: 0.3 }]}
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.progressWrap}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
          <Text style={styles.stepLabel}>{step + 1}/{totalSteps}</Text>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 0 && (
            <StepWrapper eyebrow="STEP 1 · BASICS" title={"Tell us who\nyou are."}>
              <Input testID="ob-name-input" label="Name" value={name} onChangeText={setName} placeholder="First name" />
              <Input
                testID="ob-age-input"
                label="Age"
                value={age}
                onChangeText={setAge}
                placeholder="18+"
                keyboardType="number-pad"
                maxLength={3}
              />
              <Input
                testID="ob-city-input"
                label="City"
                value={city}
                onChangeText={setCity}
                placeholder="Pittsburgh"
              />
              <OptionGroup
                label="State"
                options={STATES.map((s) => s.code)}
                value={state}
                onSelect={setState}
                testIdPrefix="ob-state"
              />
              <Text style={{ ...typography.caption, color: colors.textMuted, marginTop: -spacing.sm }}>
                Reel Connection is live in Pennsylvania, Texas, Georgia, California, New York, and Illinois.
              </Text>
              <OptionGroup label="Gender" options={GENDERS} value={gender} onSelect={setGender} testIdPrefix="ob-gender" />
              <OptionGroup label="Orientation (optional)" options={ORIENTATIONS} value={orientation} onSelect={setOrientation} testIdPrefix="ob-orientation" />
            </StepWrapper>
          )}

          {step === 1 && (
            <StepWrapper eyebrow="STEP 2 · ROLES" title={"What do you\ncreate?"} subtitle="Select all that apply.">
              <View style={styles.chipWrap}>
                {rolesList.map((r) => (
                  <Chip
                    key={r.id}
                    testID={`ob-role-${r.name.toLowerCase().replace(/\s/g, "-")}`}
                    label={r.name}
                    selected={roles.includes(r.name)}
                    onPress={() => toggle(roles, r.name, setRoles)}
                  />
                ))}
              </View>
            </StepWrapper>
          )}

          {step === 2 && (
            <StepWrapper eyebrow="STEP 3 · INDUSTRIES" title={"Where does\nyour work live?"}>
              <View style={styles.chipWrap}>
                {industriesList.map((r) => (
                  <Chip
                    key={r.id}
                    testID={`ob-industry-${r.name.toLowerCase().replace(/\s|\//g, "-")}`}
                    label={r.name}
                    selected={industries.includes(r.name)}
                    onPress={() => toggle(industries, r.name, setIndustries)}
                  />
                ))}
              </View>
            </StepWrapper>
          )}

          {step === 3 && (
            <StepWrapper eyebrow="STEP 4 · LIFESTYLE" title={"Your creative\nrhythm."}>
              <OptionGroup label="Work Style" options={WORK_STYLES} value={workStyle} onSelect={setWorkStyle} testIdPrefix="ob-workstyle" />
              <OptionGroup label="Travel Frequency" options={TRAVEL_FREQ} value={travel} onSelect={setTravel} testIdPrefix="ob-travel" />
              <OptionGroup label="Relationship Intent" options={RELATIONSHIP_INTENTS} value={intent} onSelect={setIntent} testIdPrefix="ob-intent" />
            </StepWrapper>
          )}

          {step === 4 && (
            <StepWrapper eyebrow="STEP 5 · GALLERY" title={"Show us your\nbest angles."} subtitle={`Add ${MIN_PHOTOS}–${MAX_PHOTOS} photos. First one is your cover.`}>
              <View style={styles.photoGrid}>
                {photos.map((p) => (
                  <View key={p.id} style={styles.photoCell}>
                    <Image source={{ uri: p.data }} style={styles.photoImg} />
                    <TouchableOpacity
                      testID={`ob-photo-remove-${p.id}`}
                      onPress={() => removePhoto(p.id)}
                      style={styles.photoRemove}
                    >
                      <Ionicons name="close" size={16} color={colors.textPrimary} />
                    </TouchableOpacity>
                  </View>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <TouchableOpacity
                    testID="ob-photo-add"
                    onPress={pickImage}
                    style={[styles.photoCell, styles.photoAdd]}
                  >
                    <Ionicons name="add" size={28} color={colors.textMuted} />
                    <Text style={styles.photoAddText}>Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Text style={styles.hint}>
                {photos.length < MIN_PHOTOS
                  ? `Add ${MIN_PHOTOS - photos.length} more to continue.`
                  : `${photos.length} / ${MAX_PHOTOS} photos added.`}
              </Text>
            </StepWrapper>
          )}

          {step === 5 && (
            <StepWrapper eyebrow="STEP 6 · VOICE" title={"Say something\nreal."}>
              <Input
                testID="ob-bio-input"
                label="Short Bio"
                value={bio}
                onChangeText={setBio}
                placeholder="A line or two about you"
                multiline
                style={{ height: 100, textAlignVertical: "top" }}
              />
              <Input
                testID="ob-currently-on-input"
                label="Currently working on (optional)"
                value={currentlyOn}
                onChangeText={setCurrentlyOn}
                placeholder="That indie feature in Joshua Tree"
              />
              <Input
                testID="ob-portfolio-input"
                label="Portfolio URL (optional)"
                value={portfolioUrl}
                onChangeText={setPortfolioUrl}
                placeholder="https://yourwork.com"
                autoCapitalize="none"
              />
              <Text style={[typography.label, { marginTop: spacing.md }]}>Prompts (answer any 3)</Text>
              {promptsList.map((p) => (
                <View key={p.id} style={styles.promptBlock}>
                  <Text style={styles.promptQ}>{p.question}</Text>
                  <TextInput
                    testID={`ob-prompt-${p.id}`}
                    style={styles.promptInput}
                    placeholder="Your answer..."
                    placeholderTextColor={colors.textDim}
                    multiline
                    value={promptAnswers[p.id] || ""}
                    onChangeText={(v) => setPromptAnswers({ ...promptAnswers, [p.id]: v })}
                  />
                </View>
              ))}
            </StepWrapper>
          )}

          {step === 6 && (
            <StepWrapper eyebrow="STEP 7 · WHO YOU'LL SEE" title={"Set your\npreferences."}>
              {(() => {
                const ageNum = Number(age);
                const minPref = Number.isFinite(ageNum) && ageNum >= 18 ? Math.max(18, ageNum - 5) : null;
                const maxPref = Number.isFinite(ageNum) && ageNum >= 18 ? ageNum + 5 : null;
                return (
                  <View style={styles.prefsCard} testID="ob-age-range-card">
                    <Text style={typography.label}>Age range</Text>
                    <Text style={[typography.h1, { fontSize: 42, lineHeight: 46, marginTop: spacing.sm }]}>
                      {minPref ?? "—"} – {maxPref ?? "—"}
                    </Text>
                    <Text style={[typography.body, { color: colors.textMuted, marginTop: 6 }]}>
                      Automatically set to ±5 years from your age ({age || "—"}).
                    </Text>
                  </View>
                );
              })()}
              <Text style={[typography.body, { color: colors.textMuted, marginTop: spacing.md }]}>
                You'll see creatives from your city. Refine roles, industries, and intent anytime from the Discover filters.
              </Text>
            </StepWrapper>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            testID="onboarding-next-btn"
            label={step === totalSteps - 1 ? "Finish" : "Continue"}
            onPress={next}
            disabled={!stepValid}
            loading={loading}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function StepWrapper({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: spacing.md, maxWidth: 560, width: "100%", alignSelf: "center" }}>
      <Text style={[typography.label, { color: colors.accent }]}>{eyebrow}</Text>
      <Text style={[typography.h1, { fontSize: 34, lineHeight: 38 }]}>{title}</Text>
      {subtitle ? <Text style={[typography.body, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      <View style={{ height: spacing.md }} />
      <View style={{ gap: spacing.md }}>{children}</View>
    </View>
  );
}

function OptionGroup({
  label,
  options,
  value,
  onSelect,
  testIdPrefix,
}: {
  label: string;
  options: string[];
  value: string;
  onSelect: (v: string) => void;
  testIdPrefix: string;
}) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={typography.label}>{label}</Text>
      <View style={styles.chipWrap}>
        {options.map((o) => (
          <Chip
            key={o}
            testID={`${testIdPrefix}-${o.toLowerCase().replace(/\s|-/g, "-")}`}
            label={o}
            selected={value === o}
            onPress={() => onSelect(o)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressWrap: {
    flex: 1,
    height: 3,
    backgroundColor: colors.border,
    borderRadius: 99,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: colors.accent },
  stepLabel: { ...typography.label, color: colors.textMuted },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  photoCell: {
    width: "31%",
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.surface,
  },
  photoImg: { width: "100%", height: "100%" },
  photoAdd: {
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  photoAddText: { color: colors.textMuted, fontSize: 12 },
  photoRemove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
  promptBlock: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  promptQ: { ...typography.caption, fontStyle: "italic", color: colors.textMuted, fontFamily: "Georgia" },
  promptInput: {
    color: colors.textPrimary,
    fontSize: 15,
    minHeight: 40,
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  prefsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
});
