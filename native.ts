/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IpcMainInvokeEvent } from "electron";

import {
    DICTADO_MAX_AUDIO_BYTES,
    DICTADO_MIME_EXTENSIONS,
    describeTranscriptionError,
    extractTranscriptionText,
    normalizeDictadoLanguage,
    normalizeDictadoPrompt,
    resolveDictadoProvider,
    type DictadoTranscriptionRequest,
    type DictadoTranscriptionResponse
} from "./modules/dictado/providers";
import { debugLog as exportMarkdownDebugLog, initLog as exportMarkdownInitLog } from "./modules/exportToMarkdown/native";
import { fetchDiscordAttachment as zipPreviewFetchDiscordAttachment } from "./modules/zipPreview/native";

const allowedOrigins = new Set([
    "https://discord.com",
    "https://canary.discord.com",
    "https://ptb.discord.com"
]);
const requestTimeoutMs = 30_000;
const dictadoTimeoutMs = 90_000;

export interface DiscordSaysResponse {
    success: boolean;
    error: string | null;
}

function isSnowflake(value: unknown): value is string {
    return typeof value === "string" && /^[1-9]\d{0,19}$/.test(value) && BigInt(value) <= 0xffffffffffffffffn;
}

function isAuthCode(value: unknown): value is string {
    return typeof value === "string" && /^[A-Za-z0-9]+$/.test(value);
}

function isAuthToken(value: unknown): value is string {
    return typeof value === "string" && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}

function isProxyTicket(value: unknown): value is string {
    return typeof value === "string" && value.length > 0 && value.length <= 2048 && /^[A-Za-z0-9+/=._-]+$/.test(value);
}

function isTrustedSender(event: IpcMainInvokeEvent): boolean {
    try {
        if (event.sender.isDestroyed()) return false;
        const frame = event.senderFrame;
        if (!frame || frame !== event.sender.mainFrame) return false;
        return allowedOrigins.has(frame.origin);
    } catch {
        return false;
    }
}

export interface ZipPreviewFetchResponse {
    success: boolean;
    data?: ArrayBuffer;
    error?: string;
}

/**
 * Descarga un adjunto ZIP de Discord para la vista previa de ZipPreview.
 * Valida el remitente y la ruta antes de delegar en el código nativo del módulo.
 */
export async function fetchDiscordAttachment(
    event: IpcMainInvokeEvent,
    pathAndQuery: unknown
): Promise<ZipPreviewFetchResponse> {
    if (!isTrustedSender(event)) {
        return { success: false, error: "Origen de la petición no confiable." };
    }
    if (typeof pathAndQuery !== "string" || pathAndQuery.length === 0 || pathAndQuery.length > 2048) {
        return { success: false, error: "Ruta de adjunto de Discord no válida." };
    }

    return zipPreviewFetchDiscordAttachment(event, pathAndQuery);
}

/**
 * Inicializa el registro de depuración de ExportToMarkdown en la carpeta de
 * datos de Discord. No escribe nada si el remitente no es confiable.
 */
export async function initLog(event: IpcMainInvokeEvent): Promise<string> {
    if (!isTrustedSender(event)) return "";
    return exportMarkdownInitLog(event);
}

/**
 * Añade una entrada al registro de depuración de ExportToMarkdown.
 * Valida el remitente, los tipos y limita el tamaño de los textos.
 */
export async function debugLog(
    event: IpcMainInvokeEvent,
    level: unknown,
    message: unknown,
    data?: unknown
): Promise<void> {
    if (!isTrustedSender(event)) return;
    if (typeof level !== "string" || typeof message !== "string") return;
    const safeLevel = level.slice(0, 16);
    const safeMessage = message.slice(0, 2000);
    const safeData = typeof data === "string" ? data.slice(0, 20000) : undefined;
    exportMarkdownDebugLog(event, safeLevel, safeMessage, safeData);
}

/**
 * Completa un logro de actividad hablando con el backend Discord Says de la aplicación.
 * Se ejecuta en el proceso principal para no depender de la CSP del renderer.
 * No registra ni devuelve tokens, códigos de autorización ni tickets.
 */
export async function discordSaysAchievement(
    event: IpcMainInvokeEvent,
    appId: string,
    questId: string,
    target: number,
    authCode: string,
    proxyTicket: string
): Promise<DiscordSaysResponse> {
    if (!isTrustedSender(event)) {
        return { success: false, error: "Origen de la petición no confiable." };
    }
    if (!isSnowflake(appId) || !isSnowflake(questId) || !isAuthCode(authCode) || !isProxyTicket(proxyTicket)) {
        return { success: false, error: "Argumentos de finalización no válidos." };
    }
    if (typeof target !== "number" || !Number.isFinite(target) || target < 0 || target > Number.MAX_SAFE_INTEGER) {
        return { success: false, error: "Objetivo de misión no válido." };
    }

    const origin = new URL(`https://${appId}.discordsays.com/`);
    const referrer = new URL(origin);
    referrer.searchParams.set("instance_id", "example-cl-instance");
    referrer.searchParams.set("platform", "desktop");
    referrer.searchParams.set("discord_proxy_ticket", proxyTicket);

    const signal = AbortSignal.timeout(requestTimeoutMs);
    try {
        const authResponse = await fetch(new URL("/.proxy/acf/authorize", origin), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Discord-Quest-ID": questId,
                "Referer": referrer.toString()
            },
            body: JSON.stringify({ code: authCode }),
            redirect: "error",
            signal
        });

        if (!authResponse.ok) {
            await authResponse.body?.cancel().catch(() => { });
            return { success: false, error: `La autorización en Discord Says falló (HTTP ${authResponse.status}).` };
        }

        const authData: unknown = await authResponse.json();
        const token = authData && typeof authData === "object" && "token" in authData
            ? (authData as { token?: unknown; }).token
            : null;
        if (!isAuthToken(token)) {
            return { success: false, error: "Discord Says devolvió un token de autorización inválido." };
        }

        if (!isTrustedSender(event)) {
            return { success: false, error: "El remitente ya no está disponible." };
        }

        const progressResponse = await fetch(new URL("/.proxy/acf/quest/progress", origin), {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Auth-Token": token,
                "X-Discord-Quest-ID": questId,
                "Referer": referrer.toString()
            },
            body: JSON.stringify({ progress: target, quest_id: questId }),
            redirect: "error",
            signal
        });

        let progressData: unknown = null;
        const text = await progressResponse.text();
        try {
            progressData = JSON.parse(text);
        } catch { }

        if (
            progressResponse.ok
            && progressData
            && typeof progressData === "object"
            && "status" in progressData
            && (progressData as { status?: unknown; }).status === "ok"
        ) {
            return { success: true, error: null };
        }

        return {
            success: false,
            error: `Discord Says rechazó el progreso del logro (HTTP ${progressResponse.status}).`
        };
    } catch {
        return { success: false, error: "La petición a Discord Says falló o agotó el tiempo de espera." };
    }
}

function dictadoFailure(error: string): DictadoTranscriptionResponse {
    return { success: false, text: null, error };
}

function toAudioBytes(value: unknown): Uint8Array | null {
    if (value instanceof Uint8Array) return value;
    if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    return null;
}

/**
 * Envía una grabación de voz al proveedor de transcripción elegido desde el
 * proceso principal, evitando CSP/CORS y sin guardar el audio en disco.
 * La clave de API solo se usa en la petición al proveedor y nunca se registra.
 */
export async function dictadoTranscribe(
    event: IpcMainInvokeEvent,
    request: DictadoTranscriptionRequest
): Promise<DictadoTranscriptionResponse> {
    if (!isTrustedSender(event)) {
        return dictadoFailure("Origen de la petición no confiable.");
    }
    if (!request || typeof request !== "object") {
        return dictadoFailure("La petición de dictado no es válida.");
    }

    const payload = request as Partial<DictadoTranscriptionRequest>;
    const resolved = resolveDictadoProvider({
        provider: payload.provider,
        baseUrl: payload.baseUrl,
        model: payload.model,
        apiKey: payload.apiKey
    });
    if (!resolved.ok) return dictadoFailure(resolved.error);

    const rawMimeType = typeof payload.mimeType === "string"
        ? payload.mimeType.split(";")[0].trim().toLowerCase()
        : "";
    const extension = Object.prototype.hasOwnProperty.call(DICTADO_MIME_EXTENSIONS, rawMimeType)
        ? DICTADO_MIME_EXTENSIONS[rawMimeType]
        : undefined;
    if (!extension) {
        return dictadoFailure("El formato de audio no es compatible con el dictado.");
    }

    const audio = toAudioBytes(payload.audio);
    if (!audio) {
        return dictadoFailure("No se recibió audio para transcribir.");
    }
    if (audio.byteLength === 0) {
        return dictadoFailure("La grabación está vacía.");
    }
    if (audio.byteLength > DICTADO_MAX_AUDIO_BYTES) {
        return dictadoFailure("El audio es demasiado grande para transcribirlo (máximo 24 MB).");
    }

    const language = normalizeDictadoLanguage(payload.language);
    const prompt = normalizeDictadoPrompt(payload.prompt);

    try {
        const fileBytes = new Uint8Array(audio.byteLength);
        fileBytes.set(audio);

        const form = new FormData();
        form.append("file", new Blob([fileBytes], { type: rawMimeType }), `dictado.${extension}`);
        form.append("model", resolved.model);
        form.append("response_format", "json");
        if (language) form.append("language", language);
        if (prompt) form.append("prompt", prompt);

        const headers: Record<string, string> = {
            Accept: "application/json"
        };
        if (resolved.apiKey) {
            headers.Authorization = `Bearer ${resolved.apiKey}`;
        }

        const response = await fetch(resolved.endpoint, {
            method: "POST",
            headers,
            body: form,
            redirect: "error",
            signal: AbortSignal.timeout(dictadoTimeoutMs)
        });

        const raw = await response.text();
        if (!response.ok) {
            return dictadoFailure(describeTranscriptionError(response.status, raw));
        }

        const text = extractTranscriptionText(raw);
        if (text === null) {
            return dictadoFailure("El servicio de dictado respondió sin texto reconocible.");
        }
        return { success: true, text, error: null };
    } catch (error) {
        const name = (error as { name?: unknown; } | null)?.name;
        if (name === "TimeoutError" || name === "AbortError") {
            return dictadoFailure("El servicio de dictado tardó demasiado en responder. Inténtalo de nuevo.");
        }
        return dictadoFailure("No se pudo conectar con el servicio de dictado. Comprueba tu conexión, la URL y el proveedor.");
    }
}
