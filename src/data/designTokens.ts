/**
 * Visual design tokens for Embodied Intelligence (Studio Obsidian & Steel Blue).
 * Mirrors `project/DESIGN_TOKENS.json` with a single documented luminance lift on
 * `colors.text_muted` so micro-labels satisfy WCAG AA contrast (>= 4.5:1) against
 * `#07090D`, `#0C1017`, and `#111722` surfaces.
 */

export const DESIGN_TOKENS = {
  theme_name: 'Embodied Intelligence — Studio Obsidian & Steel Blue',
  inspiration: [
    'Physical Intelligence',
    'Figure AI',
    '1X Technologies',
    'Teenage Engineering',
  ],
  colors: {
    bg_canvas: '#07090D',
    bg_elevated: '#0C1017',
    bg_panel: '#111722',
    bg_hover: '#161E2C',
    text_primary: '#F2F5F9',
    text_secondary: '#9CA7B8',
    /** Lifted from original `#6B7688` to ensure WCAG AA contrast >= 4.5:1 on `#07090D` / `#0C1017`. */
    text_muted: '#7C889C',
    accent_steel_blue: '#5B8EC9',
    accent_steel_blue_bright: '#7FAEE3',
    accent_steel_blue_subtle: 'rgba(91, 142, 201, 0.14)',
    border_hairline: 'rgba(255, 255, 255, 0.08)',
    border_strong: 'rgba(255, 255, 255, 0.16)',
    grid_line: 'rgba(127, 174, 227, 0.045)',
    status_active: '#10B981',
    status_in_dev: '#D97706',
    status_planned: '#6B7688',
  },
  typography: {
    display_font:
      "'Inter', 'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
    body_font: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    mono_font: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
    display_tracking: '-0.035em',
    display_line_height: 1.04,
    micro_label_min_px: 11,
    numeric_variant: 'tabular-nums',
  },
  geometry: {
    border_radius_frame: '2px',
    border_radius_button: '2px',
    border_width: '1px',
    max_content_width: '1320px',
    section_padding_y_desktop: '96px',
    section_padding_y_mobile: '64px',
  },
  motion: {
    ease_editorial: [0.22, 1, 0.36, 1],
    duration_reveal_ms: 550,
    lenis_lerp: 0.1,
    parallax_max_deg: 3.0,
    respect_prefers_reduced_motion: true,
  },
} as const;

export type DesignTokens = typeof DESIGN_TOKENS;
