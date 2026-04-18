// SetMatch Theme - Cinematic / Editorial dark aesthetic
// Based on design_guidelines.json

export const colors = {
  background: "#0A0A0B",
  surface: "#121214",
  surfaceElevated: "#18181B",
  glass: "rgba(18, 18, 20, 0.72)",
  accent: "#E97B15",
  accentHover: "#F09139",
  accentSoft: "rgba(233, 123, 21, 0.12)",
  accentBorder: "rgba(233, 123, 21, 0.5)",
  textPrimary: "#F3F2EE",
  textSecondary: "#C7C7CC",
  textMuted: "#8A8C94",
  textDim: "#5A5C64",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  success: "#10B981",
  danger: "#EF4444",
  overlay: "rgba(0, 0, 0, 0.6)",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 999,
};

// Serif fallbacks: Platform-aware serif stack
// Sans: System default works well
export const fonts = {
  serif: "Georgia",
  serifBold: "Georgia",
  sans: "System",
  sansMedium: "System",
};

export const typography = {
  display: {
    fontFamily: fonts.serif,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1.5,
    color: colors.textPrimary,
    fontWeight: "400" as const,
  },
  h1: {
    fontFamily: fonts.serif,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
    color: colors.textPrimary,
    fontWeight: "400" as const,
  },
  h2: {
    fontFamily: fonts.serif,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.textPrimary,
    fontWeight: "400" as const,
  },
  h3: {
    fontFamily: fonts.serif,
    fontSize: 22,
    lineHeight: 26,
    color: colors.textPrimary,
    fontWeight: "400" as const,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 24,
    color: colors.textSecondary,
  },
  bodyLarge: {
    fontFamily: fonts.sans,
    fontSize: 18,
    lineHeight: 26,
    color: colors.textPrimary,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 2.2,
    color: colors.textMuted,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
  },
  caption: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  button: {
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600" as const,
    letterSpacing: 0.3,
  },
};
