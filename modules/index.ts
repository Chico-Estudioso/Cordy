/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";

import { questsModule } from "./quests";
import type { CordyModule } from "./types";

const logger = new Logger("Cordy.Modules");

/**
 * Registro de módulos/add-ons de Cordy.
 * Añade aquí cada nuevo módulo para que aparezca como pestaña en la suite.
 */
export const modules: CordyModule[] = [
    questsModule
];

export function startModules(): void {
    for (const module of modules) {
        try {
            module.start?.();
        } catch (error) {
            logger.error(`No se pudo iniciar el módulo "${module.id}"`, error);
        }
    }
}

export function stopModules(): void {
    for (const module of [...modules].reverse()) {
        try {
            module.stop?.();
        } catch (error) {
            logger.error(`No se pudo detener el módulo "${module.id}"`, error);
        }
    }
}

export type { CordyModule } from "./types";
