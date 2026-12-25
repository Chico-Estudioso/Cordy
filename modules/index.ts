/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { isPluginEnabled } from "@api/PluginManager";
import { Logger } from "@utils/Logger";

import { deviceIndicatorModule } from "./deviceIndicator";
import { questsModule } from "./quests";
import { onModuleSettingsChange } from "./settingsHooks";
import type { CompatibilitySeverity, CordyModule, ModuleConflict } from "./types";

const logger = new Logger("Cordy.Modules");

/**
 * Registro de módulos/add-ons de Cordy.
 * Añade aquí cada nuevo módulo para que aparezca como pestaña en la suite.
 */
export const modules: CordyModule[] = [
    questsModule,
    deviceIndicatorModule
];

const runningModules = new Set<string>();
let modulesStarted = false;

export function isModuleEnabled(module: CordyModule): boolean {
    return module.isEnabled ? module.isEnabled() : true;
}

export function isModuleRunning(moduleId: string): boolean {
    return runningModules.has(moduleId);
}

function startModule(module: CordyModule): void {
    if (runningModules.has(module.id)) return;
    try {
        module.start?.();
        runningModules.add(module.id);
    } catch (error) {
        logger.error(`No se pudo iniciar el módulo "${module.id}"`, error);
    }
}

function stopModule(module: CordyModule): void {
    if (!runningModules.has(module.id)) return;
    try {
        module.stop?.();
    } catch (error) {
        logger.error(`No se pudo detener el módulo "${module.id}"`, error);
    } finally {
        runningModules.delete(module.id);
    }
}

export function syncModules(): void {
    if (!modulesStarted) return;

    for (const module of modules) {
        if (isModuleEnabled(module)) {
            startModule(module);
        } else {
            stopModule(module);
        }
    }
}

onModuleSettingsChange(syncModules);

export function startModules(): void {
    modulesStarted = true;
    syncModules();
}

export function stopModules(): void {
    modulesStarted = false;
    for (const module of [...modules].reverse()) {
        stopModule(module);
    }
}

export interface ActiveConflict {
    moduleId: string;
    moduleName: string;
    plugin: string;
    severity: CompatibilitySeverity;
    reason: string;
    advice: string | null;
    moduleEnabled: boolean;
}

export function getActiveConflicts(): ActiveConflict[] {
    const conflicts: ActiveConflict[] = [];

    for (const module of modules) {
        for (const conflict of module.conflicts ?? []) {
            if (!isConflictActive(conflict)) continue;
            conflicts.push({
                moduleId: module.id,
                moduleName: module.name,
                plugin: conflict.plugin,
                severity: conflict.severity ?? "warning",
                reason: conflict.reason,
                advice: conflict.advice ?? null,
                moduleEnabled: isModuleEnabled(module)
            });
        }
    }

    return conflicts.sort((left, right) => severityRank(left.severity) - severityRank(right.severity));
}

function isConflictActive(conflict: ModuleConflict): boolean {
    try {
        if (!isPluginEnabled(conflict.plugin)) return false;
        return conflict.check ? conflict.check() : true;
    } catch {
        return false;
    }
}

function severityRank(severity: CompatibilitySeverity): number {
    if (severity === "danger") return 0;
    if (severity === "warning") return 1;
    return 2;
}

export type { CordyModule } from "./types";
