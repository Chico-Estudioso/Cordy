/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface QuestProgressEntry {
    value?: unknown;
    eventName?: unknown;
    event_name?: unknown;
    updatedAt?: unknown;
    updated_at?: unknown;
    completedAt?: unknown;
    completed_at?: unknown;
}

export interface QuestUserStatus {
    enrolledAt?: unknown;
    enrolled_at?: unknown;
    completedAt?: unknown;
    completed_at?: unknown;
    claimedAt?: unknown;
    claimed_at?: unknown;
    streamProgressSeconds?: unknown;
    stream_progress_seconds?: unknown;
    progress?: Record<string, QuestProgressEntry | undefined> | null;
}

export interface QuestTask {
    type?: unknown;
    target?: unknown;
    applications?: Array<{ id?: unknown; }> | null;
    externalIds?: unknown;
    external_ids?: unknown;
}

export interface QuestTaskConfig {
    joinOperator?: unknown;
    join_operator?: unknown;
    tasks?: Record<string, QuestTask | undefined> | null;
}

export interface QuestRewardsConfig {
    assignmentMethod?: unknown;
    assignment_method?: unknown;
    rewards?: unknown;
    platforms?: unknown;
    rewardsExpireAt?: unknown;
    rewards_expire_at?: unknown;
}

export interface QuestConfig {
    configVersion?: unknown;
    config_version?: unknown;
    startsAt?: unknown;
    starts_at?: unknown;
    expiresAt?: unknown;
    expires_at?: unknown;
    application?: { id?: unknown; name?: unknown; } | null;
    messages?: {
        questName?: unknown;
        quest_name?: unknown;
        gameTitle?: unknown;
        game_title?: unknown;
    } | null;
    taskConfig?: QuestTaskConfig | null;
    taskConfigV2?: QuestTaskConfig | null;
    task_config?: QuestTaskConfig | null;
    task_config_v2?: QuestTaskConfig | null;
    rewardsConfig?: QuestRewardsConfig | null;
    rewards_config?: QuestRewardsConfig | null;
}

export interface Quest {
    id: string;
    preview?: unknown;
    config: QuestConfig;
    userStatus?: QuestUserStatus | null;
    user_status?: QuestUserStatus | null;
}
