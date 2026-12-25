/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import { ApplicationStreamingStore, FluxDispatcher, RunningGameStore } from "@webpack/common";

import { settings } from "../../settings";
import { completeAchievementInActivity } from "./achievement";
import {
    claimQuestReward,
    enrollQuest,
    extractUserStatus,
    fetchPublicApplication,
    formatError,
    getResponseBody,
    isTerminalQuestError,
    resolveStreamKey,
    sendQuestHeartbeat,
    sendVideoProgress,
    startConsoleQuest,
    stopConsoleQuest,
    type HeartbeatResult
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
import { buildQuestPlan, type QuestPlanOverrides, type TaskInfo } from "./tasks";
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
    completedTasks: Set<string>;
}

class CancelledError extends Error {
    constructor() {
        super("Operación cancelada");
        this.name = "CancelledError";
    }
}

class HeartbeatFailure extends Error {
    constructor(
        message: string,
        readonly terminal: boolean,
        readonly cause?: unknown
    ) {
        super(message);
        this.name = "HeartbeatFailure";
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

function getMode(settingName: "playMode" | "streamMode" | "consoleMode" | "achievementMode", fallback: string): string {
    const raw = (settings.store as Record<string, unknown>)[settingName];
    return typeof raw === "string" ? raw : fallback;
}

function actionDelayMs(): number {
    return clampSetting(Number(settings.store.actionDelay), 3, 0, 30) * 1000;
}

function heartbeatIntervalMs(): number {
    return clampSetting(Number(settings.store.heartbeatInterval), 20, 10, 60) * 1000;
}

function desktopHeartbeatIntervalMs(): number {
    return clampSetting(Number(settings.store.desktopHeartbeatInterval), 55, 20, 120) * 1000;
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

function getPlanOverrides(job: QuestJob): QuestPlanOverrides {
    return {
        completed: taskName => job.completedTasks.has(taskName)
    };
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

interface DirectHeartbeatOptions {
    label: string;
    applicationId?: string | null;
    streamKey?: string | null;
    sendTerminal?: boolean;
    maxStalls?: number;
    intervalMs?: number;
}

async function completeDirectHeartbeat(job: QuestJob, quest: Quest, task: TaskInfo, options: DirectHeartbeatOptions): Promise<void> {
    const target = task.target;
    const intervalMs = options.intervalMs ?? heartbeatIntervalMs();
    const deadline = Date.now() + getTaskTimeoutMs(task);
    const maxStalls = options.maxStalls ?? 4;
    let progress = Math.max(task.progress, getQuestProgressFor(quest, task.name));
    let failures = 0;
    let stalls = 0;

    setStatus(job, `Enviando heartbeats directos para ${options.label}...`, "running");

    while (Date.now() < deadline) {
        throwIfCancelled(job);

        const before = getQuestById(quest.id);
        if (!before) throw new Error("La misión ya no está disponible.");
        if (isCompleted(before) || getQuestProgressFor(before, task.name) >= target) {
            updateProgress(job, target, target);
            return;
        }
        if (!isQuestActive(before)) throw new Error("La misión ha expirado o ya no está activa.");

        let result: HeartbeatResult;
        try {
            result = await sendQuestHeartbeat(quest.id, {
                applicationId: options.applicationId,
                streamKey: options.streamKey,
                terminal: false
            });
        } catch (error) {
            if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
            failures++;
            const detail = formatError(error);
            logger.warn(`Error en heartbeat directo de ${options.label} para "${job.questTitle}": ${detail}`);
            if (isTerminalQuestError(error)) {
                throw new HeartbeatFailure(`Discord rechazó el heartbeat directo de ${options.label}: ${detail}`, true, error);
            }
            if (failures >= 3) {
                throw new HeartbeatFailure(`No se pudo enviar el heartbeat directo de ${options.label}: ${detail}`, true, error);
            }
            await sleep(jitterDelay(5000), job);
            continue;
        }

        throwIfCancelled(job);
        failures = 0;

        const current = getQuestById(quest.id);
        const responseProgress = getResponseProgress(result.raw, quest, task.name)
            ?? (result.status ? getProgressFromStatus(result.status, task.name, getConfigVersion(quest)) : 0);
        const storeProgress = current ? getQuestProgressFor(current, task.name) : 0;
        const nextProgress = Math.max(progress, responseProgress, storeProgress);

        if (nextProgress > progress + 0.0001) {
            stalls = 0;
        } else {
            stalls++;
        }
        progress = nextProgress;
        updateProgress(job, progress, target);

        const completed = getResponseCompleted(result.raw)
            || (current ? isCompleted(current) : false)
            || progress >= target;

        if (completed) {
            if (options.sendTerminal) {
                try {
                    await sendQuestHeartbeat(quest.id, {
                        applicationId: options.applicationId,
                        streamKey: options.streamKey,
                        terminal: true
                    });
                } catch (error) {
                    logger.warn(`Falló el heartbeat final de "${job.questTitle}": ${formatError(error)}`);
                }
            }
            updateProgress(job, target, target);
            return;
        }

        if (stalls >= maxStalls) {
            throw new HeartbeatFailure(
                `Discord aceptó los heartbeats de ${options.label}, pero no acreditó progreso (${Math.floor(progress)}/${target}).`,
                false
            );
        }

        await sleep(jitterDelay(intervalMs), job);
    }

    throw new Error(`Se agotó el tiempo de espera mientras se completaba ${options.label} por heartbeat directo.`);
}

function buildFakeGame(appId: string, appName: string, application: Awaited<ReturnType<typeof fetchPublicApplication>>) {
    const pid = Math.floor(Math.random() * 28000) + 2000;
    const exeName = application?.executableName ?? `${(appName.replace(/[\\/:*?"<>|]/g, "").trim() || "DiscordQuest")}.exe`;
    const relPath = application?.executableRelativePath ?? `${appName}/${exeName}`;
    const start = Date.now();
    return {
        cmdLine: `C:\\Program Files\\${relPath.replace(/\//g, "\\")}`,
        exeName,
        exePath: `c:/program files/${relPath.toLowerCase()}`,
        hidden: false,
        isLauncher: false,
        id: appId,
        name: application?.name ?? appName,
        icon: application?.icon ?? null,
        pid,
        pidPath: [pid],
        processName: application?.name ?? appName,
        start,
        executables: [{ os: "win32", name: exeName, is_launcher: false }],
        windowHandle: 0,
        fullscreenType: 0,
        overlay: true,
        sandboxed: false
    };
}

async function holdPlaySessionTail(job: QuestJob, appName: string): Promise<void> {
    const maxMinutes = clampSetting(Number(settings.store.playSessionTail), 2, 0, 30);
    if (maxMinutes <= 0) return;

    const maxMs = Math.round(maxMinutes * 60 * 1000);
    const tailMs = Math.round(maxMs * (0.4 + Math.random() * 0.6));
    setStatus(job, `Misión completada. Manteniendo la sesión de "${appName}" ${Math.max(1, Math.round(tailMs / 60000))} min...`, "completed");
    await sleep(tailMs, job);
}

async function completeSpoofedGame(job: QuestJob, quest: Quest, task: TaskInfo, appId: string, appName: string): Promise<void> {
    const application = await fetchPublicApplication(appId);
    throwIfCancelled(job);

    const store = RunningGameStore as any;
    if (typeof store?.getRunningGames !== "function" || typeof store?.getGameForPID !== "function") {
        throw new Error("Discord no expone RunningGameStore; la simulación local de juego no está disponible en esta versión o plataforma. Usa la estrategia de heartbeat directo.");
    }

    const fakeGame = buildFakeGame(appId, appName, application);
    const patched: Record<string, (...args: any[]) => any> = {};
    const real: Record<string, (...args: any[]) => any> = {};
    const methodNames = [
        "getRunningGames",
        "getGameForPID",
        "getVisibleGame",
        "getVisibleRunningGames",
        "getCandidateGames",
        "getRunningDiscordApplicationIds"
    ];
    for (const name of methodNames) {
        if (typeof store[name] === "function") {
            real[name] = store[name];
        }
    }

    const realGames = real.getRunningGames.call(store);
    const alreadyRunning = Array.isArray(realGames) && realGames.some(game => isRecord(game) && String(game.id) === appId);

    if (!alreadyRunning) {
        patched.getRunningGames = () => {
            const current = real.getRunningGames.call(store);
            const list = Array.isArray(current) ? current.filter(game => !isRecord(game) || String(game.id) !== appId) : [];
            return [...list, fakeGame];
        };
        patched.getGameForPID = (requestedPid: number) => requestedPid === fakeGame.pid
            ? fakeGame
            : real.getGameForPID.call(store, requestedPid);
        if (real.getVisibleGame) {
            patched.getVisibleGame = () => fakeGame;
        }
        if (real.getVisibleRunningGames) {
            patched.getVisibleRunningGames = () => {
                const list = real.getVisibleRunningGames.call(store);
                return [...(Array.isArray(list) ? list.filter(game => !isRecord(game) || String(game.id) !== appId) : []), fakeGame];
            };
        }
        if (real.getCandidateGames) {
            patched.getCandidateGames = () => {
                const list = real.getCandidateGames.call(store);
                return [...(Array.isArray(list) ? list.filter(game => !isRecord(game) || String(game.id) !== appId) : []), fakeGame];
            };
        }
        if (real.getRunningDiscordApplicationIds) {
            patched.getRunningDiscordApplicationIds = () => {
                const ids = real.getRunningDiscordApplicationIds.call(store);
                if (ids instanceof Set) {
                    const next = new Set(ids);
                    next.add(appId);
                    return next;
                }
                const list = Array.isArray(ids) ? ids.filter(id => String(id) !== appId) : [];
                return [...list, appId];
            };
        }

        for (const [name, fn] of Object.entries(patched)) {
            store[name] = fn;
        }

        job.cleanups.push(() => {
            for (const [name, fn] of Object.entries(patched)) {
                if (store[name] === fn) store[name] = real[name];
            }
            try {
                const restored = real.getRunningGames.call(store);
                FluxDispatcher.dispatch({
                    type: "RUNNING_GAMES_CHANGE",
                    removed: [fakeGame],
                    added: [],
                    games: Array.isArray(restored) ? restored : realGames
                });
            } catch (error) {
                logger.warn(`No se pudo restaurar RunningGameStore: ${formatError(error)}`);
            }
            try {
                FluxDispatcher.dispatch({
                    type: "LOCAL_ACTIVITY_UPDATE",
                    socketId: null,
                    pid: 9999,
                    activity: null
                });
            } catch { }
        });

        FluxDispatcher.dispatch({
            type: "RUNNING_GAMES_CHANGE",
            removed: [],
            added: [fakeGame],
            games: patched.getRunningGames()
        });
        try {
            FluxDispatcher.dispatch({
                type: "LOCAL_ACTIVITY_UPDATE",
                socketId: null,
                pid: fakeGame.pid,
                activity: {
                    application_id: appId,
                    name: fakeGame.name,
                    type: 0,
                    details: null,
                    state: null,
                    timestamps: { start: fakeGame.start },
                    icon: fakeGame.icon,
                    assets: null
                }
            });
        } catch { }
    }

    setStatus(job, `Simulando "${fakeGame.name}" en segundo plano...`, "running");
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
            await holdPlaySessionTail(job, fakeGame.name);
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

        if (progress >= task.target) {
            await holdPlaySessionTail(job, fakeGame.name);
            return;
        }

        if (!warnedWaiting && Date.now() - lastProgressAt > 75_000) {
            warnedWaiting = true;
            setStatus(job, `Esperando el heartbeat de Discord para "${fakeGame.name}"...`, "running");
        }

        await sleep(3000, job);
    }

    throw new Error("Se agotó el tiempo de espera mientras se simulaba el juego en segundo plano.");
}

async function completeSpoofedStream(job: QuestJob, quest: Quest, task: TaskInfo, appId: string, appName: string): Promise<void> {
    const store = ApplicationStreamingStore as any;
    if (typeof store?.getStreamerActiveStreamMetadata !== "function") {
        throw new Error("Discord no expone ApplicationStreamingStore; la simulación local de transmisión no está disponible en esta plataforma. Usa la estrategia de heartbeat directo.");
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

async function completePlayQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica qué aplicación hay que usar para la tarea de juego.");

    const appName = getApplicationName(quest);
    const mode = getMode("playMode", "auto");

    if (mode === "direct" || mode === "auto") {
        try {
            await completeDirectHeartbeat(job, quest, task, {
                label: `el juego "${appName}"`,
                applicationId: appId,
                maxStalls: 4,
                intervalMs: desktopHeartbeatIntervalMs()
            });
            return;
        } catch (error) {
            if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
            if (mode === "direct") throw error;
            logger.warn(`Heartbeat directo falló para "${getQuestTitle(quest)}"; se intenta simulación local: ${formatError(error)}`);
        }
    }

    if (!IS_DISCORD_DESKTOP) {
        throw new Error("La simulación local del juego requiere la app de escritorio de Discord. Activa la estrategia de heartbeat directo para intentarlo en esta plataforma.");
    }

    await completeSpoofedGame(job, quest, task, appId, appName);
}

async function completeStreamQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica qué aplicación hay que transmitir.");

    const appName = getApplicationName(quest);
    const mode = getMode("streamMode", "auto");

    if (mode === "direct" || mode === "auto") {
        const streamKey = await resolveStreamKey();
        throwIfCancelled(job);
        if (streamKey) {
            try {
                await completeDirectHeartbeat(job, quest, task, {
                    label: `la transmisión de "${appName}"`,
                    applicationId: appId,
                    streamKey,
                    maxStalls: 4,
                    intervalMs: desktopHeartbeatIntervalMs()
                });
                return;
            } catch (error) {
                if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
                if (mode === "direct") throw error;
                logger.warn(`Heartbeat directo de transmisión falló para "${getQuestTitle(quest)}"; se intenta simulación local: ${formatError(error)}`);
            }
        } else if (mode === "direct") {
            throw new Error("No se encontró un canal de voz o mensaje directo para construir la clave de transmisión. Abre un mensaje directo o únete a un canal de voz e inténtalo de nuevo.");
        }
    }

    if (!IS_DISCORD_DESKTOP) {
        throw new Error("La simulación local de transmisión requiere la app de escritorio de Discord. Usa la estrategia de heartbeat directo en esta plataforma.");
    }

    await completeSpoofedStream(job, quest, task, appId, appName);
}

async function completeActivityQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = getApplicationId(quest, task.name);
    const streamKey = await resolveStreamKey();
    throwIfCancelled(job);

    await completeDirectHeartbeat(job, quest, task, {
        label: `la actividad "${getQuestTitle(quest)}"`,
        applicationId: appId,
        streamKey,
        sendTerminal: true,
        maxStalls: 4
    });
}

function getConsoleErrorHints(response: unknown): string[] {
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
    return hints;
}

async function completeConsoleTracking(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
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
    const hints = getConsoleErrorHints(response);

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

async function completeConsoleQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = getApplicationId(quest, task.name);
    const label = task.name === "PLAY_ON_XBOX" ? "Xbox" : "PlayStation";
    const mode = getMode("consoleMode", "auto");

    if (mode === "direct" || mode === "auto") {
        try {
            await completeDirectHeartbeat(job, quest, task, {
                label: `la consola (${label})`,
                applicationId: appId,
                maxStalls: 4,
                intervalMs: desktopHeartbeatIntervalMs()
            });
            return;
        } catch (error) {
            if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
            if (mode === "direct") throw error;
            try {
                await completeConsoleTracking(job, quest, task);
                return;
            } catch (trackingError) {
                throw new Error(
                    `El heartbeat directo falló (${error instanceof Error ? error.message : formatError(error)}). `
                    + `Además, el seguimiento de consola falló: ${trackingError instanceof Error ? trackingError.message : formatError(trackingError)}`
                );
            }
        }
    }

    await completeConsoleTracking(job, quest, task);
}

async function completeAchievementActivityQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica la aplicación necesaria para el logro.");

    const mode = getMode("achievementMode", "auto");
    let heartbeatError: unknown = null;

    if (mode === "auto" || mode === "heartbeat") {
        const streamKey = await resolveStreamKey();
        throwIfCancelled(job);
        try {
            await completeDirectHeartbeat(job, quest, task, {
                label: "el logro de actividad",
                applicationId: appId,
                streamKey,
                sendTerminal: true,
                maxStalls: 3,
                intervalMs: desktopHeartbeatIntervalMs()
            });
            return;
        } catch (error) {
            if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
            heartbeatError = error;
            if (mode === "heartbeat") throw error;
            logger.warn(`Heartbeat del logro rechazado o sin progreso para "${getQuestTitle(quest)}": ${formatError(error)}`);
        }
    }

    if (!settings.store.achievementBypass) {
        const prefix = heartbeatError ? `${formatError(heartbeatError)} ` : "";
        throw new Error(`${prefix}El bypass de logros por OAuth está desactivado. Actívalo en los ajustes de Cordy si aceptas el riesgo para tu cuenta.`);
    }

    await completeAchievementInActivity(quest, task);
    job.completedTasks.add(task.name);
    updateProgress(job, task.target, task.target);
}

async function completeAchievementInGameQuest(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    if (!appId) throw new Error("La misión no indica la aplicación necesaria para el logro en juego.");

    try {
        await completeDirectHeartbeat(job, quest, task, {
            label: "el logro en juego",
            applicationId: appId,
            maxStalls: 3,
            intervalMs: desktopHeartbeatIntervalMs()
        });
    } catch (error) {
        if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
        throw new Error(
            `${error instanceof Error ? error.message : formatError(error)} `
            + "Discord valida ACHIEVEMENT_IN_GAME con el logro obtenido realmente dentro del juego vinculado; no existe un backend de actividad que Cordy pueda simular para este tipo."
        );
    }
}

async function completeUnknownTask(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    const streamKey = await resolveStreamKey();
    throwIfCancelled(job);

    await completeDirectHeartbeat(job, quest, task, {
        label: `la tarea ${task.name}`,
        applicationId: appId,
        streamKey,
        maxStalls: 5
    });
}

async function completeTask(job: QuestJob, quest: Quest, task: TaskInfo): Promise<void> {
    switch (task.name) {
        case "WATCH_VIDEO":
        case "WATCH_VIDEO_ON_MOBILE":
            return completeVideoQuest(job, quest, task);
        case "PLAY_ON_DESKTOP":
        case "PLAY_ON_DESKTOP_V2":
            return completePlayQuest(job, quest, task);
        case "STREAM_ON_DESKTOP":
            return completeStreamQuest(job, quest, task);
        case "PLAY_ACTIVITY":
            return completeActivityQuest(job, quest, task);
        case "PLAY_ON_XBOX":
        case "PLAY_ON_PLAYSTATION":
            return completeConsoleQuest(job, quest, task);
        case "ACHIEVEMENT_IN_ACTIVITY":
            return completeAchievementActivityQuest(job, quest, task);
        case "ACHIEVEMENT_IN_GAME":
            return completeAchievementInGameQuest(job, quest, task);
        default:
            return completeUnknownTask(job, quest, task);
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

        const tried = new Set<string>();
        let lastError: unknown = null;
        let iterations = 0;
        while (true) {
            throwIfCancelled(job);
            iterations++;
            if (iterations > 24) throw new Error("Demasiadas tareas encadenadas; abortando por seguridad.");

            quest = getQuestById(job.questId);
            if (!quest) throw new Error("La misión ya no está disponible.");

            const overrides = getPlanOverrides(job);
            const plan = buildQuestPlan(quest, overrides);
            if (isCompleted(quest) || plan.satisfied) break;
            if (!isQuestActive(quest)) throw new Error("La misión ha expirado o ya no está activa.");

            const task = plan.runnableTasks.find(entry => !tried.has(entry.name));
            if (!task) {
                if (lastError) throw lastError;
                throw new Error(plan.blockedReason ?? "No hay tareas compatibles para esta misión.");
            }
            tried.add(task.name);

            updateInfo({
                taskName: task.name,
                taskLabel: task.label,
                progress: task.progress,
                target: task.target,
                phase: "running"
            });

            try {
                await completeTask(job, quest, task);
                job.completedTasks.add(task.name);
                throwIfCancelled(job);
            } catch (error) {
                if (error instanceof CancelledError || job.controller.signal.aborted) throw new CancelledError();
                lastError = error;
                logger.warn(`Falló la tarea ${task.name} de "${job.questTitle}": ${formatError(error)}`);

                const nextQuest = getQuestById(job.questId);
                if (!nextQuest) throw error;
                const nextPlan = buildQuestPlan(nextQuest, getPlanOverrides(job));
                if (isCompleted(nextQuest) || nextPlan.satisfied) break;
                const nextTask = nextPlan.runnableTasks.find(entry => !tried.has(entry.name));
                if (!nextTask) throw error;

                setStatus(job, `Reintentando con ${nextTask.label}...`, "running");
            }
        }

        await waitUntil(job, () => {
            const current = getQuestById(job.questId);
            if (!current) return false;
            return isCompleted(current) || buildQuestPlan(current, getPlanOverrides(job)).satisfied;
        }, 5000, 500);

        const finalQuest = getQuestById(job.questId);
        const completed = finalQuest !== null
            && (isCompleted(finalQuest) || buildQuestPlan(finalQuest, getPlanOverrides(job)).satisfied);
        const storeCompleted = finalQuest !== null && isCompleted(finalQuest);

        if (completed) {
            logger.info(`Misión completada: ${job.questTitle}`);
            if (activeInfo) {
                updateInfo({
                    phase: "completed",
                    progress: activeInfo.target,
                    statusText: storeCompleted
                        ? "Misión completada. Reclama la recompensa manualmente."
                        : "Progreso enviado y aceptado. Pulsa «Actualizar lista» si Discord aún no la marca como completada."
                });
            }
            setNotice(
                job.questId,
                "success",
                storeCompleted
                    ? "Misión completada. Ya puedes reclamar la recompensa manualmente."
                    : "Progreso enviado y aceptado. Discord puede tardar unos segundos en marcarla como completada; pulsa «Actualizar lista»."
            );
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
    if (!settings.store.enableQuests) {
        setNotice(questId, "error", "El módulo Misiones está desactivado en los ajustes de Cordy.");
        return;
    }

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
        stopReason: null,
        completedTasks: new Set()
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

export function handleQuestFluxEvent(event: string, data?: unknown): void {
    if (event === "CONNECTION_OPEN") {
        resetQuestStoreCache();
        stopRuntime("connection");
        return;
    }

    if (event === "QUESTS_SEND_HEARTBEAT_SUCCESS" && isRecord(data) && activeJob && activeInfo) {
        const status = isRecord(data.userStatus) ? data.userStatus : null;
        if (status && data.questId === activeJob.questId) {
            const quest = getQuestById(activeJob.questId);
            const responseProgress = getProgressFromStatus(status as any, activeInfo.taskName, quest ? getConfigVersion(quest) : null);
            if (responseProgress > activeInfo.progress) {
                activeInfo = { ...activeInfo, progress: Math.min(activeInfo.target, responseProgress) };
            }
        }
    }

    if (activeJob && activeInfo) {
        const quest = getQuestById(activeJob.questId);
        if (quest) {
            const plan = buildQuestPlan(quest, getPlanOverrides(activeJob));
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
