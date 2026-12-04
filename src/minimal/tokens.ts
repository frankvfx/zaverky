// minimal — Generováno skriptem scripts/build.mjs z tokens.json – needitovat ručně.
export const colors = {
  "light": {
    "paper": "#ffffff",
    "paper-sunken": "#f5f5f3",
    "ink": "#111111",
    "ink-muted": "#4f4f4f",
    "ink-subtle": "#666666",
    "rule": "#dcdcd8",
    "rule-strong": "#111111",
    "control-border": "#8a8a8a",
    "row-hover": "#f2f4f7",
    "row-selected": "#e6ecfa",
    "action": "#1d4ed8",
    "on-action": "#ffffff",
    "focus-ring": "var(--action)",
    "negative": "#b42318",
    "negative-soft": "#fdecea",
    "positive": "#157030",
    "positive-soft": "#e7f4eb",
    "warning": "#8a5a00",
    "warning-soft": "#fdf3d7"
  },
  "dark": {
    "paper": "#141414",
    "paper-sunken": "#1b1b1b",
    "ink": "#ececec",
    "ink-muted": "#b0b0b0",
    "ink-subtle": "#949494",
    "rule": "#303030",
    "rule-strong": "#ececec",
    "control-border": "#6e6e6e",
    "row-hover": "#1f2228",
    "row-selected": "#1c2947",
    "action": "#8aaeff",
    "on-action": "#0b1630",
    "focus-ring": "var(--action)",
    "negative": "#ff8f85",
    "negative-soft": "#3a1916",
    "positive": "#6bcf8a",
    "positive-soft": "#13301d",
    "warning": "#e2b14a",
    "warning-soft": "#33280d"
  }
} as const;
export type ColorMode = keyof typeof colors;
export const space = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px",
  "space-8": "32px"
} as const;
export const radius = {
  "radius-0": "0",
  "radius-sm": "2px",
  "radius-md": "4px"
} as const;
export const size = {
  "row-compact": "28px",
  "row-comfortable": "36px",
  "control-height": "32px"
} as const;
export const fontFamily = {
  "sans": "\"IBM Plex Sans\", \"Segoe UI\", system-ui, sans-serif",
  "mono": "\"IBM Plex Mono\", ui-monospace, Consolas, monospace"
} as const;
export const textStyles = {
  "title": {
    "fontSize": 20,
    "lineHeight": 28,
    "fontWeight": 600,
    "family": "sans"
  },
  "heading": {
    "fontSize": 15,
    "lineHeight": 22,
    "fontWeight": 600,
    "family": "sans"
  },
  "body": {
    "fontSize": 14,
    "lineHeight": 20,
    "fontWeight": 400,
    "family": "sans"
  },
  "cell": {
    "fontSize": 13,
    "lineHeight": 20,
    "fontWeight": 400,
    "family": "sans"
  },
  "label": {
    "fontSize": 12,
    "lineHeight": 16,
    "fontWeight": 500,
    "family": "sans"
  },
  "caption": {
    "fontSize": 12,
    "lineHeight": 16,
    "fontWeight": 400,
    "family": "sans"
  },
  "amount": {
    "fontSize": 13,
    "lineHeight": 20,
    "fontWeight": 400,
    "family": "sans"
  },
  "amount-total": {
    "fontSize": 13,
    "lineHeight": 20,
    "fontWeight": 600,
    "family": "sans"
  },
  "amount-due": {
    "fontSize": 20,
    "lineHeight": 28,
    "fontWeight": 600,
    "family": "sans"
  },
  "code": {
    "fontSize": 13,
    "lineHeight": 20,
    "fontWeight": 400,
    "family": "mono"
  }
} as const;

/** CSS proměnné pro daný režim (vkládá MinimalProvider). */
export function cssVariables(mode: ColorMode): string {
  const c = colors[mode] as Record<string, string>;
  const s = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-6": "24px",
  "space-8": "32px",
  "radius-0": "0",
  "radius-sm": "2px",
  "radius-md": "4px",
  "row-compact": "28px",
  "row-comfortable": "36px",
  "control-height": "32px",
  "font-sans": "\"IBM Plex Sans\", \"Segoe UI\", system-ui, sans-serif",
  "font-mono": "\"IBM Plex Mono\", ui-monospace, Consolas, monospace",
  "text-title": "600 20px/28px var(--font-sans)",
  "text-heading": "600 15px/22px var(--font-sans)",
  "text-body": "400 14px/20px var(--font-sans)",
  "text-cell": "400 13px/20px var(--font-sans)",
  "text-label": "500 12px/16px var(--font-sans)",
  "text-caption": "400 12px/16px var(--font-sans)",
  "text-amount": "400 13px/20px var(--font-sans)",
  "text-amount-total": "600 13px/20px var(--font-sans)",
  "text-amount-due": "600 20px/28px var(--font-sans)",
  "text-code": "400 13px/20px var(--font-mono)"
} as Record<string, string>;
  const decl = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => '--' + k + ': ' + v + ';').join(' ');
  return ':root { ' + decl(c) + ' ' + decl(s) + ' }';
}
