/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { IpcMainInvokeEvent } from "electron";

const allowedOrigins = new Set([
    "https://discord.com",
    "https://canary.discord.com",
    "https://ptb.discord.com"
]);
const requestTimeoutMs = 30_000;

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
