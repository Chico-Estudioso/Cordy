/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { ReactNode } from "react";

export type CompatibilitySeverity = "info" | "warning" | "danger";

export interface ModuleConflict {
    /** Nombre exacto del plugin de Vencord con el que puede haber solapamiento. */
    plugin: string;
    /** Explicación visible para el usuario. */
    reason: string;
    /** Nivel de aviso: informativo, advertencia o conflicto importante. */
    severity?: CompatibilitySeverity;
    /** Sugerencia para evitar el conflicto. */
    advice?: string;
    /** Comprobación adicional opcional; si devuelve false, el aviso no se muestra. */
    check?: () => boolean;
}

/**
 * Contrato que implementa cada add-on/módulo de Cordy.
 *
 * Para añadir una nueva add-on basta con crear una carpeta en `modules/`,
 * implementar este contrato y registrarla en `modules/index.ts`.
 */
export interface CordyModule {
    /** Identificador único y estable del módulo. */
    id: string;
    /** Nombre visible en la pestaña de la suite. */
    name: string;
    /** Descripción corta de lo que hace el módulo. */
    description: string;
    /** Ajuste booleano que controla si el módulo está activo. */
    settingKey?: string;
    /** Alternativa programática a `settingKey`. */
    isEnabled?: () => boolean;
    /** Plugins de Vencord con los que este módulo puede solaparse. */
    conflicts?: ModuleConflict[];
    /** Se ejecuta al activar el plugin Cordy o al habilitar el módulo. */
    start?(): void;
    /** Se ejecuta al desactivar el plugin Cordy o al deshabilitar el módulo. */
    stop?(): void;
    /** Contenido React que se muestra en la pestaña del módulo. */
    render(): ReactNode;
}
