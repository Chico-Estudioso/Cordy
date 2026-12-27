/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: grabación con el micrófono, transcripción y entrega del texto.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { insertTextIntoChatInputBox, sendMessage } from "@utils/discord";
import { Logger } from "@utils/Logger";
import type { PluginNative } from "@utils/types";
import { ComponentDispatch, MediaEngineStore, SelectedChannelStore, showToast } from "@webpack/common";

import { readCordySetting } from "../compartido/settingsAdapter";
import { convertBlobToWav16kMono } from "./audio";
import {
    DICTADO_MAX_AUDIO_BYTES,
    DICTADO_MIME_EXTENSIONS,
    normalizeDictadoLanguage,
    normalizeDictadoPrompt,
    resolveDictadoProvider
} from "./providers";

const logger = new Logger("Cordy.Dictado");

type CordyNative = PluginNative<typeof import("../../native")>;

export type DictadoPhase = "idle" | "starting" | "recording" | "transcribing";

export interface DictadoSnapshot {
    phase: DictadoPhase;
    startedAt: number | null;
}

interface PreparedAudio {
    bytes: Uint8Array;
    mimeType: string;
}

const MIME_CANDIDATES = [
    "audio/webm;codecs=opus",
    "audio/ogg;codecs=opus",
    "audio/webm",
    "audio/mp4"
];

let runtimeActive = false;
let sessionToken = 0;

let phase: DictadoPhase = "idle";
let startedAt: number | null = null;
let snapshot: DictadoSnapshot = { phase, startedAt };
const listeners = new Set<() => void>();

let currentStream: MediaStream | null = null;
let currentRecorder: MediaRecorder | null = null;
let currentChunks: Blob[] = [];
let recordingChannelId: string | null = null;
let autoStopTimer: ReturnType<typeof setTimeout> | null = null;

function emit(): void {
    snapshot = { phase, startedAt };
    for (const listener of [...listeners]) {
        try {
            listener();
        } catch { }
    }
}

function updateState(nextPhase: DictadoPhase, nextStartedAt: number | null = null): void {
    if (phase === nextPhase && startedAt === nextStartedAt) return;
    phase = nextPhase;
    startedAt = nextStartedAt;
    emit();
}

export function subscribeDictado(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function getDictadoSnapshot(): DictadoSnapshot {
    return snapshot;
}

export function getNativeHelper(): CordyNative | null {
    try {
        const helpers = (globalThis as any).VencordNative?.pluginHelpers?.Cordy;
        if (helpers && typeof helpers.dictadoTranscribe === "function") {
            return helpers as CordyNative;
        }
    } catch { }
    return null;
}

export function isDictadoNativeAvailable(): boolean {
    return getNativeHelper() !== null;
}

export function startDictadoRuntime(): void {
    runtimeActive = true;
}

export function stopDictadoRuntime(): void {
    runtimeActive = false;
    sessionToken++;
    clearAutoStopTimer();

    const recorder = currentRecorder;
    const stream = currentStream;
    currentRecorder = null;
    currentStream = null;
    currentChunks = [];
    recordingChannelId = null;

    try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
    } catch { }
    if (stream) stopStream(stream);
    if (phase !== "idle" || startedAt !== null) updateState("idle", null);
}

function showError(message: string): void {
    logger.warn(message);
    showToast({ text: message, variant: "critical" });
}

function clearAutoStopTimer(): void {
    if (autoStopTimer !== null) {
        clearTimeout(autoStopTimer);
        autoStopTimer = null;
    }
}

function stopStream(stream: MediaStream | null): void {
    if (!stream) return;
    for (const track of stream.getTracks()) {
        try {
            track.stop();
        } catch { }
    }
}

function getSelectedChannelId(): string | null {
    try {
        return SelectedChannelStore.getChannelId() ?? null;
    } catch {
        return null;
    }
}

function getMaxSeconds(): number {
    const raw = Number(readCordySetting("dictadoMaxSeconds") ?? 120);
    if (!Number.isFinite(raw)) return 120;
    return Math.min(600, Math.max(10, Math.round(raw)));
}

function readProviderInput() {
    return {
        provider: readCordySetting("dictadoProvider"),
        baseUrl: readCordySetting("dictadoCustomBaseUrl"),
        model: readCordySetting("dictadoModel"),
        apiKey: readCordySetting("dictadoApiKey")
    };
}

function getAudioConstraints(): MediaTrackConstraints {
    const constraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
    };

    try {
        const deviceId = MediaEngineStore.getInputDeviceId();
        if (typeof deviceId === "string" && deviceId && deviceId !== "default") {
            constraints.deviceId = { ideal: deviceId };
        }
    } catch { }

    return constraints;
}

async function acquireMicStream(): Promise<MediaStream> {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.getUserMedia) {
        throw new Error("UNSUPPORTED_ENV");
    }

    try {
        return await mediaDevices.getUserMedia({ audio: getAudioConstraints(), video: false });
    } catch (error) {
        const name = (error as { name?: unknown; } | null)?.name;
        if (name === "OverconstrainedError" || name === "NotFoundError" || name === "NotReadableError") {
            return await mediaDevices.getUserMedia({ audio: true, video: false });
        }
        throw error;
    }
}

function createRecorder(stream: MediaStream): MediaRecorder {
    if (typeof MediaRecorder === "undefined") {
        throw new Error("Este entorno no permite grabar audio.");
    }

    const mimeType = MIME_CANDIDATES.find(type => MediaRecorder.isTypeSupported(type));
    return mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
}

function describeMicError(error: unknown): string {
    if (error instanceof Error && error.message === "UNSUPPORTED_ENV") {
        return "Este entorno no permite acceder al micrófono para dictar.";
    }

    const name = (error as { name?: unknown; } | null)?.name;
    switch (name) {
        case "NotAllowedError":
        case "SecurityError":
            return "Discord no tiene permiso para usar el micrófono. Actívalo en Ajustes → Voz y vídeo y en los permisos del sistema.";
        case "NotFoundError":
        case "DevicesNotFoundError":
            return "No se encontró ningún micrófono. Conecta uno y comprueba la entrada de voz de Discord.";
        case "NotReadableError":
        case "TrackStartError":
            return "El micrófono está ocupado por otra aplicación o no se puede leer.";
        case "OverconstrainedError":
            return "No se pudo usar el micrófono seleccionado en Discord. Prueba otro dispositivo de entrada.";
        case "AbortError":
            return "La captura del micrófono se interrumpió. Inténtalo de nuevo.";
        default:
            logger.error("No se pudo acceder al micrófono para el dictado", error);
            return "No se pudo iniciar la grabación del micrófono.";
    }
}

export async function toggleDictado(): Promise<void> {
    if (!runtimeActive) return;

    if (phase === "idle") {
        await startRecording();
        return;
    }

    if (phase === "starting") {
        // Cancelar la petición de micrófono en curso; si llega tarde, su stream se cerrará.
        sessionToken++;
        updateState("idle", null);
        return;
    }

    if (phase === "recording") {
        await stopAndTranscribe();
    }
}

async function startRecording(): Promise<void> {
    const providerConfig = resolveDictadoProvider(readProviderInput());
    if (!providerConfig.ok) {
        showError(providerConfig.error);
        return;
    }
    if (!getNativeHelper()) {
        showError("El dictado necesita la app de escritorio de Discord con Vencord. En navegador no está disponible.");
        return;
    }

    const token = ++sessionToken;
    updateState("starting", null);

    let stream: MediaStream;
    try {
        stream = await acquireMicStream();
    } catch (error) {
        if (token !== sessionToken) return;
        updateState("idle", null);
        showError(describeMicError(error));
        return;
    }

    if (!runtimeActive || token !== sessionToken) {
        stopStream(stream);
        return;
    }

    let recorder: MediaRecorder;
    try {
        recorder = createRecorder(stream);
    } catch (error) {
        stopStream(stream);
        updateState("idle", null);
        showError(error instanceof Error ? error.message : "No se pudo iniciar la grabación de audio.");
        return;
    }

    const chunks: Blob[] = [];
    currentStream = stream;
    currentRecorder = recorder;
    currentChunks = chunks;
    recordingChannelId = getSelectedChannelId();

    recorder.addEventListener("dataavailable", event => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
    });
    recorder.addEventListener("error", () => {
        if (token !== sessionToken || !runtimeActive) return;
        sessionToken++;
        clearAutoStopTimer();
        const failedRecorder = currentRecorder;
        const failedStream = currentStream;
        currentRecorder = null;
        currentStream = null;
        currentChunks = [];
        recordingChannelId = null;
        try {
            if (failedRecorder && failedRecorder.state !== "inactive") failedRecorder.stop();
        } catch { }
        stopStream(failedStream);
        updateState("idle", null);
        showError("La grabación de audio falló antes de terminar.");
    });

    try {
        recorder.start();
    } catch (error) {
        logger.error("No se pudo iniciar MediaRecorder", error);
        stopStream(stream);
        currentStream = null;
        currentRecorder = null;
        currentChunks = [];
        recordingChannelId = null;
        updateState("idle", null);
        showError("No se pudo iniciar la grabación de audio.");
        return;
    }

    updateState("recording", Date.now());
    const maxSeconds = getMaxSeconds();
    autoStopTimer = setTimeout(() => {
        autoStopTimer = null;
        if (!runtimeActive || token !== sessionToken || phase !== "recording") return;
        showToast({ text: `Duración máxima alcanzada (${maxSeconds} s); transcribiendo…`, variant: "default" });
        void stopAndTranscribe();
    }, maxSeconds * 1000);

    showToast({
        text: "Grabando dictado… pulsa el micrófono de nuevo para detener y transcribir.",
        variant: "default"
    });
}

function waitForRecorderStop(recorder: MediaRecorder, chunks: Blob[]): Promise<Blob> {
    return new Promise((resolve, reject) => {
        let settled = false;
        const finish = (callback: () => void) => {
            if (settled) return;
            settled = true;
            callback();
        };
        const buildBlob = () => {
            const rawType = (recorder.mimeType || chunks[0]?.type || "audio/webm").split(";")[0].trim().toLowerCase();
            return new Blob(chunks, { type: rawType || "audio/webm" });
        };

        recorder.addEventListener("stop", () => finish(() => resolve(buildBlob())), { once: true });
        recorder.addEventListener("error", () => finish(() => reject(new Error("La grabación de audio falló."))), { once: true });

        try {
            if (recorder.state !== "inactive") recorder.stop();
            else finish(() => resolve(buildBlob()));
        } catch {
            finish(() => resolve(buildBlob()));
        }
    });
}

async function prepareAudio(blob: Blob): Promise<PreparedAudio> {
    try {
        const bytes = await convertBlobToWav16kMono(blob);
        if (bytes.byteLength > 44) {
            return { bytes, mimeType: "audio/wav" };
        }
    } catch (error) {
        logger.warn("No se pudo convertir la grabación a WAV; se enviará en su formato original.", error);
    }

    const rawType = (blob.type || "audio/webm").split(";")[0].trim().toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(DICTADO_MIME_EXTENSIONS, rawType)) {
        throw new Error("El formato de audio de la grabación no es compatible con el dictado.");
    }

    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { bytes, mimeType: rawType };
}

async function deliverText(text: string, startedChannelId: string | null): Promise<"inserted" | "sent"> {
    const mode = readCordySetting("dictadoInsertMode") === "send" ? "send" : "insert";

    if (mode === "send") {
        const currentChannelId = getSelectedChannelId();
        if (currentChannelId && (!startedChannelId || currentChannelId === startedChannelId)) {
            try {
                await Promise.resolve(sendMessage(currentChannelId, { content: text }));
                return "sent";
            } catch (error) {
                logger.error("No se pudo enviar el mensaje dictado; se insertará en la caja de chat.", error);
                showToast({
                    text: "No se pudo enviar el mensaje dictado; el texto se ha insertado en la caja de chat.",
                    variant: "critical"
                });
            }
        } else if (currentChannelId && startedChannelId && currentChannelId !== startedChannelId) {
            showToast({
                text: "Cambiaste de canal durante el dictado; el texto se ha insertado en la caja de chat.",
                variant: "default"
            });
        }
    }

    insertTextIntoChatInputBox(text);
    try {
        ComponentDispatch.dispatchToLastSubscribed("TEXTAREA_FOCUS");
    } catch { }
    return "inserted";
}

async function stopAndTranscribe(): Promise<void> {
    if (phase !== "recording") return;

    const token = sessionToken;
    const recorder = currentRecorder;
    const stream = currentStream;
    const chunks = currentChunks;
    const startedChannelId = recordingChannelId;

    clearAutoStopTimer();
    if (!recorder) {
        stopStream(stream);
        currentStream = null;
        currentChunks = [];
        recordingChannelId = null;
        updateState("idle", null);
        return;
    }

    updateState("transcribing", null);
    currentRecorder = null;
    currentStream = null;
    currentChunks = [];
    recordingChannelId = null;

    let blob: Blob;
    try {
        blob = await waitForRecorderStop(recorder, chunks);
    } catch (error) {
        stopStream(stream);
        if (!runtimeActive || token !== sessionToken) return;
        updateState("idle", null);
        showError(error instanceof Error ? error.message : "No se pudo finalizar la grabación.");
        return;
    }
    stopStream(stream);

    if (!runtimeActive || token !== sessionToken) return;

    if (blob.size === 0) {
        updateState("idle", null);
        showError("No se grabó audio. Comprueba que el micrófono funciona e inténtalo de nuevo.");
        return;
    }

    try {
        const audio = await prepareAudio(blob);
        if (!runtimeActive || token !== sessionToken) return;

        if (audio.bytes.byteLength > DICTADO_MAX_AUDIO_BYTES) {
            throw new Error("El audio grabado es demasiado grande para el dictado (máximo 24 MB).");
        }

        const input = readProviderInput();
        const config = resolveDictadoProvider(input);
        if (!config.ok) throw new Error(config.error);

        const native = getNativeHelper();
        if (!native) {
            throw new Error("El dictado necesita la app de escritorio de Discord con Vencord. En navegador no está disponible.");
        }

        let response;
        try {
            response = await native.dictadoTranscribe({
                provider: config.provider,
                baseUrl: typeof input.baseUrl === "string" ? input.baseUrl : "",
                model: config.model,
                apiKey: config.apiKey,
                language: normalizeDictadoLanguage(readCordySetting("dictadoLanguage")),
                prompt: normalizeDictadoPrompt(readCordySetting("dictadoPrompt")),
                mimeType: audio.mimeType,
                audio: audio.bytes
            });
        } catch (error) {
            logger.error("No se pudo contactar con el proceso principal para transcribir el dictado.", error);
            throw new Error("No se pudo contactar con el proceso principal de Vencord para transcribir el dictado. Reinicia Discord o vuelve a ejecutar pnpm inject.");
        }

        if (!runtimeActive || token !== sessionToken) return;
        if (!response.success) {
            throw new Error(response.error ?? "El servicio de dictado no devolvió texto.");
        }

        const text = (response.text ?? "").trim();
        if (!text) {
            updateState("idle", null);
            showToast({ text: "No se reconoció voz en la grabación.", variant: "default" });
            return;
        }

        const delivery = await deliverText(text, startedChannelId);
        if (!runtimeActive || token !== sessionToken) return;

        updateState("idle", null);
        showToast({
            text: delivery === "sent" ? "Mensaje dictado enviado." : "Texto dictado insertado en el chat.",
            variant: "success"
        });
    } catch (error) {
        if (!runtimeActive || token !== sessionToken) return;
        updateState("idle", null);
        showError(error instanceof Error ? error.message : "No se pudo transcribir el dictado.");
    }
}
