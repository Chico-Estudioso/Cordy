/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

type Listener = () => void;
type SettingListener = (value: unknown) => void;

const listeners = new Set<Listener>();
const settingListeners = new Map<string, Set<SettingListener>>();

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

export function onSettingChange(key: string, listener: SettingListener): () => void {
    let set = settingListeners.get(key);
    if (!set) {
        set = new Set();
        settingListeners.set(key, set);
    }
    set.add(listener);
    return () => {
        set!.delete(listener);
        if (set!.size === 0) settingListeners.delete(key);
    };
}

export function notifySettingChange(key: string, value: unknown): void {
    if (key.startsWith("enable")) notifyModuleSettingsChange();
    const set = settingListeners.get(key);
    if (!set) return;
    for (const listener of [...set]) {
        try {
            listener(value);
        } catch { }
    }
}
