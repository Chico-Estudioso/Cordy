/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: generación de CSS para icono, capas y paleta.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { clamp, contrastText, mixColors, normalizeHex, relativeLuminance, withAlpha } from "./colors";
import { getOverlayState } from "./overlays";
import {
    COLOR_FIELDS,
    CUSTOM_PRESET_ID,
    getColorPreset,
    getIconAnimation,
    getIconTemplate,
    ORIGINAL_PALETTE,
    svgToDataUri,
    type ColorPalette
} from "./presets";

export interface PersonalizacionSettings {
    iconTemplate?: string;
    iconCustomImage?: string;
    iconColor?: string;
    iconScale?: number;
    iconGlow?: boolean;
    iconGlowColor?: string;
    iconGlowStrength?: number;
    iconAnimation?: string;
    iconOverlayCrown?: boolean;
    iconOverlayGlasses?: boolean;
    iconOverlayHalo?: boolean;
    iconOverlayBlush?: boolean;
    iconOverlaySparkles?: boolean;
    iconOverlayCatEars?: boolean;
    iconOverlayEmoji?: string;
    iconOverlayEmojiPosition?: string;
    iconOverlayOpacity?: number;
    uiColorPreset?: string;
    uiBackgroundColor?: string;
    uiSurfaceColor?: string;
    uiElevatedColor?: string;
    uiAccentColor?: string;
    uiAccentSecondaryColor?: string;
    uiTextColor?: string;
    uiMutedTextColor?: string;
    uiDangerColor?: string;
    uiSuccessColor?: string;
    uiWarningColor?: string;
    uiAccentGradient?: boolean;
    uiRadius?: number;
    uiCustomCss?: string;
    [key: string]: unknown;
}

function readHex(value: unknown, fallback: string): string {
    return normalizeHex(value) ?? fallback;
}

function readNumber(value: unknown, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function needsIconCss(store: Record<string, any>): boolean {
    const template = getIconTemplate(store.iconTemplate);
    if (template.id === "personalizado") {
        if (sanitizeImageUrl(store.iconCustomImage)) return true;
    } else if (template.id !== "original") {
        return true;
    }

    if (normalizeHex(store.iconColor)) return true;

    const scale = Number(store.iconScale ?? 1);
    if (Number.isFinite(scale) && Math.abs(clamp(scale, 0.5, 1.8) - 1) > 0.001) return true;

    const glowStrength = Number(store.iconGlowStrength ?? 10);
    if (store.iconGlow === true && Number.isFinite(glowStrength) && glowStrength > 0) return true;

    return getIconAnimation(store.iconAnimation) !== "none";
}

export function hasIconCustomization(store: Record<string, any>): boolean {
    return needsIconCss(store) || getOverlayState(store).active;
}

export function resolvePalette(store: Record<string, any>): ColorPalette {
    const preset = store.uiColorPreset;
    if (preset && preset !== ORIGINAL_PALETTE.id && preset !== CUSTOM_PRESET_ID) {
        const named = getColorPreset(preset);
        if (named) return named;
    }

    if (preset === ORIGINAL_PALETTE.id || !preset) return ORIGINAL_PALETTE;

    return {
        ...ORIGINAL_PALETTE,
        id: CUSTOM_PRESET_ID,
        name: "Personalizado",
        description: "Paleta personalizada.",
        ...Object.fromEntries(COLOR_FIELDS.map(field => [field.prop, readHex(store[field.key], ORIGINAL_PALETTE[field.prop])]))
    };
}

export function shouldApplyColors(store: Record<string, any>): boolean {
    return store.uiColorPreset !== ORIGINAL_PALETTE.id;
}

export function sanitizeImageUrl(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 16_384) return null;
    if (!/^(https?:\/\/|data:image\/)/i.test(trimmed)) return null;
    if (/[\r\n]/.test(trimmed)) return null;
    return trimmed;
}

function escapeCssString(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/"/g, "\\\"").replace(/\r|\n/g, "");
}

function iconFilter(store: PersonalizacionSettings, color: string): string {
    if (store.iconGlow !== true) return "none";
    const strength = clamp(readNumber(store.iconGlowStrength, 10), 0, 40);
    if (strength <= 0) return "none";
    const glowColor = normalizeHex(store.iconGlowColor) ?? color;
    return `drop-shadow(0 0 ${strength}px ${withAlpha(glowColor, 0.85)}) drop-shadow(0 0 ${Math.round(strength * 1.8)}px ${withAlpha(glowColor, 0.45)})`;
}

export function buildIconCss(store: PersonalizacionSettings): string {
    if (!needsIconCss(store)) return "";

    const scale = clamp(readNumber(store.iconScale, 1), 0.5, 1.8);
    const color = normalizeHex(store.iconColor);
    const template = getIconTemplate(store.iconTemplate);
    const animation = getIconAnimation(store.iconAnimation);
    const filter = iconFilter(store, color ?? ORIGINAL_PALETTE.accent);
    const rules: string[] = [];

    rules.push(`:root {
    --cordy-icon-scale: ${scale};
    --cordy-icon-color: ${color ?? "currentColor"};
}`);

    rules.push(`[data-cordy-home-icon="true"] {
    scale: var(--cordy-icon-scale) !important;
    transform-origin: center !important;
    filter: ${filter} !important;
    overflow: visible !important;
}`);

    if (color) {
        rules.push(`[data-cordy-home-icon="true"] { color: ${color} !important; }`);
    }

    if (template.id === "personalizado") {
        const customImage = sanitizeImageUrl(store.iconCustomImage);
        if (customImage) {
            rules.push(`[data-cordy-home-icon="true"] {
    background: transparent url("${escapeCssString(customImage)}") center / contain no-repeat !important;
    -webkit-mask-image: none !important;
    mask-image: none !important;
    -webkit-mask: none !important;
    mask: none !important;
}
[data-cordy-home-icon="true"] > * { display: none !important; }`);
        }
    } else if (template.svg) {
        const maskUrl = svgToDataUri(template.svg);
        rules.push(`[data-cordy-home-icon="true"] {
    background-color: var(--cordy-icon-color) !important;
    background-image: none !important;
    -webkit-mask: url("${maskUrl}") center / contain no-repeat !important;
    mask: url("${maskUrl}") center / contain no-repeat !important;
}
[data-cordy-home-icon="true"] > * { display: none !important; }`);
    }

    if (animation !== "none") {
        const animationRules: Record<string, string> = {
            pulse: "cordyIconPulse 2s ease-in-out infinite",
            float: "cordyIconFloat 2.8s ease-in-out infinite",
            wiggle: "cordyIconWiggle 1.6s ease-in-out infinite",
            bounce: "cordyIconBounce 1.4s ease-in-out infinite",
            spin: "cordyIconSpin 7s linear infinite"
        };
        rules.push(`@keyframes cordyIconPulse {
    0%, 100% { scale: var(--cordy-icon-scale); }
    50% { scale: calc(var(--cordy-icon-scale) * 1.1); }
}
@keyframes cordyIconFloat {
    0%, 100% { translate: 0 0; }
    50% { translate: 0 -3px; }
}
@keyframes cordyIconWiggle {
    0%, 100% { rotate: -7deg; }
    50% { rotate: 7deg; }
}
@keyframes cordyIconBounce {
    0%, 100% { translate: 0 0; }
    40% { translate: 0 -5px; }
    60% { translate: 0 -2px; }
}
@keyframes cordyIconSpin {
    from { rotate: 0deg; }
    to { rotate: 360deg; }
}
[data-cordy-home-icon="true"] { animation: ${animationRules[animation]}; }
[data-cordy-icon-host-position="true"][data-cordy-icon-animation="${animation}"] > .cordy-icon-overlay-layer { animation: ${animationRules[animation]}; }`);
    }

    return rules.join("\n\n");
}

export function buildThemeCss(store: PersonalizacionSettings): string {
    const palette = resolvePalette(store);
    const rules: string[] = [];

    if (shouldApplyColors(store)) {
        const isLight = relativeLuminance(palette.bg) > 0.45;
        const lowest = mixColors(palette.bg, "#000000", isLight ? 0.04 : 0.22);
        const strongText = mixColors(palette.text, isLight ? "#000000" : "#ffffff", 0.18);
        const accentBright = mixColors(palette.accent, "#ffffff", 0.24);
        const accentDark = mixColors(palette.accent, "#000000", 0.12);
        const accentHover = mixColors(palette.accent, palette.accent2, 0.35);
        const focusRing = withAlpha(palette.accent, 0.35);
        const accentText = contrastText(palette.accent);

        const vars: Record<string, string> = {
            "--background-base-lowest": lowest,
            "--background-base-lower": palette.surface,
            "--background-base-low": palette.bg,
            "--background-primary": palette.bg,
            "--background-secondary": palette.surface,
            "--background-secondary-alt": mixColors(palette.surface, palette.bg, 0.55),
            "--background-tertiary": palette.elevated,
            "--background-floating": palette.elevated,
            "--background-accent": palette.accent,
            "--background-surface-high": palette.surface,
            "--background-surface-higher": palette.elevated,
            "--background-surface-highest": mixColors(palette.elevated, palette.text, 0.08),
            "--background-mod-muted": mixColors(palette.bg, palette.surface, 0.5),
            "--background-mod-subtle": mixColors(palette.surface, palette.bg, 0.35),
            "--background-mod-normal": mixColors(palette.surface, palette.elevated, 0.5),
            "--background-mod-strong": mixColors(palette.elevated, palette.text, 0.08),
            "--background-modifier-hover": withAlpha(palette.text, 0.08),
            "--background-modifier-active": withAlpha(palette.text, 0.12),
            "--background-modifier-selected": withAlpha(palette.accent, 0.22),
            "--background-modifier-accent": withAlpha(palette.text, 0.12),
            "--channeltextarea-background": palette.elevated,
            "--input-background": palette.elevated,
            "--input-background-default": palette.elevated,
            "--input-border": withAlpha(palette.text, 0.16),
            "--input-border-default": withAlpha(palette.text, 0.16),
            "--border-focus": palette.accent,
            "--border-subtle": withAlpha(palette.text, 0.1),
            "--border-muted": withAlpha(palette.text, 0.14),
            "--border-normal": withAlpha(palette.text, 0.2),
            "--border-strong": withAlpha(palette.text, 0.3),
            "--card-background-default": palette.elevated,
            "--card-secondary-bg": palette.surface,
            "--text-default": palette.text,
            "--text-normal": palette.text,
            "--text-strong": strongText,
            "--text-muted": palette.muted,
            "--text-subtle": mixColors(palette.muted, palette.bg, 0.3),
            "--text-brand": accentBright,
            "--text-link": accentBright,
            "--header-primary": palette.text,
            "--header-secondary": palette.muted,
            "--channels-default": palette.muted,
            "--interactive-normal": mixColors(palette.text, palette.muted, 0.35),
            "--interactive-hover": palette.text,
            "--interactive-active": palette.text,
            "--interactive-muted": mixColors(palette.muted, palette.bg, 0.35),
            "--brand-500": palette.accent,
            "--brand-360": accentBright,
            "--brand-experiment": palette.accent,
            "--brand-560": accentDark,
            "--focus-primary": palette.accent,
            "--control-primary-background-default": palette.accent,
            "--control-primary-background-hover": accentHover,
            "--control-primary-border-default": palette.accent,
            "--control-primary-border-hover": mixColors(palette.accent, "#ffffff", 0.16),
            "--control-primary-text-default": accentText,
            "--control-primary-text-hover": accentText,
            "--mention-background": withAlpha(palette.accent, 0.18),
            "--mention-foreground": accentBright,
            "--status-danger": palette.danger,
            "--text-danger": palette.danger,
            "--text-feedback-critical": palette.danger,
            "--status-positive": palette.success,
            "--text-positive": palette.success,
            "--text-feedback-positive": palette.success,
            "--status-warning": palette.warning,
            "--text-warning": palette.warning,
            "--text-feedback-warning": palette.warning,
            "--status-online": palette.success,
            "--status-idle": palette.warning,
            "--status-dnd": palette.danger,
            "--scrollbar-thin-thumb": withAlpha(palette.text, 0.28),
            "--scrollbar-auto-thumb": withAlpha(palette.text, 0.28),
            "--scrollbar-auto-scrollbar-color-thumb": withAlpha(palette.text, 0.28),
            "--scrollbar-thin-track": "transparent",
            "--scrollbar-auto-track": "transparent",
            "--control-connected-background-default": palette.accent
        };

        rules.push(`:root, .theme-dark, .theme-light {
${Object.entries(vars).map(([name, value]) => `    ${name}: ${value} !important;`).join("\n")}
}`);

        if (store.uiAccentGradient !== false) {
            rules.push(`[class*="colorBrand_"], [class*="lookFilled_"][class*="colorBrand_"] {
    background-image: linear-gradient(135deg, ${palette.accent}, ${palette.accent2}) !important;
}
[class*="focusRing_"], [class*="focused_"] {
    --focus-primary: ${palette.accent} !important;
}
::selection {
    background: ${focusRing};
    color: ${palette.text};
}`);
        }
    }

    const radius = clamp(readNumber(store.uiRadius, 0), 0, 24);
    if (radius > 0) {
        rules.push(`:root, .theme-dark, .theme-light {
    --radius-xs: ${Math.max(2, Math.round(radius * 0.5))}px !important;
    --radius-sm: ${radius}px !important;
    --radius-md: ${Math.round(radius * 1.25)}px !important;
    --radius-lg: ${Math.round(radius * 1.5)}px !important;
    --cordy-ui-radius: ${radius}px;
}
[class*="button_"], [class*="lookFilled_"], [class*="input_"], [class*="card_"], [class*="menu_"] [class*="item_"] {
    border-radius: var(--cordy-ui-radius) !important;
}`);
    }

    const customCss = typeof store.uiCustomCss === "string" ? store.uiCustomCss.trim() : "";
    if (customCss) {
        rules.push(`/* CSS personalizado de Cordy · Personalización */\n${customCss}`);
    }

    return rules.join("\n\n");
}

export function buildPersonalizacionCss(store: Record<string, any>): string {
    return [buildIconCss(store), buildThemeCss(store)].filter(Boolean).join("\n\n");
}
