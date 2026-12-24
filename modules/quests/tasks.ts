/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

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
    /** Tareas que el usuario puede completar manualmente, en orden de ejecución. */
    runnableTasks: TaskInfo[];
    satisfied: boolean;
    blockedReason: string | null;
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

export const SUPPORTED_TASKS = new Set([
    "WATCH_VIDEO",
    "WATCH_VIDEO_ON_MOBILE",
    "PLAY_ON_DESKTOP",
    "STREAM_ON_DESKTOP",
    "PLAY_ACTIVITY",
    "PLAY_ON_XBOX",
    "PLAY_ON_PLAYSTATION"
]);

const NEEDS_APPLICATION = new Set(["PLAY_ON_DESKTOP", "STREAM_ON_DESKTOP"]);

const TASK_PRIORITY = [
    "PLAY_ON_DESKTOP",
    "PLAY_ACTIVITY",
    "WATCH_VIDEO",
    "WATCH_VIDEO_ON_MOBILE",
    "STREAM_ON_DESKTOP",
    "PLAY_ON_XBOX",
    "PLAY_ON_PLAYSTATION"
];

const TASK_NOTES: Record<string, string> = {
    PLAY_ON_DESKTOP: "Se simula el juego en segundo plano; no hace falta instalarlo ni abrirlo.",
    PLAY_ACTIVITY: "Se envían heartbeats de actividad sin abrir el juego.",
    WATCH_VIDEO: "Se envía el progreso del vídeo en tiempo real, sin reproducirlo.",
    WATCH_VIDEO_ON_MOBILE: "Se envía el progreso del vídeo en tiempo real sin usar el móvil.",
    STREAM_ON_DESKTOP: "Requiere iniciar una transmisión en un canal de voz con al menos un espectador.",
    PLAY_ON_XBOX: "Requiere una cuenta de Xbox vinculada y en línea jugando al juego; Discord no permite simularlo desde PC.",
    PLAY_ON_PLAYSTATION: "Requiere una cuenta de PlayStation vinculada y en línea jugando al juego; Discord no permite simularlo desde PC."
};

export function normalizeJoinOperator(value: unknown): JoinOperator {
    return typeof value === "string" && value.toLowerCase() === "and" ? "and" : "or";
}

export function getTaskLabel(name: string): string {
    return TASK_LABELS[name] ?? name;
}

export function isDurationTask(name: string): boolean {
    return !name.startsWith("ACHIEVEMENT_");
}

export function getTaskNote(name: string): string | null {
    return TASK_NOTES[name] ?? null;
}

function priorityOf(name: string): number {
    const index = TASK_PRIORITY.indexOf(name);
    return index === -1 ? TASK_PRIORITY.length : index;
}

function sortByPriority(tasks: TaskInfo[]): TaskInfo[] {
    return [...tasks].sort((a, b) => priorityOf(a.name) - priorityOf(b.name) || a.name.localeCompare(b.name));
}

export function buildQuestPlan(quest: Quest): QuestPlan {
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

    for (const [rawName, rawTask] of Object.entries(rawTasks)) {
        if (!isRecord(rawTask)) continue;

        const target = asFiniteNumber(rawTask.target);
        if (target === null || target <= 0) continue;

        const name = rawName;
        const label = getTaskLabel(name);
        const progress = Math.min(target, getTaskProgress(quest, name));
        const completed = progress >= target;
        const supportedBase = SUPPORTED_TASKS.has(name);
        const applicationId = NEEDS_APPLICATION.has(name) ? getApplicationId(quest, name) : null;
        const missingApplication = NEEDS_APPLICATION.has(name) && !applicationId;
        const supported = supportedBase && !missingApplication;
        const note = missingApplication
            ? "La misión no indica la aplicación que hay que simular."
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

    const incomplete = tasks.filter(task => !task.completed);

    if (joinOperator === "and") {
        const unsupported = incomplete.filter(task => !task.supported);
        if (unsupported.length > 0) {
            const labels = unsupported.map(task => task.label).join(", ");
            return {
                tasks,
                runnableTasks: [],
                satisfied: false,
                blockedReason: `La misión exige completar todas sus tareas y estas no son compatibles: ${labels}.`
            };
        }

        return {
            tasks,
            runnableTasks: sortByPriority(incomplete),
            satisfied: false,
            blockedReason: null
        };
    }

    const runnable = sortByPriority(incomplete.filter(task => task.supported));
    if (runnable.length === 0) {
        const labels = incomplete.map(task => task.label).join(", ");
        return {
            tasks,
            runnableTasks: [],
            satisfied: false,
            blockedReason: `No hay tareas compatibles para completar esta misión (${labels}).`
        };
    }

    return {
        tasks,
        runnableTasks: [runnable[0]],
        satisfied: false,
        blockedReason: null
    };
}

export function getPlanSummary(quest: Quest): string {
    const plan = buildQuestPlan(quest);
    if (plan.tasks.length === 0) return getQuestTitle(quest);
    return plan.tasks.map(task => task.label).join(" · ");
}
