import React, { useEffect, useState } from "react";
import "./theme.css";

export const DEFAULT_THEME = {
  primary: "#12345a",
  accent: "#2563a6",
  background: "#f8fafc",
  surface: "#ffffff",
};

export const THEME_PRESETS = [
  {
    name: "StudyTrack",
    colors: DEFAULT_THEME,
  },
  {
    name: "Ocean",
    colors: {
      primary: "#164e63",
      accent: "#087e8b",
      background: "#eff8fa",
      surface: "#ffffff",
    },
  },
  {
    name: "Forest",
    colors: {
      primary: "#14532d",
      accent: "#23834b",
      background: "#f1f8f2",
      surface: "#ffffff",
    },
  },
  {
    name: "Lavender",
    colors: {
      primary: "#4c1d95",
      accent: "#7c3aed",
      background: "#f7f4fc",
      surface: "#ffffff",
    },
  },
  {
    name: "Sunset",
    colors: {
      primary: "#7c2d12",
      accent: "#c2410c",
      background: "#fff7ed",
      surface: "#ffffff",
    },
  },
];

const THEME_FIELDS = [
  { key: "primary", label: "Primary color" },
  { key: "accent", label: "Accent color" },
  { key: "background", label: "Page background" },
  { key: "surface", label: "Card and panel color" },
];

export function normalizeTheme(theme) {
  return Object.fromEntries(
    Object.keys(DEFAULT_THEME).map((key) => [
      key,
      typeof theme?.[key] === "string" && /^#[\da-f]{6}$/i.test(theme[key])
        ? theme[key].toLowerCase()
        : DEFAULT_THEME[key],
    ])
  );
}

function mixColors(color, otherColor, otherRatio) {
  const first = color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16));
  const second = otherColor.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16));
  const channels = first.map((channel, index) =>
    Math.round(channel * (1 - otherRatio) + second[index] * otherRatio)
  );
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function getLuminance(color) {
  const channels = color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16) / 255);
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function getReadableForeground(background) {
  const luminance = getLuminance(background);
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / (getLuminance("#12345a") + 0.05);
  return whiteContrast > darkContrast ? "#ffffff" : "#12345a";
}

function getReadableThemeInk(color, surface) {
  const colorLuminance = getLuminance(color);
  const surfaceLuminance = getLuminance(surface);
  const contrast = (Math.max(colorLuminance, surfaceLuminance) + 0.05) /
    (Math.min(colorLuminance, surfaceLuminance) + 0.05);
  return contrast >= 4.5 ? color : getReadableForeground(surface);
}

export function applyTheme(theme) {
  const normalizedTheme = normalizeTheme(theme);
  const root = document.documentElement;
  root.style.setProperty("--theme-primary", normalizedTheme.primary);
  root.style.setProperty(
    "--theme-primary-hover",
    mixColors(normalizedTheme.primary, getReadableForeground(normalizedTheme.primary) === "#ffffff" ? "#000000" : "#ffffff", 0.12)
  );
  root.style.setProperty("--theme-primary-ink", getReadableThemeInk(normalizedTheme.primary, normalizedTheme.surface));
  root.style.setProperty("--theme-primary-background-ink", getReadableThemeInk(normalizedTheme.primary, normalizedTheme.background));
  root.style.setProperty("--theme-on-primary", getReadableForeground(normalizedTheme.primary));
  root.style.setProperty("--theme-primary-soft", mixColors(normalizedTheme.primary, normalizedTheme.surface, 0.91));
  root.style.setProperty("--theme-accent", normalizedTheme.accent);
  root.style.setProperty(
    "--theme-accent-hover",
    mixColors(normalizedTheme.accent, getReadableForeground(normalizedTheme.accent) === "#ffffff" ? "#000000" : "#ffffff", 0.12)
  );
  root.style.setProperty("--theme-accent-ink", getReadableThemeInk(normalizedTheme.accent, normalizedTheme.surface));
  root.style.setProperty("--theme-accent-background-ink", getReadableThemeInk(normalizedTheme.accent, normalizedTheme.background));
  root.style.setProperty("--theme-on-accent", getReadableForeground(normalizedTheme.accent));
  root.style.setProperty("--theme-accent-soft", mixColors(normalizedTheme.accent, normalizedTheme.surface, 0.91));
  root.style.setProperty("--theme-accent-soft-strong", mixColors(normalizedTheme.accent, normalizedTheme.surface, 0.84));
  root.style.setProperty("--theme-focus", mixColors(normalizedTheme.accent, normalizedTheme.surface, 0.76));
  root.style.setProperty("--theme-background", normalizedTheme.background);
  root.style.setProperty("--theme-surface", normalizedTheme.surface);
  root.style.setProperty("--theme-ink", getReadableForeground(normalizedTheme.background));
  root.style.setProperty("--theme-muted", mixColors(getReadableForeground(normalizedTheme.background), normalizedTheme.background, 0.42));
  root.style.setProperty("--theme-surface-ink", getReadableForeground(normalizedTheme.surface));
  root.style.setProperty("--theme-surface-muted", mixColors(getReadableForeground(normalizedTheme.surface), normalizedTheme.surface, 0.42));
  const readableSurfaceText = getReadableForeground(normalizedTheme.surface);
  root.style.setProperty("--theme-border", mixColors(readableSurfaceText, normalizedTheme.surface, 0.84));
  root.style.setProperty("--theme-border-soft", mixColors(readableSurfaceText, normalizedTheme.surface, 0.92));
  root.style.setProperty("--theme-border-strong", mixColors(readableSurfaceText, normalizedTheme.surface, 0.72));
}

export function ThemeSettings({ theme, loadError, onSave }) {
  const [draft, setDraft] = useState(theme);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraft(theme);
  }, [theme]);

  function choosePreset(colors) {
    setDraft({ ...colors });
    setError("");
    setStatus("");
  }

  async function saveTheme(event) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setStatus("");
    try {
      await onSave(draft);
      setStatus("Your theme was saved to your account.");
    } catch (saveError) {
      setError(saveError.message || "Could not save your theme.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="theme-settings">
      <header className="theme-settings-header">
        <h1>Customize your theme</h1>
        <p>Choose a preset or adjust colors. Your choices are saved to your account.</p>
      </header>
      {(loadError || error) && (
        <p className="theme-error" role="alert">{loadError || error}</p>
      )}
      <form className="theme-settings-card" onSubmit={saveTheme}>
        <section aria-labelledby="theme-presets-title">
          <h2 id="theme-presets-title">Preset palettes</h2>
          <div className="theme-preset-list">
            {THEME_PRESETS.map((preset) => {
              const isSelected = Object.keys(DEFAULT_THEME).every(
                (key) => draft[key].toLowerCase() === preset.colors[key].toLowerCase()
              );
              return (
                <button
                  type="button"
                  className={`theme-preset${isSelected ? " selected" : ""}`}
                  key={preset.name}
                  aria-pressed={isSelected}
                  onClick={() => choosePreset(preset.colors)}
                >
                  <span className="theme-preset-swatches" aria-hidden="true">
                    <span style={{ backgroundColor: preset.colors.primary }} />
                    <span style={{ backgroundColor: preset.colors.accent }} />
                    <span style={{ backgroundColor: preset.colors.background }} />
                  </span>
                  {preset.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="theme-color-section" aria-labelledby="theme-colors-title">
          <h2 id="theme-colors-title">Custom colors</h2>
          <div className="theme-color-list">
            {THEME_FIELDS.map(({ key, label }) => (
              <label className="theme-color-control" key={key}>
                <span>{label}</span>
                <input
                  type="color"
                  value={draft[key]}
                  onChange={(event) => {
                    setDraft((current) => ({ ...current, [key]: event.target.value }));
                    setError("");
                    setStatus("");
                  }}
                />
                <code>{draft[key].toUpperCase()}</code>
              </label>
            ))}
          </div>
        </section>

        <button className="theme-save-button" type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : "Save theme"}
        </button>
        {status && <p className="theme-status" role="status">{status}</p>}
      </form>
    </main>
  );
}
