/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: paletas, plantillas de icono y opciones de diseño.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface ColorPalette {
    id: string;
    name: string;
    description: string;
    bg: string;
    surface: string;
    elevated: string;
    accent: string;
    accent2: string;
    text: string;
    muted: string;
    danger: string;
    success: string;
    warning: string;
}

export const ORIGINAL_PALETTE: ColorPalette = {
    id: "original",
    name: "Original de Discord",
    description: "Sin cambios en los colores del cliente.",
    bg: "#313338",
    surface: "#2b2d31",
    elevated: "#383a40",
    accent: "#5865f2",
    accent2: "#eb459e",
    text: "#dbdee1",
    muted: "#949ba4",
    danger: "#f23f43",
    success: "#23a55a",
    warning: "#f0b232"
};

export const COLOR_PRESETS: ColorPalette[] = [
    {
        id: "medianoche",
        name: "Medianoche",
        description: "Azules profundos con acentos suaves.",
        bg: "#0f1117",
        surface: "#161922",
        elevated: "#202534",
        accent: "#7c9cff",
        accent2: "#b48cff",
        text: "#e6e9f2",
        muted: "#9aa3b8",
        danger: "#ff5c6c",
        success: "#42d392",
        warning: "#f7c948"
    },
    {
        id: "neon",
        name: "Neón",
        description: "Rosa y cian eléctricos sobre negro azulado.",
        bg: "#0b0b12",
        surface: "#12121e",
        elevated: "#1c1c30",
        accent: "#ff2fb9",
        accent2: "#00e5ff",
        text: "#f6f3ff",
        muted: "#a79fc9",
        danger: "#ff4d6d",
        success: "#3df5a3",
        warning: "#ffe066"
    },
    {
        id: "bosque",
        name: "Bosque",
        description: "Verdes apagados y musgo.",
        bg: "#101a14",
        surface: "#15231b",
        elevated: "#1e3025",
        accent: "#58c98a",
        accent2: "#a5d66f",
        text: "#e4f1e8",
        muted: "#93ab9c",
        danger: "#f07167",
        success: "#7bd389",
        warning: "#e8c547"
    },
    {
        id: "atardecer",
        name: "Atardecer",
        description: "Naranjas cálidos y malva.",
        bg: "#1b121a",
        surface: "#271720",
        elevated: "#36212e",
        accent: "#ff7a59",
        accent2: "#ffb86b",
        text: "#fdece4",
        muted: "#c7a79c",
        danger: "#ff5d73",
        success: "#7ed957",
        warning: "#ffd166"
    },
    {
        id: "lavanda",
        name: "Lavanda",
        description: "Violetas suaves y rosa empolvado.",
        bg: "#15111f",
        surface: "#1d172b",
        elevated: "#2a2140",
        accent: "#b794f6",
        accent2: "#f6a5d8",
        text: "#f0eaff",
        muted: "#aca0c6",
        danger: "#ff6b8b",
        success: "#6ee7b7",
        warning: "#fde68a"
    },
    {
        id: "carmesi",
        name: "Carmesí",
        description: "Rojos intensos con contraste coral.",
        bg: "#180f12",
        surface: "#231419",
        elevated: "#321b23",
        accent: "#e63950",
        accent2: "#ff8a5b",
        text: "#fbe9ec",
        muted: "#c4a0a8",
        danger: "#ff4757",
        success: "#5cd68d",
        warning: "#ffd166"
    },
    {
        id: "oceano",
        name: "Océano",
        description: "Azules marinos con turquesa.",
        bg: "#0c151c",
        surface: "#11212c",
        elevated: "#193242",
        accent: "#38bdf8",
        accent2: "#34d399",
        text: "#e6f4fb",
        muted: "#90a9b8",
        danger: "#fb7185",
        success: "#4ade80",
        warning: "#fbbf24"
    },
    {
        id: "oscuridad",
        name: "Oscuridad",
        description: "Negro AMOLED y acentos claros.",
        bg: "#000000",
        surface: "#0a0a0d",
        elevated: "#141419",
        accent: "#e0e0ff",
        accent2: "#8a8aff",
        text: "#f2f2f5",
        muted: "#9c9ca8",
        danger: "#ff5c6c",
        success: "#5ee49a",
        warning: "#ffd166"
    }
];

export const CUSTOM_PRESET_ID = "personalizado";

export function getColorPreset(id: unknown): ColorPalette | null {
    if (id === ORIGINAL_PALETTE.id) return ORIGINAL_PALETTE;
    return COLOR_PRESETS.find(preset => preset.id === id) ?? null;
}

export const COLOR_FIELDS = [
    { prop: "bg", key: "uiBackgroundColor", label: "Fondo" },
    { prop: "surface", key: "uiSurfaceColor", label: "Superficie" },
    { prop: "elevated", key: "uiElevatedColor", label: "Elevado" },
    { prop: "accent", key: "uiAccentColor", label: "Acento" },
    { prop: "accent2", key: "uiAccentSecondaryColor", label: "Acento secundario" },
    { prop: "text", key: "uiTextColor", label: "Texto" },
    { prop: "muted", key: "uiMutedTextColor", label: "Texto apagado" },
    { prop: "danger", key: "uiDangerColor", label: "Peligro" },
    { prop: "success", key: "uiSuccessColor", label: "Éxito" },
    { prop: "warning", key: "uiWarningColor", label: "Aviso" }
] as const;

export type ColorFieldKey = typeof COLOR_FIELDS[number]["key"];

export interface IconTemplate {
    id: string;
    name: string;
    svg?: string;
}

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`;

export const ICON_TEMPLATES: IconTemplate[] = [
    { id: "original", name: "Original" },
    {
        id: "corazon",
        name: "Corazón",
        svg: svg('<path fill="#000" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>')
    },
    {
        id: "estrella",
        name: "Estrella",
        svg: svg('<path fill="#000" d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>')
    },
    {
        id: "luna",
        name: "Luna",
        svg: svg('<path fill="#000" d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z"/>')
    },
    {
        id: "rayo",
        name: "Rayo",
        svg: svg('<path fill="#000" d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/>')
    },
    {
        id: "corona",
        name: "Corona",
        svg: svg('<path fill="#000" d="M2 7l5 4 5-8 5 8 5-4-2 10H4L2 7zm1 11h18v2H3v-2z"/>')
    },
    {
        id: "gato",
        name: "Gato",
        svg: svg('<path fill="#000" fill-rule="evenodd" clip-rule="evenodd" d="M4 3l4.5 3.6C9.6 6.2 10.8 6 12 6s2.4.2 3.5.6L20 3v9c0 4.4-3.6 8-8 8s-8-3.6-8-8V3zm5 7.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>')
    },
    {
        id: "fantasma",
        name: "Fantasma",
        svg: svg('<path fill="#000" fill-rule="evenodd" clip-rule="evenodd" d="M12 2a7 7 0 0 0-7 7v12l2.5-2 2.5 2 2-2 2 2 2.5-2 2.5 2V9a7 7 0 0 0-7-7zM9.5 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm5 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/>')
    },
    {
        id: "cohete",
        name: "Cohete",
        svg: svg('<path fill="#000" fill-rule="evenodd" clip-rule="evenodd" d="M12 2c3.5 1.5 6 5 6 9l-2.5 2.5h-7L6 11c0-4 2.5-7.5 6-9zm0 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8.5 15 7 21l4-2 1-4H8.5zm7 0L17 21l-4-2-1-4h3.5z"/>')
    },
    {
        id: "calavera",
        name: "Calavera",
        svg: svg('<path fill="#000" fill-rule="evenodd" clip-rule="evenodd" d="M12 2C7 2 3 5.8 3 10.7c0 2.9 1.5 5 3.8 6.4V21h2v-3h1.5v3h3.4v-3H15v3h2v-3.9c2.3-1.4 3.8-3.5 3.8-6.4C21 5.8 17 2 12 2zM9 10a1.7 1.7 0 1 0 0 3.4A1.7 1.7 0 0 0 9 10zm6 0a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z"/>')
    },
    { id: "personalizado", name: "Imagen propia" }
];

export function getIconTemplate(id: unknown): IconTemplate {
    return ICON_TEMPLATES.find(template => template.id === id) ?? ICON_TEMPLATES[0];
}

export const ICON_ANIMATIONS = [
    { id: "none", name: "Sin animación" },
    { id: "pulse", name: "Pulso" },
    { id: "float", name: "Flotar" },
    { id: "wiggle", name: "Vaivén" },
    { id: "bounce", name: "Rebote" },
    { id: "spin", name: "Girar" }
] as const;

export function getIconAnimation(id: unknown): string {
    return ICON_ANIMATIONS.some(animation => animation.id === id) ? String(id) : "none";
}

export const EMOJI_POSITIONS = [
    { id: "top-left", name: "Arriba izquierda" },
    { id: "top-right", name: "Arriba derecha" },
    { id: "top-center", name: "Arriba centro" },
    { id: "bottom-left", name: "Abajo izquierda" },
    { id: "bottom-right", name: "Abajo derecha" },
    { id: "center", name: "Centro" }
] as const;

export function getEmojiPosition(id: unknown): string {
    return EMOJI_POSITIONS.some(position => position.id === id) ? String(id) : "top-right";
}

export function svgToDataUri(source: string): string {
    return `data:image/svg+xml,${encodeURIComponent(source)}`;
}
