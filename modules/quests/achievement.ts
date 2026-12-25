/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import type { PluginNative } from "@utils/types";
import { RestAPI, UserStore } from "@webpack/common";

import { settings } from "../../settings";
import { formatError, getResponseBody } from "./api";
import { getApplicationId, isRecord } from "./quests";
import type { Quest } from "./types";
import type { TaskInfo } from "./tasks";

const logger = new Logger("Cordy.Quests.Achievement");

type CordyNative = PluginNative<typeof import("../../native")>;

interface DiscordSaysResult {
    success: boolean;
    error: string | null;
}

function isSnowflake(value: unknown): value is string {
    return typeof value === "string" && /^[1-9]\d{0,19}$/.test(value);
}

function getNativeHelper(): CordyNative | null {
    try {
        const helpers = (globalThis as any).VencordNative?.pluginHelpers?.Cordy;
        if (helpers && typeof helpers.discordSaysAchievement === "function") {
            return helpers as CordyNative;
        }
    } catch { }
    return null;
}

function getCurrentAccountId(): string | null {
    try {
        const id = (UserStore as any)?.getCurrentUser?.()?.id;
        return typeof id === "string" && id ? id : null;
    } catch {
        return null;
    }
}

function unwrapList(response: unknown): unknown[] {
    const body = getResponseBody(response);
    if (Array.isArray(response)) return response;
    if (Array.isArray(body)) return body;
    if (isRecord(body) && Array.isArray(body.tokens)) return body.tokens;
    return [];
}

function getGrantId(entry: unknown): string | null {
    if (!isRecord(entry)) return null;
    if (typeof entry.id === "string" && entry.id.trim()) return entry.id.trim();
    if (typeof entry.token_id === "string" && entry.token_id.trim()) return entry.token_id.trim();
    return null;
}

function getGrantApplicationId(entry: unknown): string | null {
    if (!isRecord(entry)) return null;
    const raw = isRecord(entry.application)
        ? entry.application.id
        : entry.application_id ?? entry.applicationId ?? entry.client_id ?? entry.clientId;
    return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

async function listApplicationGrantIds(appId: string): Promise<Set<string>> {
    const response = await RestAPI.get({ url: "/oauth2/tokens" });
    const ids = new Set<string>();
    for (const entry of unwrapList(response)) {
        const grantId = getGrantId(entry);
        if (grantId && getGrantApplicationId(entry) === appId) ids.add(grantId);
    }
    return ids;
}

async function revokeNewGrants(appId: string, before: Set<string>, accountId: string): Promise<void> {
    if (getCurrentAccountId() !== accountId) {
        logger.warn("La cuenta cambió durante el bypass de logro; no se revocaron concesiones OAuth.");
        return;
    }

    let after: Set<string>;
    try {
        after = await listApplicationGrantIds(appId);
    } catch (error) {
        logger.warn(`No se pudieron volver a listar las concesiones OAuth: ${formatError(error)}`);
        return;
    }

    for (const grantId of after) {
        if (before.has(grantId)) continue;
        if (!/^[A-Za-z0-9_-]+$/.test(grantId)) {
            logger.warn("Se omitió una concesión OAuth con un identificador inesperado.");
            continue;
        }
        if (getCurrentAccountId() !== accountId) {
            logger.warn("La cuenta cambió durante la limpieza de concesiones OAuth; se detuvo la limpieza.");
            return;
        }
        try {
            await RestAPI.del({ url: `/oauth2/tokens/${encodeURIComponent(grantId)}` });
            logger.info("Concesión OAuth temporal revocada tras completar el logro.");
        } catch (error) {
            logger.warn(`No se pudo revocar la concesión OAuth temporal: ${formatError(error)}`);
        }
    }
}

async function authorizeApplication(appId: string): Promise<string> {
    const scope = encodeURIComponent("identify applications.commands applications.entitlements");
    const response = await RestAPI.post({
        url: `/oauth2/authorize?response_type=code&client_id=${appId}&scope=${scope}`,
        body: {
            permissions: "0",
            authorize: true,
            integration_type: 1,
            location_context: {
                guild_id: "10000",
                channel_id: "10000",
                channel_type: 10000
            }
        }
    });

    const body = getResponseBody(response);
    const location = isRecord(body) && typeof body.location === "string" ? body.location : null;
    if (!location) throw new Error("Discord no devolvió una redirección de autorización OAuth.");

    let code: string | null = null;
    try {
        code = new URL(location).searchParams.get("code");
    } catch {
        const match = /[?&]code=([^&]+)/.exec(location);
        code = match ? decodeURIComponent(match[1]) : null;
    }

    if (!code || !/^[A-Za-z0-9]+$/.test(code)) {
        throw new Error("Discord no devolvió un código de autorización válido.");
    }
    return code;
}

async function getProxyTicket(appId: string): Promise<string> {
    let response: unknown;
    try {
        response = await RestAPI.post({
            url: `/applications/${appId}/proxy-tickets`,
            body: {}
        });
    } catch (error) {
        const body = isRecord(error) && isRecord(error.body) ? error.body : null;
        if (body && Number(body.code) === 50165) {
            throw new Error("La actividad está restringida por edad o retirada (código 50165).");
        }
        throw error;
    }

    const body = getResponseBody(response);
    const ticket = isRecord(body) && typeof body.ticket === "string" ? body.ticket : null;
    if (!ticket) throw new Error("Discord no devolvió un ticket de proxy para la actividad.");
    return ticket;
}

async function discordsaysDirect(
    appId: string,
    questId: string,
    target: number,
    code: string,
    proxyTicket: string
): Promise<DiscordSaysResult> {
    const timeout = AbortSignal.timeout(30_000);
    const referrer = new URL(`https://${appId}.discordsays.com/`);
    referrer.searchParams.set("instance_id", "example-cl-instance");
    referrer.searchParams.set("platform", "desktop");
    referrer.searchParams.set("discord_proxy_ticket", proxyTicket);

    const authResponse = await fetch(`https://${appId}.discordsays.com/.proxy/acf/authorize`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Discord-Quest-ID": questId,
            "Referer": referrer.toString()
        },
        body: JSON.stringify({ code }),
        redirect: "error",
        signal: timeout
    });

    if (!authResponse.ok) {
        return { success: false, error: `La autorización en Discord Says falló (HTTP ${authResponse.status}).` };
    }

    const authBody: unknown = await authResponse.json();
    const token = isRecord(authBody) && typeof authBody.token === "string" ? authBody.token : null;
    if (!token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
        return { success: false, error: "Discord Says devolvió un token de autorización inválido." };
    }

    const progressResponse = await fetch(`https://${appId}.discordsays.com/.proxy/acf/quest/progress`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Auth-Token": token,
            "X-Discord-Quest-ID": questId,
            "Referer": referrer.toString()
        },
        body: JSON.stringify({ progress: target, quest_id: questId }),
        redirect: "error",
        signal: timeout
    });

    if (!progressResponse.ok) {
        return { success: false, error: `El progreso en Discord Says falló (HTTP ${progressResponse.status}).` };
    }

    const progressBody: unknown = await progressResponse.json().catch(() => null);
    if (!isRecord(progressBody) || progressBody.status !== "ok") {
        return { success: false, error: "Discord Says no confirmó el progreso del logro." };
    }

    return { success: true, error: null };
}

async function submitDiscordSaysProgress(
    appId: string,
    questId: string,
    target: number,
    code: string,
    proxyTicket: string
): Promise<DiscordSaysResult> {
    const native = getNativeHelper();
    if (native) {
        try {
            return await native.discordSaysAchievement(appId, questId, target, code, proxyTicket);
        } catch (error) {
            return { success: false, error: `El proceso nativo falló: ${formatError(error)}` };
        }
    }

    try {
        return await discordsaysDirect(appId, questId, target, code, proxyTicket);
    } catch (error) {
        return {
            success: false,
            error: `No se pudo contactar con Discord Says desde el cliente (${formatError(error)}). En navegador puede bloquearlo la CSP; usa la app de escritorio con Vencord.`
        };
    }
}

/**
 * Completa ACHIEVEMENT_IN_ACTIVITY mediante el backend Discord Says de la actividad.
 * Requiere el ajuste explícito `achievementBypass`; revoca solo las concesiones OAuth
 * creadas durante este intento y nunca registra tokens, códigos ni tickets.
 */
export async function completeAchievementInActivity(quest: Quest, task: TaskInfo): Promise<void> {
    if (!settings.store.achievementBypass) {
        throw new Error("El bypass de logros por OAuth está desactivado. Actívalo en los ajustes de Cordy si aceptas el riesgo para tu cuenta.");
    }

    const appId = task.applicationId ?? getApplicationId(quest, task.name);
    if (!isSnowflake(appId)) throw new Error("La misión no indica una aplicación válida para el logro.");
    if (!isSnowflake(quest.id)) throw new Error("El identificador de la misión no es válido.");

    const accountId = getCurrentAccountId();
    if (!accountId) throw new Error("No se pudo identificar tu cuenta de Discord para limpiar la autorización temporal.");

    let before: Set<string>;
    try {
        before = await listApplicationGrantIds(appId);
    } catch (error) {
        throw new Error(`No se pudieron consultar las autorizaciones OAuth existentes: ${formatError(error)}`);
    }

    let attemptedAuthorize = false;
    try {
        attemptedAuthorize = true;
        const code = await authorizeApplication(appId);
        const proxyTicket = await getProxyTicket(appId);
        const result = await submitDiscordSaysProgress(appId, quest.id, task.target, code, proxyTicket);
        if (!result.success) {
            throw new Error(result.error ?? "Discord Says rechazó el progreso del logro.");
        }
        logger.info(`Logro de actividad completado mediante Discord Says para la misión ${quest.id}.`);
    } finally {
        if (attemptedAuthorize) {
            try {
                await revokeNewGrants(appId, before, accountId);
            } catch (error) {
                logger.warn(`Limpieza de OAuth no fatal: ${formatError(error)}`);
            }
        }
    }
}
