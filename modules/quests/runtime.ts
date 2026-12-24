/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import { ApplicationStreamingStore, FluxDispatcher, RunningGameStore } from "@webpack/common";

import { settings } from "../../settings";
import {
    claimQuestReward,
    enrollQuest,
    extractUserStatus,
    fetchPublicApplication,
    formatError,
    getResponseBody,
    isTerminalQuestError,
    sendHeartbeat,
    sendVideoProgress,
    startConsoleQuest,
    stopConsoleQuest
} from "./api";
import {
    asTimestamp,
    getApplicationId,
    getApplicationName,
    getConfigVersion,
    getProgressFromStatus,
    getQuestById,
    getQuestTitle,
    getTaskProgress,
    getUserStatus,
    isClaimed,
    isCompleted,
    isEnrolled,
    isQuestActive,
    isRecord,
    isStatusCompleted,
    resetQuestStoreCache
} from "./quests";
import { buildQuestPlan, type TaskInfo } from "./tasks";
import type { Quest } from "./types";

const logger = new Logger("Cordy.Quests");

type StopReason = "manual" | "shutdown" | "connection";
type Cleanup = () => void;

export interface ActiveJobInfo {
    questId: string;
    questTitle: string;
    taskName: string;
    taskLabel: string;
    phase: "enrolling" | "running" | "completed";
    progress: number;
    target: number;
    statusText: string;
    startedAt: number;
}

export interface QuestNotice {
    kind: "info" | "success" | "error";
    text: string;
    at: number;
}

interface QuestJob {
    questId: string;
    questTitle: string;
    controller: AbortController;
    cleanups: Cleanup[];
    cleaned: boolean;
    stopReason: StopReason | null;
}

class CancelledError extends Error {
    constructor() {
        super("Operación cancelada");
        this.name = "CancelledError";
    }
}

let activeJob: QuestJob | null = null;
let activeInfo: ActiveJobInfo | null = null;
const notices = new Map<string, QuestNotice>();
const listeners = new Set<() => void>();

function notify(): void {
    for (const listener of [...listeners]) {
        try {
            listener();
        } catch { }
    }
}

export function subscribeRuntime(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function getActiveJobInfo(): ActiveJobInfo | null {
    return activeInfo;
}

export function getNotice(questId: string): QuestNotice | undefined {
    return notices.get(questId);
}

function setNotice(questId: string, kind: QuestNotice["kind"], text: string): void {
    notices.set(questId, { kind, text, at: Date.now() });
    notify();
}

function updateInfo(patch: Partial<ActiveJobInfo>): void {
    if (!activeInfo) return;
    activeInfo = { ...activeInfo, ...patch };
    notify();
}

function updateProgress(job: QuestJob, progress: number, target?: number): void {
    if (!activeInfo || activeInfo.questId !== job.questId) return;

    const nextProgress = Math.max(0, progress);
    const nextTarget = target ?? activeInfo.target;
    if (activeInfo.progress === nextProgress && activeInfo.target === nextTarget) return;
    updateInfo({ progress: nextProgress, target: nextTarget });
}

function setStatus(job: QuestJob, statusText: string, phase?: ActiveJobInfo["phase"]): void {
    if (!activeInfo || activeInfo.questId !== job.questId) return;
    if (activeInfo.statusText === statusText && (!phase || activeInfo.phase === phase)) return;
    updateInfo({ statusText, phase: phase ?? activeInfo.phase });
}

function throwIfCancelled(job: QuestJob): void {
    if (job.controller.signal.aborted || activeJob !== job) throw new CancelledError();
}

function clampSetting(value: unknown, fallback: number, min: number, max: number): number {
    const numeric = typeof value === "number" && Number.isFinite(value) ? value : fallback;
    return Math.min(max, Math.max(min, numeric));
}

function actionDelayMs(): number {
    return clampSetting(Number(settings.store.actionDelay), 3, 0, 30) * 1000;
}

function jitterDelay(ms: number): number {
    if (!settings.store.jitter) return Math.max(0, Math.round(ms));
    const factor = 0.8 + Math.random() * 0.4;
    return Math.max(0, Math.round(ms * factor));
}

function sleep(ms: number, job: QuestJob): Promise<void> {
    const { signal } = job.controller;
    if (signal.aborted) return Promise.reject(new CancelledError());

    return new Promise((resolve, reject) => {
        const onAbort = () => {
            clearTimeout(timer);
            reject(new CancelledError());
        };
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, Math.max(1, ms));
        signal.addEventListener("abort", onAbort, { once: true });
    });
}

async function waitUntil(job: QuestJob, predicate: () => boolean, timeoutMs: number, pollMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        throwIfCancelled(job);
        if (predicate()) return true;
        await sleep(Math.min(pollMs, Math.max(1, deadline - Date.now())), job);
    }
    return predicate();
}

function cleanupJob(job: QuestJob): void {
    if (job.cleaned) return;
    job.cleaned = true;

    if (!job.controller.signal.aborted) job.controller.abort();

    for (const cleanup of job.cleanups.reverse()) {
        try {
            cleanup();
        } catch (error) {
            logger.error(`Error al limpiar la misión "${job.questTitle}": ${formatError(error)}`);
        }
    }
    job.cleanups = [];
}

function stopRuntime(reason: StopReason): void {
    const job = activeJob;
    if (job) {
        job.stopReason = reason;
        cleanupJob(job);
    }

    activeJob = null;
    activeInfo = null;
    notify();
}

export function stopQuestsModule(): void {
    stopRuntime("shutdown");
    resetQuestStoreCache();
}

function getTaskTimeoutMs(task: TaskInfo): number {
    const remaining = Math.max(0, task.target - task.progress);
    return Math.min(6 * 60 * 60 * 1000, Math.max(5 * 60 * 1000, remaining * 1000 + 10 * 60 * 1000));
}

function getQuestProgressFor(quest: Quest, taskName: string): number {
    return getTaskProgress(quest, taskName);
}

function getResponseProgress(response: unknown, quest: Quest, taskName: string): number | null {
    const status = extractUserStatus(response);
    if (!status) return null;
    return getProgressFromStatus(status, taskName, getConfigVersion(quest));
}

function getResponseCompleted(response: unknown): boolean {
    return isStatusCompleted(extractUserStatus(response));
}

async function completeVideoQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const title = getQuestTitle(quest);
    setStatus(job, `Enviando progreso de vídeo para "${title}"...`, "running");

    const target = task.target;
    let progress = Math.max(task.progress, getQuestProgressFor(quest, task.name));
    let submitted = progress;
    const startWall = Date.now();
    const startProgress = progress;
    const intervalSec = clampSetting(Number(settings.store.videoInterval), 10, 5, 60);
    const enrolledAt = asTimestamp(getUserStatus(quest)?.enrolledAt ?? getUserStatus(quest)?.enrolled_at)
        ?? Date.now() - progress * 1000;
    const deadline = Date.now() + getTaskTimeoutMs(task);
    let consecutiveErrors = 0;

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const current = getQuestById(quest.id);
        if (!current) throw new Error("La misión ya no está disponible.");
        if (isCompleted(current) || getQuestProgressFor(current, task.name) >= target) {
            updateProgress(job, target, target);
            return;
        }
        if (!isQuestActive(current)) throw new Error("La misión ha expirado o ya no está activa.");

        progress = Math.max(progress, getQuestProgressFor(current, task.name));
        updateProgress(job, progress, target);
        if (progress >= target) return;

        const elapsedSinceStart = (Date.now() - startWall) / 1000;
        const serverMax = Math.floor((Date.now() - enrolledAt) / 1000) + 15;
        const wanted = Math.min(
            target,
            Math.floor((startProgress + elapsedSinceStart) * 100) / 100,
            serverMax
        );

        if (wanted > submitted + 0.25) {
            try {
                const response = await sendVideoProgress(quest.id, wanted);
                throwIfCancelled(job);
                consecutiveErrors = 0;
                submitted = Math.max(submitted, wanted);

                const responseProgress = getResponseProgress(response, quest, task.name);
                const fresh = getQuestById(quest.id);
                const freshProgress = fresh ? getQuestProgressFor(fresh, task.name) : 0;
                progress = Math.max(progress, responseProgress ?? 0, freshProgress);

                if (getResponseCompleted(response) || progress >= target) {
                    updateProgress(job, target, target);
                    return;
                }
                updateProgress(job, progress, target);
            } catch (error) {
                if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
                consecutiveErrors++;
                logger.warn(`Error enviando progreso de vídeo para "${title}": ${formatError(error)}`);
                if (isTerminalQuestError(error)) {
                    throw new Error(`Discord rechazó el progreso del vídeo: ${formatError(error)}`);
                }
                if (consecutiveErrors >= 3) {
                    throw new Error(`No se pudo enviar el progreso del vídeo: ${formatError(error)}`);
                }
                await sleep(jitterDelay(5000), job);
                continue;
            }
        }

        const remainingSec = Math.max(0, target - Math.max(progress, submitted));
        const waitMs = Math.min(
            jitterDelay(intervalSec * 1000),
            Math.max(1000, remainingSec * 1000 + 500)
        );
        await sleep(waitMs, job);
    }

    throw new Error("Se agotó el tiempo de espera mientras se completaba la misión de vídeo.");
}

async function completePlayQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica qué aplicación hay que simular.");

    const application = await fetchPublicApplication(appId);
    throwIfCancelled(job);

    const appName = application?.name ?? getApplicationName(quest);
    const exeName = application?.executableName ?? `${(appName.replace(/[\\/:*?"<>|]/g, "").trim() || "DiscordQuest")}.exe`;
    const store = RunningGameStore as any;

    if (typeof store?.getRunningGames !== "function" || typeof store?.getGameForPID !== "function") {
        throw new Error("Discord no expone RunningGameStore; no se puede simular el juego en esta versión.");
    }

    const realGetRunningGames = store.getRunningGames;
    const realGetGameForPID = store.getGameForPID;
    const rawGames = realGetRunningGames.call(store);
    const realGames: any[] = Array.isArray(rawGames) ? rawGames : [];
    const alreadyRunning = realGames.some(game => isRecord(game) && game.id === appId);

    if (!alreadyRunning) {
        const pid = Math.floor(Math.random() * 28000) + 2000;
        const fakeGame = {
            cmdLine: `C:\\Program Files\\${appName}\\${exeName}`,
            exeName,
            exePath: `c:/program files/${appName.toLowerCase()}/${exeName.toLowerCase()}`,
            hidden: false,
            isLauncher: false,
            id: appId,
            name: appName,
            pid,
            pidPath: [pid],
            processName: appName,
            start: Date.now()
        };
        const fakeGames = [...realGames.filter(game => !isRecord(game) || game.id !== appId), fakeGame];
        const getRunningGames = () => fakeGames;
        const getGameForPID = (requestedPid: number) => requestedPid === pid
            ? fakeGame
            : realGetGameForPID.call(store, requestedPid);

        store.getRunningGames = getRunningGames;
        store.getGameForPID = getGameForPID;

        job.cleanups.push(() => {
            if (store.getRunningGames === getRunningGames) store.getRunningGames = realGetRunningGames;
            if (store.getGameForPID === getGameForPID) store.getGameForPID = realGetGameForPID;
            try {
                const restored = realGetRunningGames.call(store);
                FluxDispatcher.dispatch({
                    type: "RUNNING_GAMES_CHANGE",
                    removed: [fakeGame],
                    added: [],
                    games: Array.isArray(restored) ? restored : realGames
                });
            } catch (error) {
                logger.warn(`No se pudo restaurar RunningGameStore: ${formatError(error)}`);
            }
        });

        FluxDispatcher.dispatch({
            type: "RUNNING_GAMES_CHANGE",
            removed: [],
            added: [fakeGame],
            games: fakeGames
        });
    }

    setStatus(job, `Simulando "${appName}" en segundo plano...`, "running");
    let progress = task.progress;
    let lastProgressAt = Date.now();
    let warnedWaiting = false;
    const deadline = Date.now() + getTaskTimeoutMs(task);

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const current = getQuestById(quest.id);
        if (!current) throw new Error("La misión ya no está disponible.");
        if (isCompleted(current)) {
            updateProgress(job, task.target, task.target);
            return;
        }
        if (!isQuestActive(current)) throw new Error("La misión ha expirado o ya no está activa.");

        const currentProgress = Math.max(progress, getQuestProgressFor(current, task.name));
        if (currentProgress > progress) {
            progress = currentProgress;
            lastProgressAt = Date.now();
            warnedWaiting = false;
            updateProgress(job, progress, task.target);
        }

        if (progress >= task.target) return;

        if (!warnedWaiting && Date.now() - lastProgressAt > 75_000) {
            warnedWaiting = true;
            setStatus(job, `Esperando el heartbeat de Discord para "${appName}"...`, "running");
        }

        await sleep(3000, job);
    }

    throw new Error("Se agotó el tiempo de espera mientras se simulaba el juego en segundo plano.");
}

async function completeStreamQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica qué aplicación hay que transmitir.");

    const store = ApplicationStreamingStore as any;
    if (typeof store?.getStreamerActiveStreamMetadata !== "function") {
        throw new Error("Discord no expone ApplicationStreamingStore; no se puede simular la transmisión.");
    }

    const realGetMetadata = store.getStreamerActiveStreamMetadata;
    const pid = Math.floor(Math.random() * 28000) + 2000;
    const spoofedGetMetadata = () => ({ id: appId, pid, sourceName: null });
    store.getStreamerActiveStreamMetadata = spoofedGetMetadata;

    job.cleanups.push(() => {
        if (store.getStreamerActiveStreamMetadata === spoofedGetMetadata) {
            store.getStreamerActiveStreamMetadata = realGetMetadata;
        }
    });

    const appName = getApplicationName(quest);
    setStatus(
        job,
        `Simulando transmisión de "${appName}". Inicia una transmisión en un canal de voz con al menos un espectador.`,
        "running"
    );

    let progress = task.progress;
    const deadline = Date.now() + getTaskTimeoutMs(task);

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const current = getQuestById(quest.id);
        if (!current) throw new Error("La misión ya no está disponible.");
        if (isCompleted(current)) {
            updateProgress(job, task.target, task.target);
            return;
        }
        if (!isQuestActive(current)) throw new Error("La misión ha expirado o ya no está activa.");

        const currentProgress = Math.max(progress, getQuestProgressFor(current, task.name));
        if (currentProgress > progress) {
            progress = currentProgress;
            updateProgress(job, progress, task.target);
        }

        if (progress >= task.target) return;

        await sleep(3000, job);
    }

    throw new Error("Se agotó el tiempo de espera mientras se simulaba la transmisión.");
}

async function completeActivityQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const title = getQuestTitle(quest);
    const streamKey = `call:${quest.id}:1`;
    const intervalSec = clampSetting(Number(settings.store.heartbeatInterval), 20, 10, 60);
    const deadline = Date.now() + getTaskTimeoutMs(task);
    let failures = 0;

    setStatus(job, `Enviando heartbeats de actividad para "${title}"...`, "running");

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const before = getQuestById(quest.id);
        if (!before) throw new Error("La misión ya no está disponible.");
        if (!isQuestActive(before)) throw new Error("La misión ha expirado o ya no está activa.");

        let response: unknown;
        try {
            response = await sendHeartbeat(quest.id, { stream_key: streamKey, terminal: false });
        } catch (error) {
            if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();

            failures++;
            logger.warn(`Error en heartbeat de actividad para "${title}": ${formatError(error)}`);
            if (isTerminalQuestError(error)) {
                throw new Error(`Discord rechazó los heartbeats de actividad: ${formatError(error)}`);
            }
            if (failures >= 3) {
                throw new Error(`No se pudieron enviar los heartbeats de actividad: ${formatError(error)}`);
            }
            await sleep(jitterDelay(5000), job);
            continue;
        }

        throwIfCancelled(job);
        failures = 0;

        const current = getQuestById(quest.id);
        const responseProgress = getResponseProgress(response, quest, task.name);
        const storeProgress = current ? getQuestProgressFor(current, task.name) : 0;
        const progress = Math.max(task.progress, responseProgress ?? 0, storeProgress);
        updateProgress(job, progress, task.target);

        if (getResponseCompleted(response) || (current && isCompleted(current)) || progress >= task.target) {
            try {
                await sendHeartbeat(quest.id, { stream_key: streamKey, terminal: true });
            } catch (error) {
                logger.warn(`Falló el heartbeat final de "${title}": ${formatError(error)}`);
            }
            updateProgress(job, task.target, task.target);
            return;
        }

        await sleep(jitterDelay(intervalSec * 1000), job);
    }

    throw new Error("Se agotó el tiempo de espera mientras se completaba la misión de actividad.");
}

async function completeConsoleQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const title = getQuestTitle(quest);
    setStatus(job, `Iniciando seguimiento de consola para "${title}"...`, "running");

    let response: unknown;
    try {
        response = await startConsoleQuest(quest.id);
    } catch (error) {
        throw new Error(`Discord rechazó el inicio del seguimiento de consola: ${formatError(error)}`);
    }
    throwIfCancelled(job);

    const body = getResponseBody(response) ?? {};
    const hints: string[] = [];
    if (Array.isArray(body.error_hints)) {
        for (const hint of body.error_hints) {
            if (typeof hint === "string" && hint.trim()) hints.push(hint.trim());
        }
    }
    if (Array.isArray(body.error_hints_v2)) {
        for (const hint of body.error_hints_v2) {
            if (isRecord(hint) && typeof hint.message === "string" && hint.message.trim()) {
                hints.push(hint.message.trim());
            }
        }
    }

    if (hints.length > 0 || body.started === false) {
        const detail = hints.length > 0
            ? hints.join(" ")
            : "Se requiere una cuenta de consola vinculada y en línea jugando al juego.";
        throw new Error(`Discord no pudo iniciar el seguimiento de consola: ${detail}`);
    }

    let stopped = false;
    const stopTracking = () => {
        if (stopped) return;
        stopped = true;
        if (job.stopReason === "connection") return;
        void stopConsoleQuest(quest.id).catch(error => {
            logger.warn(`No se pudo detener el seguimiento de consola de "${title}": ${formatError(error)}`);
        });
    };
    job.cleanups.push(stopTracking);

    const responseStatus = extractUserStatus(response);
    const responseProgress = responseStatus
        ? getProgressFromStatus(responseStatus, task.name, getConfigVersion(quest))
        : 0;
    if (isStatusCompleted(responseStatus) || responseProgress >= task.target) {
        updateProgress(job, task.target, task.target);
        return;
    }

    setStatus(
        job,
        "Seguimiento de consola iniciado por Discord. La cuenta vinculada debe estar en línea jugando al juego.",
        "running"
    );

    let progress = Math.max(task.progress, responseProgress);
    const deadline = Date.now() + getTaskTimeoutMs(task);

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const current = getQuestById(quest.id);
        if (!current) throw new Error("La misión ya no está disponible.");
        if (isCompleted(current)) {
            updateProgress(job, task.target, task.target);
            return;
        }
        if (!isQuestActive(current)) throw new Error("La misión ha expirado o ya no está activa.");

        const currentProgress = Math.max(progress, getQuestProgressFor(current, task.name));
        if (currentProgress > progress) {
            progress = currentProgress;
            updateProgress(job, progress, task.target);
        }

        if (progress >= task.target) return;

        await sleep(5000, job);
    }

    throw new Error("Se agotó el tiempo de espera del seguimiento de consola.");
}

async function completeTask(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    switch (task.name) {
        case "WATCH_VIDEO":
        case "WATCH_VIDEO_ON_MOBILE":
            return completeVideoQuest(job, quest, task);
        case "PLAY_ON_DESKTOP":
            return completePlayQuest(job, quest, task);
        case "STREAM_ON_DESKTOP":
            return completeStreamQuest(job, quest, task);
        case "PLAY_ACTIVITY":
            return completeActivityQuest(job, quest, task);
        case "PLAY_ON_XBOX":
        case "PLAY_ON_PLAYSTATION":
            return completeConsoleQuest(job, quest, task);
        default:
            throw new Error(`La tarea ${task.name} no es compatible con Cordy.`);
    }
}

async function runQuest(job: QuestJob): Promise<void> {
    try {
        let quest = getQuestById(job.questId);
        if (!quest) throw new Error("La misión ya no está disponible.");

        if (!isEnrolled(quest)) {
            setStatus(job, "Inscribiéndose en la misión...", "enrolling");
            try {
                await enrollQuest(quest.id);
            } catch (error) {
                throw new Error(`No se pudo inscribir en la misión: ${formatError(error)}`);
            }
            throwIfCancelled(job);

            await waitUntil(job, () => {
                const current = getQuestById(job.questId);
                return current !== null && isEnrolled(current);
            }, 5000, 300);

            const delay = actionDelayMs();
            if (delay > 0) await sleep(jitterDelay(delay), job);
        }

        setStatus(job, "Preparando tarea...", "running");

        let iterations = 0;
        while (true) {
            throwIfCancelled(job);
            iterations++;
            if (iterations > 12) throw new Error("Demasiadas tareas encadenadas; abortando por seguridad.");

            quest = getQuestById(job.questId);
            if (!quest) throw new Error("La misión ya no está disponible.");

            const plan = buildQuestPlan(quest);
            if (isCompleted(quest) || plan.satisfied) break;
            if (!isQuestActive(quest)) throw new Error("La misión ha expirado o ya no está activa.");

            const task = plan.runnableTasks[0];
            if (!task) throw new Error(plan.blockedReason ?? "No hay tareas compatibles para esta misión.");

            updateInfo({
                taskName: task.name,
                taskLabel: task.label,
                progress: task.progress,
                target: task.target,
                phase: "running"
            });

            await completeTask(job, quest, task);
            throwIfCancelled(job);
        }

        await waitUntil(job, () => {
            const current = getQuestById(job.questId);
            return current !== null && isCompleted(current);
        }, 5000, 500);

        const finalQuest = getQuestById(job.questId);
        const completed = finalQuest !== null && (isCompleted(finalQuest) || buildQuestPlan(finalQuest).satisfied);

        if (completed) {
            logger.info(`Misión completada: ${job.questTitle}`);
            if (activeInfo) {
                updateInfo({
                    phase: "completed",
                    progress: activeInfo.target,
                    statusText: "Misión completada. Reclama la recompensa manualmente."
                });
            }
            setNotice(job.questId, "success", "Misión completada. Ya puedes reclamar la recompensa manualmente.");
        } else {
            setNotice(job.questId, "info", "Se envió todo el progreso, pero Discord aún no marca la misión como completada. Espera unos segundos o vuelve a abrir la lista.");
        }
    } catch (error) {
        if (error instanceof CancelledError || job.controller.signal.aborted) {
            if (job.stopReason === "manual") {
                setNotice(job.questId, "info", "Misión detenida manualmente.");
            }
            return;
        }

        const message = error instanceof Error ? error.message : formatError(error);
        logger.warn(`Error en la misión "${job.questTitle}": ${message}`);
        setNotice(job.questId, "error", message);
    } finally {
        cleanupJob(job);
        if (activeJob === job) {
            activeJob = null;
            activeInfo = null;
            notify();
        }
    }
}

export function startQuest(questId: string): void {
    const quest = getQuestById(questId);
    if (!quest) {
        setNotice(questId, "error", "La misión ya no está disponible.");
        return;
    }
    if (isClaimed(quest)) {
        setNotice(questId, "info", "La recompensa de esta misión ya fue reclamada.");
        return;
    }
    if (activeJob) {
        setNotice(questId, "error", "Ya hay una misión en curso. Detenla antes de iniciar otra.");
        return;
    }

    const plan = buildQuestPlan(quest);
    if (isCompleted(quest) || plan.satisfied) {
        setNotice(questId, "info", "La misión ya está completada; reclama la recompensa.");
        return;
    }
    if (!isQuestActive(quest)) {
        setNotice(questId, "error", "La misión ha expirado o todavía no está activa.");
        return;
    }

    const task = plan.runnableTasks[0];
    if (!task) {
        setNotice(questId, "error", plan.blockedReason ?? "No hay tareas compatibles para esta misión.");
        return;
    }

    const job: QuestJob = {
        questId,
        questTitle: getQuestTitle(quest),
        controller: new AbortController(),
        cleanups: [],
        cleaned: false,
        stopReason: null
    };

    activeJob = job;
    notices.delete(questId);
    const enrolled = isEnrolled(quest);
    activeInfo = {
        questId,
        questTitle: job.questTitle,
        taskName: task.name,
        taskLabel: task.label,
        phase: enrolled ? "running" : "enrolling",
        progress: task.progress,
        target: task.target,
        statusText: enrolled ? "Preparando misión..." : "Inscribiéndose en la misión...",
        startedAt: Date.now()
    };
    notify();

    void runQuest(job);
}

export function stopActiveQuest(): void {
    const job = activeJob;
    if (!job) return;

    job.stopReason = "manual";
    updateInfo({ statusText: "Deteniendo misión..." });
    cleanupJob(job);
}

export async function claimQuest(questId: string): Promise<void> {
    const quest = getQuestById(questId);
    if (!quest) {
        setNotice(questId, "error", "La misión ya no está disponible.");
        return;
    }
    if (isClaimed(quest)) {
        setNotice(questId, "info", "La recompensa ya está reclamada.");
        return;
    }
    if (activeJob) {
        setNotice(questId, "error", "Detén la misión en curso antes de reclamar una recompensa.");
        return;
    }
    if (!isCompleted(quest) && !buildQuestPlan(quest).satisfied) {
        setNotice(questId, "error", "La misión aún no está completada.");
        return;
    }

    setNotice(questId, "info", "Reclamando recompensa...");
    try {
        await claimQuestReward(quest);
        setNotice(questId, "success", "Recompensa reclamada correctamente. Revisa tu inventario de Discord.");
    } catch (error) {
        setNotice(questId, "error", `No se pudo reclamar la recompensa: ${formatError(error)}`);
    }
}

export function handleQuestFluxEvent(event: string, _data?: unknown): void {
    if (event === "CONNECTION_OPEN") {
        resetQuestStoreCache();
        stopRuntime("connection");
        return;
    }

    if (activeJob && activeInfo) {
        const quest = getQuestById(activeJob.questId);
        if (quest) {
            const plan = buildQuestPlan(quest);
            const task = plan.tasks.find(entry => entry.name === activeInfo!.taskName);
            if (task && task.progress > activeInfo.progress) {
                activeInfo = { ...activeInfo, progress: task.progress };
            }
            if (isCompleted(quest) && activeInfo.phase !== "completed" && activeInfo.statusText !== "Discord ha marcado la misión como completada.") {
                activeInfo = { ...activeInfo, statusText: "Discord ha marcado la misión como completada." };
            }
        }
    }

    notify();
}
