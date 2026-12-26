/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en _libKeybindRegistry de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { DefinedSettings } from "@utils/types";

/** Una entrada de atajo registrada. */
export interface RegisteredKeybind {
    /** ID único global: "pluginName.actionName" */
    id: string;
    /** Plugin al que pertenece este atajo */
    plugin: string;
    /** Nombre de la acción legible (p. ej., "Cerrar pestaña activa") */
    action: string;
    /** Combinación actual de teclas en formato e.code (p. ej., "ctrl+shift+KeyW") */
    keys: string;
    /** Valor predeterminado original para "Restablecer predeterminado" */
    defaultKeys: string;
    /** Si este atajo está activado actualmente */
    enabled: boolean;
    /** Estado de activación predeterminado declarado por el plugin */
    defaultEnabled: boolean;
    /** Manejador que se llama cuando se dispara el atajo */
    handler: (e: KeyboardEvent) => void;
    /** Cómo gestionar el foco en campos de texto */
    textInputBehavior: TextInputBehavior;
}

export type TextInputBehavior = "block" | "allow";

/** Tipo de manejador para atajos de capa de modificador (mantener modificador + pulsar dígito). */
export interface LayerHandler {
    type: "layer";
    handler: (e: KeyboardEvent, digit: number) => void;
}

/** Tipo de manejador para atajos de acorde en dos pasos. */
export interface ChordHandler {
    type: "chord";
    timeout: () => number;
    firstHandler: (e: KeyboardEvent, digit: number) => void;
    secondHandler: (e: KeyboardEvent, digit: number) => void;
    cancelOnEscape: boolean;
}

/** Resolución de conflicto por combinación (qué ID de atajo gana). */
export interface ConflictResolution {
    /** La combinación de teclas en conflicto */
    keys: string;
    /** El ID del atajo que debe ganar */
    winner: string;
}

/** Opciones pasadas a register(). */
export interface RegistrationOptions {
    /** Nombre del plugin (debe coincidir con el nombre de definePlugin) */
    plugin: string;
    /** Objeto de ajustes del plugin con los ajustes de respaldo keybind_<suffix> y keybind_<suffix>_enabled */
    settings?: DefinedSettings;
    /** Declaraciones de atajos. La clave es el sufijo de la acción (p. ej., "closeTab"). */
    keybinds: Record<string, KeybindDeclaration>;
}

/** Una declaración de atajo dentro de las opciones de registro. */
export interface KeybindDeclaration {
    /** Nombre de la acción legible */
    action: string;
    /** Combinación de teclas predeterminada en formato e.code */
    defaultKeys: string;
    /** Estado de activación predeterminado (predeterminado: true) */
    defaultEnabled?: boolean;
    /** Manejador — función simple, LayerHandler o ChordHandler */
    handler: ((e: KeyboardEvent) => void) | LayerHandler | ChordHandler;
    /** Comportamiento con campos de texto (predeterminado: "block") */
    textInputBehavior?: TextInputBehavior;
}

/** Forma de la API pública expuesta en window.__keybindRegistry. */
export interface KeybindRegistryAPI {
    register(opts: RegistrationOptions): void;
    unregister(plugin: string): void;
    getAll(): readonly RegisteredKeybind[];
    getConflicts(): Map<string, RegisteredKeybind[]>;
    resolve(keys: string, winnerId: string): void;
    updateKeys(id: string, newKeys: string): void;
    setEnabled(id: string, enabled: boolean): void;
    onModifierHold(fn: (mods: HeldModifiers) => void): () => void;
    onChange(fn: () => void): () => void;
}

export interface HeldModifiers {
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
    meta: boolean;
}
