/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { settings } from "../../settings";
import { asFiniteNumber, getApplicationId, getQuestTitle, getTaskConfig, getTaskProgress, isRecord } from "./quests";
import type { Quest } from "./types";

export type JoinOperator = "and" | "or";

export interface TaskInfo {
    name: string;
    label: string;
    target: number;
    progress: number;
    completed: boolean;
    supported: boolean;
    note: string | null;
    applicationId: string | null;
}

export interface QuestPlan {
    tasks: TaskInfo[];
    /** Tareas que el usuario puede intentar completar, en orden de prioridad. */
    runnableTasks: TaskInfo[];
    satisfied: boolean;
    blockedReason: string | null;
}

export interface QuestPlanOverrides {
    /** Progreso local opcional (por ejemplo, devuelto por un heartbeat directo). */
    progress?: (taskName: string, storedProgress: number) => number;
    /** Tareas completadas localmente aunque QuestStore aún no se haya actualizado. */
    completed?: (taskName: string) => boolean;
}

export const TASK_LABELS: Record<string, string> = {
    WATCH_VIDEO: "Ver vídeo",
    WATCH_VIDEO_ON_MOBILE: "Ver vídeo en móvil",
    PLAY_ON_DESKTOP: "Jugar en PC",
    PLAY_ON_DESKTOP_V2: "Jugar en PC (V2)",
    STREAM_ON_DESKTOP: "Transmitir en PC",
    PLAY_ACTIVITY: "Jugar actividad",
    PLAY_ON_XBOX: "Jugar en Xbox",
    PLAY_ON_PLAYSTATION: "Jugar en PlayStation",
    ACHIEVEMENT_IN_GAME: "Logro en juego",
    ACHIEVEMENT_IN_ACTIVITY: "Logro en actividad"
};

export const SUPPORTED_TASKS = new Set(Object.keys(TASK_LABELS));

const NEEDS_APPLICATION = new Set([
    "PLAY_ON_DESKTOP",
    "PLAY_ON_DESKTOP_V2",
    "STREAM_ON_DESKTOP",
    "ACHIEVEMENT_IN_ACTIVITY",
    "ACHIEVEMENT_IN_GAME"
]);

const DESKTOP_ONLY_TASKS = new Set([
    "PLAY_ON_DESKTOP",
    "PLAY_ON_DESKTOP_V2",
    "STREAM_ON_DESKTOP",
    "PLAY_ON_XBOX",
    "PLAY_ON_PLAYSTATION",
    "ACHIEVEMENT_IN_ACTIVITY",
    "ACHIEVEMENT_IN_GAME"
]);

export const DEFAULT_TASK_ORDER = [
    "PLAY_ON_DESKTOP",
    "PLAY_ON_DESKTOP_V2",
    "PLAY_ACTIVITY",
    "WATCH_VIDEO",
    "WATCH_VIDEO_ON_MOBILE",
    "STREAM_ON_DESKTOP",
    "ACHIEVEMENT_IN_ACTIVITY",
    "PLAY_ON_XBOX",
    "PLAY_ON_PLAYSTATION",
    "ACHIEVEMENT_IN_GAME"
];

const TASK_NOTES: Record<string, string> = {
    PLAY_ON_DESKTOP: "Estrategia configurable: heartbeat directo por API (cualquier plataforma y juego) o simulación local; el modo automático combina ambos.",
    PLAY_ON_DESKTOP_V2: "Usa la misma estrategia configurable que PLAY_ON_DESKTOP con el identificador de aplicación de la tarea.",
    PLAY_ACTIVITY: "Envía heartbeats de actividad con una clave de voz o la aplicación de la misión, sin abrir el juego.",
    WATCH_VIDEO: "Se envía el progreso del vídeo en tiempo real, sin reproducirlo.",
    WATCH_VIDEO_ON_MOBILE: "Se envía el progreso del vídeo en tiempo real sin usar el móvil.",
    STREAM_ON_DESKTOP: "Intenta heartbeat directo con clave de voz; si falla o no acredita progreso, el modo automático usa la simulación local con Go Live y un espectador.",
    PLAY_ON_XBOX: "Intenta heartbeat directo o seguimiento de consola; Discord puede exigir una cuenta de Xbox vinculada y en línea.",
    PLAY_ON_PLAYSTATION: "Intenta heartbeat directo o seguimiento de consola; Discord puede exigir una cuenta de PlayStation vinculada y en línea.",
    ACHIEVEMENT_IN_ACTIVITY: "Intenta heartbeat directo; si se habilita el bypass OAuth, completa el logro mediante el backend Discord Says.",
    ACHIEVEMENT_IN_GAME: "Intenta heartbeat directo; si Discord exige el logro real dentro del juego vinculado, no se puede falsear."
};

const UNKNOWN_TASK_NOTE = "Tipo de tarea desconocido: se intentará completar mediante heartbeat directo por API con la aplicación de la misión.";

export function normalizeJoinOperator(value: unknown): JoinOperator {
    return typeof value === "string" && value.toLowerCase() === "and" ? "and" : "or";
}

export function getTaskLabel(name: string): string {
    return TASK_LABELS[name] ?? name;
}

export function isDurationTask(name: string): boolean {
    return !name.startsWith("ACHIEVEMENT_");
}

export function isDesktopOnlyTask(name: string): boolean {
    return DESKTOP_ONLY_TASKS.has(name);
}

export function getTaskNote(name: string): string | null {
    return TASK_NOTES[name] ?? UNKNOWN_TASK_NOTE;
}

export function getConfiguredTaskOrder(): string[] {
    const raw = settings.store.taskOrder;
    if (typeof raw !== "string" || !raw.trim()) return DEFAULT_TASK_ORDER;

    const parsed = raw
        .split(",")
        .map(entry => entry.trim().toUpperCase())
        .filter(Boolean);
    return parsed.length > 0 ? [...new Set(parsed)] : DEFAULT_TASK_ORDER;
}

function priorityOf(name: string, order: string[]): number {
    const index = order.indexOf(name);
    return index === -1 ? order.length : index;
}

function sortByPriority(tasks: TaskInfo[], order: string[]): TaskInfo[] {
    return [...tasks].sort((a, b) => priorityOf(a.name, order) - priorityOf(b.name, order) || a.name.localeCompare(b.name));
}

export function buildQuestPlan(quest: Quest, overrides?: QuestPlanOverrides): QuestPlan {
    const taskConfig = getTaskConfig(quest);
    const rawTasks = taskConfig?.tasks;

    if (!isRecord(rawTasks)) {
        return {
            tasks: [],
            runnableTasks: [],
            satisfied: false,
            blockedReason: "Esta misión no tiene una configuración de tareas reconocible."
        };
    }

    const tasks: TaskInfo[] = [];
    const allowAnyPlatform = settings.store.attemptOnAnyPlatform !== false;
    const platformBlocked = !IS_DISCORD_DESKTOP && !allowAnyPlatform;

    for (const [rawName, rawTask] of Object.entries(rawTasks)) {
        if (!isRecord(rawTask)) continue;

        const target = asFiniteNumber(rawTask.target);
        if (target === null || target <= 0) continue;

        const name = rawName;
        const label = getTaskLabel(name);
        const storedProgress = getTaskProgress(quest, name);
        const localProgress = overrides?.progress?.(name, storedProgress) ?? storedProgress;
        const progress = Math.min(target, Math.max(storedProgress, localProgress));
        const completed = Boolean(overrides?.completed?.(name)) || progress >= target;
        const applicationId = getApplicationId(quest, name);
        const missingApplication = NEEDS_APPLICATION.has(name) && !applicationId;
        const blockedOnPlatform = platformBlocked && isDesktopOnlyTask(name);
        const supported = !missingApplication && !blockedOnPlatform;
        const note = missingApplication
            ? "La misión no indica la aplicación necesaria para esta tarea."
            : blockedOnPlatform
                ? "Esta tarea requiere la app de escritorio y «Intentar tareas de escritorio en cualquier plataforma» está desactivado."
                : getTaskNote(name);

        tasks.push({
            name,
            label,
            target,
            progress,
            completed,
            supported,
            note,
            applicationId
        });
    }

    if (tasks.length === 0) {
        return {
            tasks: [],
            runnableTasks: [],
            satisfied: false,
            blockedReason: "Esta misión no contiene tareas con un objetivo válido."
        };
    }

    const joinOperator = normalizeJoinOperator(taskConfig?.joinOperator ?? taskConfig?.join_operator);
    const satisfied = joinOperator === "and"
        ? tasks.every(task => task.completed)
        : tasks.some(task => task.completed);

    if (satisfied) {
        return {
            tasks,
            runnableTasks: [],
            satisfied: true,
            blockedReason: null
        };
    }

    const order = getConfiguredTaskOrder();
    const incomplete = tasks.filter(task => !task.completed);

    if (joinOperator === "and") {
        const unsupported = incomplete.filter(task => !task.supported);
        if (unsupported.length > 0) {
            const labels = unsupported.map(task => task.label).join(", ");
            return {
                tasks,
                runnableTasks: [],
                satisfied: false,
                blockedReason: `La misión exige completar todas sus tareas y estas no se pueden intentar: ${labels}.`
            };
        }

        return {
            tasks,
            runnableTasks: sortByPriority(incomplete, order),
            satisfied: false,
            blockedReason: null
        };
    }

    const runnable = sortByPriority(incomplete.filter(task => task.supported), order);
    if (runnable.length === 0) {
        const labels = incomplete.map(task => task.label).join(", ");
        return {
            tasks,
            runnableTasks: [],
            satisfied: false,
            blockedReason: `No hay tareas ejecutables para esta misión (${labels}).`
        };
    }

    return {
        tasks,
        runnableTasks: runnable,
        satisfied: false,
        blockedReason: null
    };
}

export function getPlanSummary(quest: Quest): string {
    const plan = buildQuestPlan(quest);
    if (plan.tasks.length === 0) return getQuestTitle(quest);
    return plan.tasks.map(task => task.label).join(" · ");
}
