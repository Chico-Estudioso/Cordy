/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { ReactNode } from "react";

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
    /** Se ejecuta al activar el plugin Cordy. */
    start?(): void;
    /** Se ejecuta al desactivar el plugin Cordy. */
    stop?(): void;
    /** Contenido React que se muestra en la pestaña del módulo. */
    render(): ReactNode;
}
