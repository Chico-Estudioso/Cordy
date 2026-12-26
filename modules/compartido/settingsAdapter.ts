/*
 * Cordy, una suite de add-ons para Vencord
 * Adaptador de ajustes para las add-ons comunitarias integradas.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Settings, useSettings } from "@api/Settings";

import { onSettingChange } from "../settingsHooks";

const CORDY = "Cordy";

function cordyStore(): Record<string, any> {
    return (Settings.plugins as Record<string, any>)[CORDY] ?? {};
}

export function isCordySettingTrue(key: string): boolean {
    return cordyStore()[key] === true;
}

export function isCordySettingFalse(key: string): boolean {
    return cordyStore()[key] === false;
}

export function readCordySetting<T = unknown>(key: string): T {
    return cordyStore()[key] as T;
}

export function writeCordySetting(key: string, value: unknown): void {
    const store = (Settings.plugins as Record<string, any>)[CORDY];
    if (!store) return;
    store[key] = value;
}

/** Hook reactivo para saber si un módulo de Cordy está activado. */
export function useCordySetting<T = unknown>(key: string): T {
    useSettings([`plugins.${CORDY}.${key}`] as any);
    return readCordySetting<T>(key);
}

/** Hook reactivo para módulos: devuelve true mientras el ajuste esté activo. */
export function useCordyModuleActive(key: string): boolean {
    return useCordySetting<boolean>(key) === true;
}

type Mapping = Record<string, string>;

const syntheticDefs = new Map<string, any>();

function syntheticDef(key: string) {
    let cached = syntheticDefs.get(key);
    if (cached) return cached;
    let unsubscribe: (() => void) | undefined;
    let listener: ((value: unknown) => void) | undefined;
    cached = {
        type: 1,
        get onChange() {
            return listener;
        },
        set onChange(fn: ((value: unknown) => void) | undefined) {
            unsubscribe?.();
            listener = fn;
            unsubscribe = fn ? onSettingChange(key, fn) : undefined;
        }
    };
    syntheticDefs.set(key, cached);
    return cached;
}

/**
 * Crea un objeto con la misma forma que `definePluginSettings()` de Vencord,
 * pero respaldado por los ajustes del plugin Cordy. Permite portar add-ons
 * comunitarias sin duplicar ajustes ni registrar plugins adicionales.
 *
 * `mapping` traduce nombres locales usados por la add-on a las claves de
 * `settings.ts` de Cordy.
 */
export function createCordySettings(mapping: Mapping = {}) {
    const toRoot = (key: string) => mapping[key] ?? key;

    const store = new Proxy({} as Record<string, any>, {
        get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            if (prop === "toJSON") return () => ({ ...cordyStore() });
            return cordyStore()[toRoot(prop)];
        },
        set(_target, prop, value) {
            if (typeof prop !== "string") return false;
            writeCordySetting(toRoot(prop), value);
            return true;
        },
        has(_target, prop) {
            return typeof prop === "string" && toRoot(prop) in cordyStore();
        }
    });

    const def = new Proxy({} as Record<string, any>, {
        get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            const root = toRoot(prop);
            const synthetic = syntheticDef(root);
            const original = (Settings as any).plugins?.[CORDY]?.settings?.def?.[root];
            const base: Record<string, any> = original ? { ...original } : {};
            // Conserva el comportamiento original de onChange de Cordy y añade
            // los oyentes registrados a través del adaptador.
            Object.defineProperty(base, "onChange", {
                configurable: true,
                get() {
                    return synthetic.onChange;
                },
                set(fn: ((value: unknown) => void) | undefined) {
                    synthetic.onChange = fn;
                }
            });
            return base;
        }
    });

    const use = (names?: string[]) => {
        const paths = names && names.length > 0
            ? names.map(name => `plugins.${CORDY}.${toRoot(name)}`)
            : [`plugins.${CORDY}.*`];
        useSettings(paths as any);
        return store;
    };

    return {
        store,
        plain: store,
        get def() {
            return def;
        },
        pluginName: CORDY,
        use,
        withPrivateSettings<T extends object>() {
            return this as typeof this & { _private?: T; };
        }
    };
}

export type CordySettingsAdapter = ReturnType<typeof createCordySettings>;
