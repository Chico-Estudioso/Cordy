/*
 * Cordy, una suite de add-ons para Vencord
 * Interruptor accesible y estilizado del panel de Cordy.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { MouseEvent } from "react";

export interface CordySwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    disabled?: boolean;
    size?: "sm" | "md" | "lg";
}

export function CordySwitch({ checked, onChange, label, disabled, size = "md" }: CordySwitchProps) {
    function handleClick(event: MouseEvent<HTMLButtonElement>) {
        event.stopPropagation();
        if (disabled) return;
        onChange(!checked);
    }

    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            title={label}
            disabled={disabled}
            data-checked={checked}
            data-size={size}
            className="cordy-switch"
            onClick={handleClick}
        >
            <span className="cordy-switch-track">
                <span className="cordy-switch-thumb" />
            </span>
        </button>
    );
}
