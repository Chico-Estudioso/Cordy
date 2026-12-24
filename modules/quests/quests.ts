/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Flux } from "@webpack/common";

import type { Quest, QuestRewardsConfig, QuestTaskConfig, QuestUserStatus } from "./types";

export interface QuestStoreLike {
    quests: Map<string, unknown>;
    questEnrollmentBlockedUntil?: unknown;
    getName?: () => string;
    getQuest?: (id: string) => unknown;
}

let cachedStore: QuestStoreLike | null = null;

export function isRecord(value: unknown): value is Record<string, any> {
    return typeof value === "object" && value !== null;
}

export function asFiniteNumber(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function asTimestamp(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string") {
        const timestamp = Date.parse(value);
        return Number.isFinite(timestamp) ? timestamp : null;
    }
    if (value instanceof Date) {
        const timestamp = value.getTime();
        return Number.isFinite(timestamp) ? timestamp : null;
    }
    return null;
}

export function resetQuestStoreCache(): void {
    cachedStore = null;
}

function isQuest(value: unknown): value is Quest {
    return isRecord(value)
        && typeof value.id === "string"
        && /^\d{5,32}$/.test(value.id)
        && isRecord(value.config);
}

export function getQuestsStore(): QuestStoreLike | null {
    if (cachedStore && cachedStore.quests instanceof Map) return cachedStore;

    try {
        const stores = Flux.Store?.getAll?.();
        if (!Array.isArray(stores)) return null;

        const candidates: QuestStoreLike[] = [];
        for (const rawCandidate of stores) {
            const candidate = rawCandidate as unknown as Record<string, any>;
            if (!isRecord(candidate) || !(candidate.quests instanceof Map)) continue;

            const name = typeof candidate.getName === "function" ? String(candidate.getName()) : "";
            if (name.toLowerCase().includes("quest") || typeof candidate.getQuest === "function") {
                candidates.push(candidate as unknown as QuestStoreLike);
            }
        }

        const store = candidates.find(candidate => candidate.getName?.() === "QuestStore") ?? candidates[0] ?? null;
        if (store) cachedStore = store;
        return store;
    } catch {
        return null;
    }
}

export function getAllQuests(): Quest[] {
    const store = getQuestsStore();
    if (!store) return [];

    try {
        return Array.from(store.quests.values()).filter(isQuest);
    } catch {
        return [];
    }
}

export function getQuestById(id: string): Quest | null {
    const store = getQuestsStore();
    if (!store) return null;

    try {
        const quest = store.getQuest?.(id) ?? store.quests.get(id);
        return isQuest(quest) ? quest : null;
    } catch {
        const quest = store.quests.get(id);
        return isQuest(quest) ? quest : null;
    }
}

export function getConfigVersion(quest: Quest): number | null {
    return asFiniteNumber(quest.config.configVersion ?? quest.config.config_version);
}

export function getUserStatus(quest: Quest): QuestUserStatus | null {
    const status = quest.userStatus ?? quest.user_status;
    return isRecord(status) ? status : null;
}

export function getTaskConfig(quest: Quest): QuestTaskConfig | null {
    const version = getConfigVersion(quest);
    const config = quest.config;

    if (version === 1) {
        return config.taskConfig ?? config.task_config ?? config.taskConfigV2 ?? config.task_config_v2 ?? null;
    }

    return config.taskConfigV2 ?? config.task_config_v2 ?? config.taskConfig ?? config.task_config ?? null;
}

export function getRewardsConfig(quest: Quest): QuestRewardsConfig | null {
    return quest.config.rewardsConfig ?? quest.config.rewards_config ?? null;
}

export function getQuestTitle(quest: Quest): string {
    const raw = quest.config.messages?.questName
        ?? quest.config.messages?.quest_name
        ?? quest.config.messages?.gameTitle
        ?? quest.config.messages?.game_title
        ?? getApplicationName(quest);

    return typeof raw === "string" && raw.trim() ? raw.trim().slice(0, 200) : "Misión sin nombre";
}

export function getApplicationName(quest: Quest): string {
    const raw = quest.config.application?.name;
    return typeof raw === "string" && raw.trim() ? raw.trim().slice(0, 200) : "Aplicación desconocida";
}

export function getApplicationId(quest: Quest, taskName?: string): string | null {
    if (taskName) {
        const task = getTaskConfig(quest)?.tasks?.[taskName];
        if (isRecord(task) && Array.isArray(task.applications)) {
            for (const application of task.applications) {
                if (isRecord(application) && typeof application.id === "string" && /^\d{5,32}$/.test(application.id)) {
                    return application.id;
                }
            }
        }
    }

    const id = quest.config.application?.id;
    return typeof id === "string" && /^\d{5,32}$/.test(id) ? id : null;
}

export function getStartsAt(quest: Quest): number | null {
    return asTimestamp(quest.config.startsAt ?? quest.config.starts_at);
}

export function getExpiresAt(quest: Quest): number | null {
    return asTimestamp(quest.config.expiresAt ?? quest.config.expires_at);
}

export function isQuestActive(quest: Quest): boolean {
    const expiresAt = getExpiresAt(quest);
    const startsAt = getStartsAt(quest);
    const now = Date.now();
    return expiresAt !== null && expiresAt > now && (startsAt === null || startsAt <= now);
}

export function isEnrolled(quest: Quest): boolean {
    const status = getUserStatus(quest);
    return asTimestamp(status?.enrolledAt ?? status?.enrolled_at) !== null;
}

export function isCompleted(quest: Quest): boolean {
    const status = getUserStatus(quest);
    return asTimestamp(status?.completedAt ?? status?.completed_at) !== null;
}

export function isClaimed(quest: Quest): boolean {
    const status = getUserStatus(quest);
    return asTimestamp(status?.claimedAt ?? status?.claimed_at) !== null;
}

export function getProgressFromStatus(status: QuestUserStatus | null | undefined, taskName: string, configVersion: number | null): number {
    if (!status) return 0;

    const raw = configVersion === 1 && taskName === "STREAM_ON_DESKTOP"
        ? status.streamProgressSeconds ?? status.stream_progress_seconds
        : status.progress?.[taskName]?.value;

    const value = asFiniteNumber(raw);
    return value === null ? 0 : Math.max(0, value);
}

export function getTaskProgress(quest: Quest, taskName: string): number {
    return getProgressFromStatus(getUserStatus(quest), taskName, getConfigVersion(quest));
}

export function isStatusCompleted(status: QuestUserStatus | null | undefined): boolean {
    return asTimestamp(status?.completedAt ?? status?.completed_at) !== null;
}

export function getRewardSummary(quest: Quest): string | null {
    const rewards = getRewardsConfig(quest)?.rewards;
    if (!Array.isArray(rewards)) return null;

    let orbs = 0;
    const names: string[] = [];

    for (const reward of rewards) {
        if (!isRecord(reward)) continue;

        if (reward.type === 4 || reward.type == null) {
            const quantity = asFiniteNumber(
                reward.orb_quantity
                ?? reward.orbQuantity
                ?? reward.premium_orb_quantity
                ?? reward.premiumOrbQuantity
            );
            orbs += quantity ?? 0;
        }

        const messages = reward.messages;
        const name = isRecord(messages) ? messages.name ?? messages.name_with_article : null;
        if (typeof name === "string" && name.trim()) names.push(name.trim());
    }

    if (orbs > 0) return `+${orbs} Orbs`;
    if (names.length > 0) return names[0];
    return null;
}
