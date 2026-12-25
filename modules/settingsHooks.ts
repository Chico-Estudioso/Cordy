/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

type Listener = () => void;

const listeners = new Set<Listener>();

export function onModuleSettingsChange(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function notifyModuleSettingsChange(): void {
    for (const listener of [...listeners]) {
        try {
            listener();
        } catch { }
    }
}
