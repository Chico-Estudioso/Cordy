/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: capas decorativas que se pintan sobre el icono de inicio.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { EMOJI_POSITIONS, getEmojiPosition } from "./presets";

export interface OverlayDefinition {
    key: string;
    id: string;
    name: string;
    html: string;
}

const svg = (attrs: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

export const OVERLAY_DEFINITIONS: OverlayDefinition[] = [
    {
        key: "iconOverlayCrown",
        id: "crown",
        name: "Corona",
        html: svg('viewBox="0 0 24 24"', '<path d="M2 7l5 4 5-8 5 8 5-4-2 10H4L2 7zm1 11h18v2H3v-2z" fill="#ffd45e" stroke="#9a6500" stroke-width="0.8" stroke-linejoin="round"/>')
    },
    {
        key: "iconOverlayCatEars",
        id: "cat-ears",
        name: "Orejas de gato",
        html: svg('viewBox="0 0 32 14"', '<path d="M2 13 5 1l9 8h4l9-8 3 12H2z" fill="#ffc078" stroke="#9a5b17" stroke-width="0.8" stroke-linejoin="round"/>')
    },
    {
        key: "iconOverlayHalo",
        id: "halo",
        name: "Aureola",
        html: svg('viewBox="0 0 24 8"', '<ellipse cx="12" cy="4" rx="10" ry="2.6" fill="none" stroke="#ffe066" stroke-width="1.8"/>')
    },
    {
        key: "iconOverlayGlasses",
        id: "glasses",
        name: "Gafas",
        html: svg('viewBox="0 0 32 14"', '<path d="M1 4h30" stroke="#111" stroke-width="2"/><rect x="2" y="3" width="11" height="8" rx="2" fill="#151515"/><rect x="19" y="3" width="11" height="8" rx="2" fill="#151515"/><path d="M5 6h5" stroke="rgba(255,255,255,.55)" stroke-width="1.4" stroke-linecap="round"/>')
    },
    {
        key: "iconOverlayBlush",
        id: "blush",
        name: "Mejillas",
        html: svg('viewBox="0 0 28 8"', '<ellipse cx="5" cy="4" rx="4.5" ry="2.4" fill="#ff7aa2" opacity=".7"/><ellipse cx="23" cy="4" rx="4.5" ry="2.4" fill="#ff7aa2" opacity=".7"/>')
    },
    {
        key: "iconOverlaySparkles",
        id: "sparkles",
        name: "Destellos",
        html: svg('viewBox="0 0 12 12" class="cordy-spark-1"', '<path d="M6 0l1.5 4.5L12 6 7.5 7.5 6 12 4.5 7.5 0 6l4.5-1.5L6 0z" fill="#fff6a5"/>')
            + svg('viewBox="0 0 12 12" class="cordy-spark-2"', '<path d="M6 0l1.5 4.5L12 6 7.5 7.5 6 12 4.5 7.5 0 6l4.5-1.5L6 0z" fill="#ffffff"/>')
            + svg('viewBox="0 0 12 12" class="cordy-spark-3"', '<path d="M6 0l1.5 4.5L12 6 7.5 7.5 6 12 4.5 7.5 0 6l4.5-1.5L6 0z" fill="#bde0fe"/>')
    }
];

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getEmoji(store: Record<string, any>): string {
    const raw = typeof store.iconOverlayEmoji === "string" ? store.iconOverlayEmoji.trim() : "";
    return raw.slice(0, 12);
}

export interface OverlayState {
    active: boolean;
    signature: string;
    opacity: number;
    markup: string;
}

export function getOverlayState(store: Record<string, any>): OverlayState {
    const activeOverlays = OVERLAY_DEFINITIONS.filter(overlay => store[overlay.key] === true);
    const emoji = getEmoji(store);
    const position = getEmojiPosition(store.iconOverlayEmojiPosition);
    const rawOpacity = Number(store.iconOverlayOpacity ?? 100);
    const opacity = Number.isFinite(rawOpacity) ? Math.min(1, Math.max(0.1, rawOpacity / 100)) : 1;
    const parts: string[] = [];

    for (const overlay of activeOverlays) {
        parts.push(`<span class="cordy-icon-ov cordy-icon-ov-${overlay.id}">${overlay.html}</span>`);
    }

    if (emoji) {
        parts.push(`<span class="cordy-icon-ov cordy-icon-ov-emoji" data-position="${escapeHtml(position)}">${escapeHtml(emoji)}</span>`);
    }

    const active = parts.length > 0;
    const signature = active
        ? `${activeOverlays.map(overlay => overlay.id).join(",")}|${emoji}|${position}`
        : "none";

    return {
        active,
        signature,
        opacity,
        markup: parts.join("")
    };
}

export function isEmojiPosition(id: string): boolean {
    return EMOJI_POSITIONS.some(position => position.id === id);
}
