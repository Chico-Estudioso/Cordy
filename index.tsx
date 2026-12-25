/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";

import CordyPanel from "./components/CordyPanel";
import { startModules, stopModules } from "./modules";
import { handleQuestFluxEvent } from "./modules/quests/runtime";
import { settings } from "./settings";

const logger = new Logger("Cordy");

const questFluxEvents = [
    "QUESTS_ENROLL_SUCCESS",
    "QUESTS_ENROLL_FAILURE",
    "QUESTS_CLAIM_REWARD_SUCCESS",
    "QUESTS_CLAIM_REWARD_FAILURE",
    "QUESTS_SEND_HEARTBEAT_SUCCESS",
    "QUESTS_SEND_HEARTBEAT_FAILURE",
    "QUESTS_USER_STATUS_UPDATE",
    "QUESTS_USER_COMPLETION_UPDATE",
    "QUESTS_FETCH_CURRENT_QUESTS_SUCCESS",
    "QUESTS_FETCH_CURRENT_QUESTS_FAILURE",
    "QUESTS_SELECT_TASK_PLATFORM",
    "QUESTS_UPDATE_OPTIMISTIC_PROGRESS",
    "QUESTS_RESET_OPTIMISTIC_PROGRESS",
    "QUESTS_PREVIEW_UPDATE_SUCCESS"
] as const;

const flux: Record<string, (data?: unknown) => void> = {
    CONNECTION_OPEN: () => handleQuestFluxEvent("CONNECTION_OPEN")
};

for (const event of questFluxEvents) {
    flux[event] = (data?: unknown) => handleQuestFluxEvent(event, data);
}

export default definePlugin({
    name: "Cordy",
    description: "Suite modular de add-ons para Vencord con Misiones de Discord (Quests) configurables e indicador de dispositivo en mensajes.",
    tags: ["Utility", "Customisation"],
    searchTerms: ["cordy", "quests", "misiones", "orbs", "orbes", "suite", "addons", "dispositivo", "device", "plataforma"],
    authors: [{ name: "Chico-Estudioso", id: 144903323n }],
    settings,
    settingsAboutComponent: CordyPanel,
    start() {
        logger.info("Cordy iniciado.");
        startModules();
    },
    stop() {
        logger.info("Cordy detenido.");
        stopModules();
    },
    flux
});
