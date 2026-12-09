/** Makes Clerk's sign-in screens match the ArtSpace colours and fonts. */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#CC6B45",
    colorBackground: "#1C1812",
    colorForeground: "#F5EDE3",
    colorMutedForeground: "#A89880",
    colorInput: "#14110D",
    colorInputForeground: "#F5EDE3",
    colorNeutral: "#F5EDE3",
    colorDanger: "#F87171",
    borderRadius: "0.75rem",
    fontFamily: "var(--font-manrope), system-ui, sans-serif",
  },
  elements: {
    card: { boxShadow: "none", border: "1px solid #3A342E" },
    headerTitle: { fontFamily: "var(--font-archivo), system-ui, sans-serif", fontWeight: 800 },
    formButtonPrimary: { fontWeight: 700 },
  },
} as const;
