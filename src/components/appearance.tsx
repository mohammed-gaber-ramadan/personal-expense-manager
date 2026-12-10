"use client";
import { PALETTES, type Palette } from "@/lib/model";
import { Icon } from "./icon";

/** Names and preview colours (light layout, dark layout) for each colour theme. */
export const PALETTE_INFO: Record<
  Palette,
  {
    name: string;
    hint: string;
    light: [string, string, string, string];
    dark: [string, string, string, string];
  }
> = {
  evergreen: {
    name: "Evergreen",
    hint: "Calm green · default",
    light: ["#f6f8f7", "#296b56", "#e4b777", "#599982"],
    dark: ["#141e19", "#89c4aa", "#e5bd85", "#8cc5ac"],
  },
  ocean: {
    name: "Ocean",
    hint: "Clear, trustworthy blue",
    light: ["#f4f7fa", "#1d5f99", "#e0a458", "#3e8f7d"],
    dark: ["#0f1822", "#8cc1f0", "#e8bb7c", "#7cc7b3"],
  },
  indigo: {
    name: "Indigo",
    hint: "Modern violet-blue",
    light: ["#f6f6fb", "#4b47b8", "#e3a35c", "#3f9480"],
    dark: ["#13131f", "#aeacf6", "#e9bb80", "#80c9b4"],
  },
  amber: {
    name: "Sunset",
    hint: "Warm terracotta",
    light: ["#faf6f2", "#a3471f", "#d9922f", "#3f8c6e"],
    dark: ["#1c1511", "#f2a77f", "#ecb86a", "#86c6a7"],
  },
  graphite: {
    name: "Graphite",
    hint: "Neutral and focused",
    light: ["#f5f6f7", "#2f3a46", "#d39a4c", "#3e8a73"],
    dark: ["#111417", "#c9d2dc", "#e2b679", "#84c3ae"],
  },
  rose: {
    name: "Rose",
    hint: "Elegant berry",
    light: ["#faf5f7", "#a3325d", "#dc9a4a", "#3f8c74"],
    dark: ["#1b1216", "#f3a2c2", "#eab879", "#86c7b0"],
  },
};

/** Settings → Appearance: choose a colour theme; it is saved in the profile right away. */
export function Appearance({
  current,
  t,
  busy,
  onPick,
}: {
  current: Palette;
  t: (s: string) => string;
  busy: boolean;
  onPick: (palette: Palette) => void;
}) {
  const swatch = ([bg, primary, expense, income]: string[]) => (
    <span style={{ background: bg }}>
      <b style={{ background: primary }} />
      <i style={{ background: income, inlineSize: "80%" }} />
      <i style={{ background: expense, inlineSize: "55%" }} />
    </span>
  );
  return (
    <section className="appearance" aria-labelledby="appearance-title">
      <h3 id="appearance-title">{t("Colour theme")}</h3>
      <p>
        {t(
          "Pick a look. Each theme has a light and a dark layout, and your choice is saved to your profile.",
        )}
      </p>
      <div
        className="palette-grid"
        role="radiogroup"
        aria-labelledby="appearance-title"
      >
        {PALETTES.map((id) => {
          const info = PALETTE_INFO[id];
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={current === id}
              className="palette-card"
              disabled={busy}
              onClick={() => current !== id && onPick(id)}
            >
              <span className="palette-preview" aria-hidden="true">
                {swatch(info.light)}
                {swatch(info.dark)}
              </span>
              <span className="palette-name">
                <span>
                  {t(info.name)}
                  <small>{t(info.hint)}</small>
                </span>
                {current === id && <Icon name="check" size={18} />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
