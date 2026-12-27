/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";

import CordyPanel from "./components/CordyPanel";
import { startModules, stopModules } from "./modules";
import { ControlsToggleButton, compactDMBarPatches } from "./modules/compactDMBar";
import { entranceSoundsHelpers, entranceSoundsPatches } from "./modules/entranceSounds";
import { fakeDeafenButton, fakeDeafenPatches } from "./modules/fakeDeafen";
import { followUserAddIcon, followUserPatches } from "./modules/followUser";
import { handleQuestFluxEvent } from "./modules/quests/runtime";
import {
    betterActivitiesPatches,
    patchActivityList,
    showAllActivitiesComponent
} from "./modules/betterActivities";
import {
    betterBlockIgnorePatches,
    shouldDropIncomingMessage,
    shouldDropReaction,
    shouldHideCollapsedGroup,
    shouldHideMemberListRow,
    shouldHideRenderedMessage,
    useFilteredReactions,
    wrapMemberListRowHeight
} from "./modules/betterBlockIgnore";
import { notifyUserChangesFlux, notifyUserChangesPatches, renderNotifyUserChangesIndicator } from "./modules/notifyUserChanges";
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
    CONNECTION_OPEN: (data?: unknown) => {
        handleQuestFluxEvent("CONNECTION_OPEN", data);
        notifyUserChangesFlux.CONNECTION_OPEN?.(data);
    }
};

for (const event of questFluxEvents) {
    flux[event] = (data?: unknown) => handleQuestFluxEvent(event, data);
}

for (const [event, handler] of Object.entries(notifyUserChangesFlux)) {
    const existing = flux[event];
    flux[event] = existing
        ? (data?: unknown) => {
            existing(data);
            handler(data);
        }
        : handler;
}

export default definePlugin({
    name: "Cordy",
    description: "Suite modular de add-ons para Vencord con Misiones de Discord (Quests), indicador de dispositivo, personalización del icono y colores de Discord, dictado por voz con transcripción, y doce add-ons comunitarias adaptadas que se activan por separado.",
    tags: ["Utility", "Customisation", "Chat", "Voice"],
    searchTerms: [
        "cordy", "quests", "misiones", "orbs", "orbes", "suite", "addons", "dispositivo", "device", "plataforma",
        "fakedeafen", "sordera", "voicechatutilities", "betteractivities", "followuser", "notifyuserchanges",
        "channeltabs", "hotkeynav", "minimalcallbar", "betterblockignore", "compactdmbar", "entrancesounds", "antirickroll",
        "personalizacion", "icono", "colores", "paleta", "tema", "theme", "icon", "customizacion", "customization",
        "dictado", "voz", "voz a texto", "speech", "stt", "whisper", "transcribir", "microfono", "micrófono"
    ],
    authors: [{ name: "Chico-Estudioso", id: 144903323n }],
    dependencies: ["ChatInputButtonAPI"],
    settings,
    settingsAboutComponent: CordyPanel,
    patches: [
        ...fakeDeafenPatches,
        ...followUserPatches,
        ...betterActivitiesPatches,
        ...compactDMBarPatches,
        ...betterBlockIgnorePatches,
        ...entranceSoundsPatches,
        ...notifyUserChangesPatches
    ],
    // Helpers usados por los parches de los módulos comunitarios.
    fakeDeafenButton,
    followUserAddIcon,
    patchActivityList,
    showAllActivitiesComponent,
    ControlsToggleButton,
    shouldHideCollapsedGroup,
    shouldHideRenderedMessage,
    shouldDropIncomingMessage,
    shouldDropReaction,
    shouldHideMemberListRow,
    useFilteredReactions,
    wrapMemberListRowHeight,
    renderNotifyUserChangesIndicator,
    ...entranceSoundsHelpers,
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
