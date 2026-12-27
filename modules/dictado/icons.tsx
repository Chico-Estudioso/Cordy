/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: iconos del botón del chat y del panel.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IconComponent } from "@utils/types";

interface DictadoIconProps {
    height?: number | string;
    width?: number | string;
    className?: string;
}

export const DictadoMicIcon: IconComponent = ({ height = 20, width = 20, className }: DictadoIconProps) => (
    <svg width={width} height={height} className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path
            fill="currentColor"
            d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5.3-3a5.3 5.3 0 0 1-10.6 0H5a7 7 0 0 0 6 6.92V21H8v2h8v-2h-3v-3.08A7 7 0 0 0 19 11h-1.7Z"
        />
    </svg>
);

export function DictadoStopIcon({ height = 20, width = 20, className }: DictadoIconProps) {
    return (
        <svg width={width} height={height} className={className} viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
        </svg>
    );
}

export function DictadoSpinnerIcon({ height = 20, width = 20, className }: DictadoIconProps) {
    return (
        <svg width={width} height={height} className={className} viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
            <path
                d="M12 4a8 8 0 0 1 8 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
            />
        </svg>
    );
}
