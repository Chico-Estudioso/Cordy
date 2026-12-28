/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import definePlugin from "@utils/types";

import CordyPanel from "./components/CordyPanel";
import { startModules, stopModules } from "./modules";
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
import {
    betterInvitesLurkable,
    betterInvitesPatches,
    betterInvitesRenderHeader,
    betterInvitesRenderTip
} from "./modules/betterInvites";
import {
    betterPollCanShowVoteCounts,
    betterPollDetailsPatches,
    betterPollTertiaryAction
} from "./modules/betterPollDetails";
import { ControlsToggleButton, compactDMBarPatches } from "./modules/compactDMBar";
import { contentWarningPatches, modifyContentWarning } from "./modules/contentWarning";
import { entranceSoundsHelpers, entranceSoundsPatches } from "./modules/entranceSounds";
import { exportMessagesGetContacts, exportMessagesPatches, exportMessagesRenderButton } from "./modules/exportMessages";
import { exportToMarkdownPatches } from "./modules/exportToMarkdown";
import { fakeDeafenButton, fakeDeafenPatches } from "./modules/fakeDeafen";
import {
    focusModeActive,
    focusModeDmWhitelist,
    focusModePatches,
    focusModeServerWhitelist,
    focusModeSetUpdatePrivateChannelReadStateStore,
    focusModeSetUpdateSortedGuildStore
} from "./modules/focusMode";
import { followUserAddIcon, followUserPatches } from "./modules/followUser";
import { ignoreCallsPatches, renderIgnore } from "./modules/ignoreCalls";
import { mediaPlaybackSpeedPatches, renderMediaPlaybackSpeed } from "./modules/mediaPlaybackSpeed";
import {
    messageLinkForwardTooltip,
    messageLinkMentionTooltip,
    messageLinkReplyTooltip,
    messageLinkTooltipPatches
} from "./modules/messageLinkTooltip";
import { notifyUserChangesFlux, notifyUserChangesPatches, renderNotifyUserChangesIndicator } from "./modules/notifyUserChanges";
import { handleQuestFluxEvent } from "./modules/quests/runtime";
import { modifyReplyPingMentions, replyPingControlPatches } from "./modules/replyPingControl";
import { isSplitLargeMessagesActive, splitLargeMessagesPatches } from "./modules/splitLargeMessages";
import {
    transmisionesGetStreamAudioBitrate,
    transmisionesGetVideoCodecs,
    transmisionesFixAnswer,
    transmisionesFindPreferredCodec,
    transmisionesPatches
} from "./modules/transmisiones";
import { renderUnreadCountBadge, unreadCountBadgePatches } from "./modules/unreadCountBadge";
import { renderZipPreview, zipPreviewFileClassName, zipPreviewPatches } from "./modules/zipPreview";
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
    description: "Suite modular de add-ons para Vencord con panel propio para buscar, activar y configurar cada módulo, con Misiones de Discord (Quests), indicador de dispositivo, personalización del icono y colores de Discord, dictado por voz con transcripción y treinta y una add-ons comunitarias y portadas que se activan por separado, incluida la mejora de transmisiones sin límite de calidad.",
    tags: ["Utility", "Customisation", "Chat", "Voice"],
    searchTerms: [
        "cordy", "panel", "interfaz", "ajustes", "configuracion", "configuración", "modulos", "módulos", "filtros",
        "quests", "misiones", "orbs", "orbes", "suite", "addons", "dispositivo", "device", "plataforma",
        "fakedeafen", "sordera", "voicechatutilities", "betteractivities", "followuser", "notifyuserchanges",
        "channeltabs", "hotkeynav", "minimalcallbar", "betterblockignore", "compactdmbar", "entrancesounds", "antirickroll",
        "personalizacion", "icono", "colores", "paleta", "tema", "theme", "icon", "customizacion", "customization",
        "dictado", "voz", "voz a texto", "speech", "stt", "whisper", "transcribir", "microfono", "micrófono",
        "betterpolldetails", "encuestas", "poll", "unreadcountbadge", "no leidos", "no leídos", "contador",
        "mediaplaybackspeed", "velocidad", "reproduccion", "reproducción", "replypingcontrol", "ping", "respuestas",
        "findreply", "buscar respuestas", "betterinvites", "invitaciones", "messagelinktooltip", "vista previa", "enlaces",
        "exportmessages", "exportar mensajes", "contactos", "downloadallattachments", "descargar adjuntos", "zip",
        "splitlargemessages", "dividir mensajes", "mensajes largos", "recentdmswitcher", "cambiar md", "ctrl tab",
        "voicerejoin", "reconectar", "ignorecalls", "ignorar llamadas", "llamadas",
        "transmisiones", "stream", "streaming", "transmitir", "compartir pantalla", "calidad", "bitrate", "nitro",
        "contentwarning", "aviso de contenido", "difuminar", "zippreview", "vista previa zip",
        "globalsearch", "búsqueda global", "buscar mensajes", "focusmode", "modo concentración", "concentracion",
        "exporttomarkdown", "markdown", "exportar canal"
    ],
    authors: [{ name: "Chico-Estudioso", id: 144903323n }],
    dependencies: ["ChatInputButtonAPI", "MessagePopoverAPI", "MessageEventsAPI"],
    settings,
    settingsAboutComponent: CordyPanel,
    patches: [
        ...fakeDeafenPatches,
        ...followUserPatches,
        ...betterActivitiesPatches,
        ...compactDMBarPatches,
        ...betterBlockIgnorePatches,
        ...entranceSoundsPatches,
        ...notifyUserChangesPatches,
        ...betterPollDetailsPatches,
        ...unreadCountBadgePatches,
        ...mediaPlaybackSpeedPatches,
        ...replyPingControlPatches,
        ...betterInvitesPatches,
        ...messageLinkTooltipPatches,
        ...exportMessagesPatches,
        ...splitLargeMessagesPatches,
        ...transmisionesPatches,
        ...ignoreCallsPatches,
        ...contentWarningPatches,
        ...zipPreviewPatches,
        ...focusModePatches,
        ...exportToMarkdownPatches
    ],
    // Helpers usados por los parches de los módulos.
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
    betterPollCanShowVoteCounts,
    betterPollTertiaryAction,
    renderUnreadCountBadge,
    renderMediaPlaybackSpeed,
    modifyReplyPingMentions,
    betterInvitesRenderTip,
    betterInvitesRenderHeader,
    betterInvitesLurkable,
    messageLinkMentionTooltip,
    messageLinkReplyTooltip,
    messageLinkForwardTooltip,
    exportMessagesGetContacts,
    exportMessagesRenderButton,
    isSplitLargeMessagesActive,
    transmisionesFindPreferredCodec,
    transmisionesFixAnswer,
    transmisionesGetStreamAudioBitrate,
    transmisionesGetVideoCodecs,
    renderIgnore,
    modifyContentWarning,
    renderZipPreview,
    zipPreviewFileClassName,
    focusModeActive,
    focusModeServerWhitelist,
    focusModeDmWhitelist,
    focusModeSetUpdateSortedGuildStore,
    focusModeSetUpdatePrivateChannelReadStateStore,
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
