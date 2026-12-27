/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: utilidades de color.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface RgbColor {
    r: number;
    g: number;
    b: number;
}

/** Convierte #rgb, #rrggbb o rrggbb en #rrggbb minúscula. Devuelve null si no es válido. */
export function normalizeHex(value: unknown): string | null {
    if (typeof value !== "string") return null;

    let hex = value.trim().toLowerCase();
    if (hex.startsWith("#")) hex = hex.slice(1);

    if (/^[0-9a-f]{3}$/.test(hex)) {
        hex = hex.split("").map(char => char + char).join("");
    }

    if (!/^[0-9a-f]{6}$/.test(hex)) return null;
    return `#${hex}`;
}

export function hexToRgb(value: string): RgbColor | null {
    const hex = normalizeHex(value);
    if (!hex) return null;

    return {
        r: Number.parseInt(hex.slice(1, 3), 16),
        g: Number.parseInt(hex.slice(3, 5), 16),
        b: Number.parseInt(hex.slice(5, 7), 16)
    };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
    const channel = (value: number) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, "0");
    return `#${channel(r)}${channel(g)}${channel(b)}`;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

/** Mezcla dos colores hexadecimales. weight 0 = a, weight 1 = b. */
export function mixColors(a: string, b: string, weight: number): string {
    const left = hexToRgb(a) ?? { r: 0, g: 0, b: 0 };
    const right = hexToRgb(b) ?? { r: 0, g: 0, b: 0 };
    const amount = clamp(weight, 0, 1);
    const invert = 1 - amount;

    return rgbToHex({
        r: left.r * invert + right.r * amount,
        g: left.g * invert + right.g * amount,
        b: left.b * invert + right.b * amount
    });
}

export function withAlpha(value: string, alpha: number): string {
    const rgb = hexToRgb(value) ?? { r: 0, g: 0, b: 0 };
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/** Luminancia relativa aproximada para decidir texto claro u oscuro. */
export function relativeLuminance(value: string): number {
    const rgb = hexToRgb(value) ?? { r: 0, g: 0, b: 0 };
    const channel = (component: number) => {
        const normalized = component / 255;
        return normalized <= 0.03928
            ? normalized / 12.92
            : ((normalized + 0.055) / 1.055) ** 2.4;
    };

    return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

export function contrastText(background: string): string {
    return relativeLuminance(background) > 0.45 ? "#111214" : "#ffffff";
}
