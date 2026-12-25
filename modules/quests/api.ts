/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { findByCode } from "@webpack";
import { ChannelStore, FluxDispatcher, GuildChannelStore, RestAPI, UserStore } from "@webpack/common";

import { getRewardsConfig, isRecord } from "./quests";
import type { Quest, QuestUserStatus } from "./types";

type NativeClaimQuestReward = (questId: string, platform: number, location: number) => Promise<unknown>;

let nativeClaim: NativeClaimQuestReward | null | undefined;

function getNativeClaim(): NativeClaimQuestReward | null {
    if (nativeClaim !== undefined) return nativeClaim;

    try {
        const candidate = findByCode(
            "QUESTS_CLAIM_REWARD_BEGIN",
            "QUESTS_CLAIM_REWARD_SUCCESS",
            "QUESTS_CLAIM_REWARD_FAILURE",
            "traffic_metadata_sealed"
        );

        nativeClaim = typeof candidate === "function" ? candidate as NativeClaimQuestReward : null;
    } catch {
        nativeClaim = null;
    }

    return nativeClaim;
}

export function getResponseBody(response: unknown): Record<string, any> | null {
    if (!isRecord(response)) return null;
    if (isRecord(response.body)) return response.body;
    return response;
}

export function extractUserStatus(response: unknown): QuestUserStatus | null {
    const body = getResponseBody(response);
    if (!body) return null;

    const nested = body.userStatus
        ?? body.user_status
        ?? body.questUserStatus
        ?? body.quest_user_status;

    if (isRecord(nested)) return nested as QuestUserStatus;
    if (isRecord(body.progress) || "enrolledAt" in body || "completedAt" in body || "claimedAt" in body) {
        return body as QuestUserStatus;
    }

    return null;
}

function getErrorBody(error: unknown): Record<string, any> | null {
    if (!isRecord(error)) return null;
    if (isRecord(error.body)) return error.body;
    if (isRecord(error.response)) {
        if (isRecord(error.response.body)) return error.response.body;
        if (isRecord(error.response.data)) return error.response.data;
    }
    return null;
}

export function getErrorStatus(error: unknown): number | null {
    if (!isRecord(error)) return null;

    const raw = error.status
        ?? error.statusCode
        ?? (isRecord(error.response) ? error.response.status ?? error.response.statusCode : null);

    if (typeof raw === "number" && Number.isInteger(raw)) return raw;
    if (typeof raw === "string" && /^\d{3}$/.test(raw)) return Number(raw);
    return null;
}

export function isTerminalQuestError(error: unknown): boolean {
    const status = getErrorStatus(error);
    return status !== null && [400, 401, 403, 404, 409, 410].includes(status);
}

export function formatError(error: unknown): string {
    if (error instanceof Error && error.name === "CaptchaCancelError") {
        return "Discord pidió una verificación CAPTCHA o se canceló el reclamo. Inténtalo de nuevo desde la ventana de Discord.";
    }

    const body = getErrorBody(error);

    if (body && (body.captcha_key || body.captchaKey)) {
        return "Discord pidió una verificación CAPTCHA. Completa la ventana de Discord para terminar la acción.";
    }

    const status = getErrorStatus(error);
    const code = isRecord(body) && (body.code ?? body.errorCode) != null
        ? String(body.code ?? body.errorCode)
        : isRecord(error) && error.code != null
            ? String(error.code)
            : null;

    const rawMessage = (isRecord(body) && typeof body.message === "string" && body.message.trim())
        ? body.message.trim()
        : error instanceof Error && error.message.trim()
            ? error.message.trim()
            : null;

    const parts: string[] = [];
    if (status !== null) parts.push(`HTTP ${status}`);
    if (rawMessage) parts.push(rawMessage);
    if (code) parts.push(`código ${code}`);

    const summary = parts.join(" · ");
    return (summary || "Error desconocido").slice(0, 400);
}

export async function enrollQuest(questId: string): Promise<unknown> {
    return RestAPI.post({
        url: `/quests/${questId}/enroll`,
        body: { location: 11, is_targeted: false }
    });
}

export async function sendHeartbeat(questId: string, body: Record<string, unknown>): Promise<unknown> {
    return RestAPI.post({
        url: `/quests/${questId}/heartbeat`,
        body
    });
}

export async function sendVideoProgress(questId: string, timestamp: number): Promise<unknown> {
    return RestAPI.post({
        url: `/quests/${questId}/video-progress`,
        body: { timestamp }
    });
}

function camelizeStatusEntry(entry: unknown): unknown {
    if (!isRecord(entry)) return entry;

    const normalized: Record<string, unknown> = { ...entry };
    if ("updated_at" in normalized && !("updatedAt" in normalized)) {
        normalized.updatedAt = normalized.updated_at;
        delete normalized.updated_at;
    }
    if ("completed_at" in normalized && !("completedAt" in normalized)) {
        normalized.completedAt = normalized.completed_at;
        delete normalized.completed_at;
    }
    return normalized;
}

export function normalizeUserStatusForStore(status: QuestUserStatus): Record<string, unknown> {
    const raw = status as Record<string, any>;
    const normalized: Record<string, unknown> = {
        ...raw,
        enrolledAt: raw.enrolledAt ?? raw.enrolled_at ?? null,
        completedAt: raw.completedAt ?? raw.completed_at ?? null,
        claimedAt: raw.claimedAt ?? raw.claimed_at ?? null,
        streamProgressSeconds: raw.streamProgressSeconds ?? raw.stream_progress_seconds ?? null
    };

    delete normalized.enrolled_at;
    delete normalized.completed_at;
    delete normalized.claimed_at;
    delete normalized.stream_progress_seconds;
    delete normalized.updated_at;

    if (isRecord(raw.progress)) {
        const progress: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(raw.progress)) {
            progress[key] = camelizeStatusEntry(entry);
        }
        normalized.progress = progress;
    }

    return normalized;
}

function dispatchHeartbeatSuccess(questId: string, status: QuestUserStatus | null): void {
    if (!status) return;

    try {
        FluxDispatcher.dispatch({
            type: "QUESTS_SEND_HEARTBEAT_SUCCESS",
            questId,
            userStatus: normalizeUserStatusForStore(status)
        });
    } catch {
        // El estado local del runtime sigue siendo la fuente de verdad si el store cambia de forma.
    }
}

export interface HeartbeatOptions {
    applicationId?: string | null;
    streamKey?: string | null;
    terminal?: boolean;
}

export interface HeartbeatResult {
    raw: unknown;
    status: QuestUserStatus | null;
}

export async function sendQuestHeartbeat(questId: string, options: HeartbeatOptions): Promise<HeartbeatResult> {
    const body: Record<string, unknown> = {
        terminal: Boolean(options.terminal)
    };

    if (options.applicationId) body.application_id = String(options.applicationId);
    if (options.streamKey) body.stream_key = options.streamKey;

    const response = await RestAPI.post({
        url: `/quests/${questId}/heartbeat`,
        body
    });

    const status = extractUserStatus(response);
    if (status) dispatchHeartbeatSuccess(questId, status);

    return { raw: response, status };
}

export async function resolveStreamKey(): Promise<string | null> {
    let ownerId: string | null = null;
    try {
        const currentUser = (UserStore as any)?.getCurrentUser?.();
        if (isRecord(currentUser) && typeof currentUser.id === "string") ownerId = currentUser.id;
    } catch { }

    if (!ownerId) return null;

    try {
        const privateChannels = (ChannelStore as any)?.getSortedPrivateChannels?.();
        if (Array.isArray(privateChannels) && privateChannels.length > 0) {
            const channelId = privateChannels[0]?.id;
            if (typeof channelId === "string" && channelId) return `call:${channelId}:${ownerId}`;
        }
    } catch { }

    try {
        const guilds = (GuildChannelStore as any)?.getAllGuilds?.();
        if (isRecord(guilds)) {
            for (const guild of Object.values(guilds)) {
                if (!isRecord(guild)) continue;
                const voiceChannels = Array.isArray(guild.VOCAL) ? guild.VOCAL : [];
                for (const entry of voiceChannels) {
                    const channel = isRecord(entry) ? entry.channel : null;
                    if (!isRecord(channel) || typeof channel.id !== "string" || !channel.id) continue;
                    const guildId = channel.guild_id ?? guild.id;
                    if (typeof guildId === "string" && guildId) {
                        return `guild:${guildId}:${channel.id}:${ownerId}`;
                    }
                }
            }
        }
    } catch { }

    try {
        const response = await RestAPI.get({ url: "/users/@me/channels" });
        const list = Array.isArray(response) ? response : isRecord(response) && Array.isArray(response.body) ? response.body : null;
        const channelId = list?.find(isRecord)?.id;
        if (typeof channelId === "string" && channelId) return `call:${channelId}:${ownerId}`;
    } catch { }

    try {
        const guildsResponse = await RestAPI.get({ url: "/users/@me/guilds" });
        const guilds = Array.isArray(guildsResponse)
            ? guildsResponse
            : isRecord(guildsResponse) && Array.isArray(guildsResponse.body)
                ? guildsResponse.body
                : [];
        for (const guild of guilds) {
            if (!isRecord(guild) || typeof guild.id !== "string" || !/^\d+$/.test(guild.id)) continue;

            const channelsResponse = await RestAPI.get({ url: `/guilds/${guild.id}/channels` });
            const channels = Array.isArray(channelsResponse)
                ? channelsResponse
                : isRecord(channelsResponse) && Array.isArray(channelsResponse.body)
                    ? channelsResponse.body
                    : [];

            let fallback: string | null = null;
            for (const channel of channels) {
                if (!isRecord(channel) || typeof channel.id !== "string" || !/^\d+$/.test(channel.id)) continue;
                if (channel.type === 2) return `guild:${guild.id}:${channel.id}:${ownerId}`;
                fallback ??= channel.id;
            }
            if (fallback) return `guild:${guild.id}:${fallback}:${ownerId}`;
        }
    } catch { }

    return null;
}

export async function startConsoleQuest(questId: string): Promise<unknown> {
    return RestAPI.post({
        url: `/quests/${questId}/console/start`
    });
}

export async function stopConsoleQuest(questId: string): Promise<void> {
    await RestAPI.post({
        url: `/quests/${questId}/console/stop`
    });
}

export interface PublicApplicationInfo {
    name: string;
    executableName: string;
    executableRelativePath: string;
    icon: string | null;
}

function sanitizeFileName(value: string): string {
    return value.replace(/[\\/:*?"<>|]/g, "").replace(/[<>]/g, "").trim();
}

export async function fetchPublicApplication(applicationId: string): Promise<PublicApplicationInfo | null> {
    try {
        const response = await RestAPI.get({
            url: `/applications/public?application_ids=${encodeURIComponent(applicationId)}`
        });

        let list: unknown;
        if (Array.isArray(response)) {
            list = response;
        } else if (isRecord(response) && Array.isArray(response.body)) {
            list = response.body;
        } else if (isRecord(response) && isRecord(response.body)) {
            list = [response.body];
        } else if (isRecord(response)) {
            list = [response];
        }

        if (!Array.isArray(list)) return null;

        const app = list.find(isRecord);
        if (!app) return null;

        const name = typeof app.name === "string" && app.name.trim() ? app.name.trim() : null;
        if (!name) return null;

        const executables = Array.isArray(app.executables) ? app.executables : [];
        const windowsExecutable = executables.find(entry => isRecord(entry) && entry.os === "win32")
            ?? executables.find(isRecord);

        const rawExecutablePath = windowsExecutable && typeof windowsExecutable.name === "string"
            ? windowsExecutable.name.trim()
            : "";
        const relativeSegments = rawExecutablePath
            .replace(/\\/g, "/")
            .split("/")
            .map(segment => sanitizeFileName(segment))
            .filter(segment => segment && segment !== "." && segment !== "..");

        let executableRelativePath = relativeSegments.join("/");
        let executableName = relativeSegments.at(-1) ?? "";

        if (!executableName) {
            const cleanAppName = sanitizeFileName(name) || "DiscordQuest";
            executableRelativePath = `${cleanAppName}/${cleanAppName}.exe`;
            executableName = `${cleanAppName}.exe`;
        }
        if (!/\.[a-z0-9]{2,5}$/i.test(executableName)) {
            executableName += ".exe";
            executableRelativePath = relativeSegments.length > 0
                ? [...relativeSegments.slice(0, -1), executableName].join("/")
                : `${sanitizeFileName(name) || "DiscordQuest"}/${executableName}`;
        }

        const icon = typeof app.icon === "string" && app.icon.trim() ? app.icon.trim() : null;

        return { name, executableName, executableRelativePath, icon };
    } catch {
        return null;
    }
}

const REWARD_CODE = 1;
const IN_GAME_REWARD = 2;
const COLLECTIBLE_REWARD = 3;
const VIRTUAL_CURRENCY_REWARD = 4;
const FRACTIONAL_PREMIUM_REWARD = 5;

function selectRewardModalKind(quest: Quest): "rewardCode" | "fractionalPremium" | "collectible" | "inGame" | "virtualCurrency" | null {
    const rewards = getRewardsConfig(quest)?.rewards;
    if (rewards == null) return "rewardCode";
    if (!Array.isArray(rewards)) return null;

    const types: number[] = [];
    for (const reward of rewards) {
        if (!isRecord(reward)) return null;
        const type = reward.type;
        if (typeof type !== "number" || !Number.isInteger(type) || type < REWARD_CODE || type > FRACTIONAL_PREMIUM_REWARD) {
            return null;
        }
        types.push(type);
    }

    // Orden de precedencia de Discord para recompensas mixtas.
    if (types.includes(FRACTIONAL_PREMIUM_REWARD)) return "fractionalPremium";
    if (types.includes(COLLECTIBLE_REWARD)) return "collectible";
    if (types.includes(IN_GAME_REWARD)) return "inGame";
    if (types.includes(VIRTUAL_CURRENCY_REWARD)) return "virtualCurrency";
    return "rewardCode";
}

function selectClaimPlatform(quest: Quest): number {
    const kind = selectRewardModalKind(quest);
    if (kind !== "inGame") return 0;

    const platforms = getRewardsConfig(quest)?.platforms;
    if (!Array.isArray(platforms)) return 0;

    const configured = platforms.find(value =>
        typeof value === "number"
        && Number.isInteger(value)
        && value >= 0
        && value <= 4
    );
    return typeof configured === "number" ? configured : 0;
}

function selectClaimLocation(quest: Quest): number {
    // Discord usa 25 para reclamar códigos de recompensa y 11 para el resto.
    return selectRewardModalKind(quest) === "rewardCode" ? 25 : 11;
}

export async function claimQuestReward(quest: Quest): Promise<void> {
    const platform = selectClaimPlatform(quest);
    const location = selectClaimLocation(quest);
    const native = getNativeClaim();

    const response = native
        ? await native(quest.id, platform, location)
        : await RestAPI.post({
            url: `/quests/${quest.id}/claim-reward`,
            body: { location, platform }
        });

    const body = getResponseBody(response);
    if (body && Array.isArray(body.errors) && body.errors.length > 0) {
        const firstError = body.errors[0];
        const detail = isRecord(firstError)
            ? firstError.message ?? firstError.code ?? "error desconocido"
            : firstError;
        throw new Error(`Discord devolvió un error al reclamar la recompensa: ${String(detail)}`);
    }
}
