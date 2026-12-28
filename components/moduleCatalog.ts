/*
 * Cordy, una suite de add-ons para Vencord
 * Catálogo visual del panel: origen, icono, categoría y ajustes de cada módulo.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { CordyIconName } from "./icons";

export type ModuleOrigin = "cordy" | "community" | "ported";
export type RestartRequirement = "none" | "full" | "partial";

export interface ModuleCatalogEntry {
    origin: ModuleOrigin;
    icon: CordyIconName;
    tags: string[];
    settings: string[];
    restart?: Exclude<RestartRequirement, "none">;
    /** El módulo pinta todos sus ajustes en su propio panel, sin controles genéricos. */
    ownSettings?: boolean;
}

export const ORIGIN_LABELS: Record<ModuleOrigin, string> = {
    cordy: "Propio",
    community: "Comunidad",
    ported: "Portada"
};

export const ORIGIN_GROUPS: { origin: ModuleOrigin; title: string; description: string; }[] = [
    { origin: "cordy", title: "Módulos propios", description: "Creados para Cordy" },
    { origin: "community", title: "Add-ons comunitarias", description: "Adaptadas de la comunidad" },
    { origin: "ported", title: "Add-ons portadas", description: "De Vencord, Equicord y otros proyectos" }
];

const PERSONALIZACION_SETTINGS = [
    "iconTemplate", "iconCustomImage", "iconColor", "iconScale", "iconGlow", "iconGlowColor",
    "iconGlowStrength", "iconAnimation", "iconOverlayCrown", "iconOverlayCatEars", "iconOverlayHalo",
    "iconOverlayGlasses", "iconOverlayBlush", "iconOverlaySparkles", "iconOverlayEmoji",
    "iconOverlayEmojiPosition", "iconOverlayOpacity", "uiColorPreset", "uiBackgroundColor",
    "uiSurfaceColor", "uiElevatedColor", "uiAccentColor", "uiAccentSecondaryColor", "uiTextColor",
    "uiMutedTextColor", "uiDangerColor", "uiSuccessColor", "uiWarningColor", "uiAccentGradient",
    "uiRadius", "uiCustomCss"
];

const CHANNEL_TABS_SETTINGS = [
    "tabBarPosition", "showServerIcon", "autoOpenDMs", "autoOpenMentions", "restoreTabs",
    "tabOverflowMode", "fontSize", "tabHeight", "iconSize", "tabGap", "tabPadding", "tabRadius",
    "bottomMargin", "animationSpeed", "tabMaxWidth", "closeButtonVisibility", "activeTabStyle",
    "doubleClickAction", "contextMenuMode", "tabsSubmenuPosition", "pinIconOpacity",
    "closeIconOpacity", "maxGroupIcons", "groupChipStyle", "emptyGroupBehavior",
    "keybind_nextTab", "keybind_nextTab_enabled", "keybind_prevTab", "keybind_prevTab_enabled",
    "keybind_closeTab", "keybind_closeTab_enabled", "keybind_nextTabBracket",
    "keybind_nextTabBracket_enabled", "keybind_prevTabBracket", "keybind_prevTabBracket_enabled",
    "keybind_tabByNumber", "keybind_tabByNumber_enabled", "keybind_groupTabs",
    "keybind_groupTabs_enabled", "keybind_ungroupTabs", "keybind_ungroupTabs_enabled"
];

const HOTKEY_NAV_SETTINGS = [
    "keybind_notificationLayer", "keybind_dmPositionalLayer", "keybind_serverPositionalLayer",
    "keybind_notificationLayer_enabled", "keybind_dmPositionalLayer_enabled",
    "keybind_serverPositionalLayer_enabled", "trackDms", "trackMentions", "trackRolePings",
    "trackEveryone", "priorityOrder", "keybind_channelNav_enabled", "keybind_channelNav",
    "channelNavMode", "channelTimeout", "includeCollapsedCategories", "treatFavoritesAsCategory",
    "alwaysShowHints", "showHintsOnModHold", "keycapSide", "keycapStyle", "keycapSize", "hintOpacity"
];

const MINIMAL_CALL_BAR_SETTINGS = [
    "displayMode", "showMic", "showDeafen", "showCamera", "showScreenshare", "showOverflow",
    "responsiveAvatars", "maxVisibleAvatars", "tooltipUsers", "tooltipDuration", "tooltipChannel",
    "hoverDelay", "clickAction", "expandWhenViewing", "showVoiceTextChat", "keepBarWhenExpanded",
    "keybind_cycleMode", "keybind_cycleMode_enabled", "keybind_expandCollapse",
    "keybind_expandCollapse_enabled"
];

export const MODULE_CATALOG: Record<string, ModuleCatalogEntry> = {
    quests: {
        origin: "cordy",
        icon: "quests",
        tags: ["misiones", "quests", "orbs", "orbes", "recompensas", "discord quests", "heartbeat", "logros"],
        settings: [
            "heartbeatInterval", "desktopHeartbeatInterval", "videoInterval", "jitter", "actionDelay",
            "attemptOnAnyPlatform", "playMode", "streamMode", "consoleMode", "achievementBypass",
            "achievementMode", "playSessionTail", "taskOrder", "showUnsupported"
        ]
    },
    "device-indicator": {
        origin: "cordy",
        icon: "device",
        tags: ["dispositivo", "device", "plataforma", "móvil", "movil", "escritorio", "navegador", "consola", "vr"],
        settings: ["deviceIndicatorStyle"]
    },
    personalizacion: {
        origin: "cordy",
        icon: "palette",
        tags: ["personalización", "personalizacion", "tema", "colores", "icono", "icono de inicio", "paleta", "css", "apariencia"],
        settings: PERSONALIZACION_SETTINGS,
        ownSettings: true
    },
    dictado: {
        origin: "cordy",
        icon: "mic",
        tags: ["dictado", "voz", "voz a texto", "micrófono", "microfono", "transcribir", "whisper", "openai", "groq"],
        settings: [
            "dictadoProvider", "dictadoApiKey", "dictadoModel", "dictadoCustomBaseUrl", "dictadoLanguage",
            "dictadoPrompt", "dictadoInsertMode", "dictadoMaxSeconds"
        ],
        ownSettings: true
    },
    fakeDeafen: {
        origin: "community",
        icon: "headphones",
        tags: ["sordera", "silencio", "simulado", "voz", "fakedeafen"],
        settings: ["fakeMute", "fakeDeafen", "showButton", "enableKeybind"],
        restart: "full"
    },
    voiceChatUtilities: {
        origin: "community",
        icon: "voiceChat",
        tags: ["voz", "canales", "miembros", "mover", "silenciar", "desconectar", "masivo"],
        settings: ["waitAfter", "waitSeconds"]
    },
    betterActivities: {
        origin: "community",
        icon: "activity",
        tags: ["actividades", "juegos", "spotify", "twitch", "perfil", "miembros"],
        settings: [
            "memberList", "betterActivitiesIconSize", "specialFirst", "renderGifs",
            "removeGameActivityStatus", "userPopout", "hideTooltip", "allActivitiesStyle"
        ],
        restart: "full"
    },
    followUser: {
        origin: "community",
        icon: "follow",
        tags: ["seguir", "usuario", "voz", "canal", "seguir usuario", "seguimiento"],
        settings: ["executeOnFollow", "onlyManualTrigger", "followLeave", "autoMoveBack", "channelFull"],
        restart: "full"
    },
    notifyUserChanges: {
        origin: "community",
        icon: "bell",
        tags: ["notificaciones", "avisos", "cambios", "usuarios", "estado", "avatar", "apodo", "historial"],
        settings: []
    },
    channelTabs: {
        origin: "community",
        icon: "tabs",
        tags: ["pestañas", "pestanas", "canales", "tabs", "barra", "atajos", "grupos"],
        settings: CHANNEL_TABS_SETTINGS
    },
    hotkeyNav: {
        origin: "community",
        icon: "keyboard",
        tags: ["atajos", "teclado", "navegación", "navegacion", "notificaciones", "canales", "pistas"],
        settings: HOTKEY_NAV_SETTINGS
    },
    minimalCallBar: {
        origin: "community",
        icon: "callBar",
        tags: ["llamada", "barra", "compacta", "voz", "minimal", "controles"],
        settings: MINIMAL_CALL_BAR_SETTINGS
    },
    betterBlockIgnore: {
        origin: "community",
        icon: "block",
        tags: ["bloqueados", "ignorados", "ocultar", "mensajes", "reacciones", "miembros", "block"],
        settings: [
            "hideBlockedMessages", "ignoreMessages", "applyToIgnoredUsers", "hideReactionsFromBlockedUsers",
            "hideRepliesToBlockedUsers", "hideMentionsOfBlockedUsers", "hideSidebarMembers"
        ],
        restart: "full"
    },
    compactDMBar: {
        origin: "community",
        icon: "sidebar",
        tags: ["barra", "mensajes directos", "md", "compacta", "iconos", "lateral"],
        settings: [],
        restart: "full"
    },
    entranceSounds: {
        origin: "community",
        icon: "volume",
        tags: ["sonidos", "entrada", "voz", "selector", "sonido de entrada", "soundboard"],
        settings: [],
        restart: "full"
    },
    antiRickroll: {
        origin: "community",
        icon: "music",
        tags: ["rickroll", "enlaces", "aviso", "musica", "video", "estafa"],
        settings: ["customLinks", "customVideoIds"]
    },
    transmisiones: {
        origin: "ported",
        icon: "broadcast",
        tags: [
            "transmisiones", "transmisión", "transmision", "stream", "streaming", "transmitir", "pantalla",
            "compartir pantalla", "directo", "calidad", "bitrate", "tope", "límite", "limite", "nitro",
            "screenshare", "screen share", "av1", "h264", "estéreo", "estereo"
        ],
        settings: ["transmisionesCalidadNitro", "transmisionesQuitarLimite", "transmisionesAv1"],
        restart: "full"
    },
    betterPollDetails: {
        origin: "ported",
        icon: "poll",
        tags: ["encuestas", "poll", "votos", "porcentajes", "resultados"],
        settings: []
    },
    unreadCountBadge: {
        origin: "ported",
        icon: "unread",
        tags: ["no leídos", "no leidos", "sin leer", "contador", "badge", "insignia", "canales", "hilos"],
        settings: ["unreadShowOnMutedChannels", "unreadNotificationCountLimit"]
    },
    mediaPlaybackSpeed: {
        origin: "ported",
        icon: "gauge",
        tags: ["velocidad", "reproducción", "reproduccion", "audio", "vídeo", "video", "mensajes de voz"],
        settings: ["mediaDefaultVoiceMessageSpeed", "mediaDefaultVideoSpeed", "mediaDefaultAudioSpeed"],
        restart: "full"
    },
    replyPingControl: {
        origin: "ported",
        icon: "replyPing",
        tags: ["ping", "respuestas", "menciones", "lista blanca", "lista negra", "reply"],
        settings: ["replyPingAlwaysOnReply", "replyPingWhitelist", "replyPingBlacklist"]
    },
    findReply: {
        origin: "ported",
        icon: "findReply",
        tags: ["buscar respuestas", "respuestas", "hilo", "navegador", "saltar", "reply"],
        settings: ["findReplyIncludePings", "findReplyIncludeAuthor", "findReplyHideButtonIfNoReply"]
    },
    betterInvites: {
        origin: "ported",
        icon: "invite",
        tags: ["invitaciones", "invite", "caducidad", "servidores", "descubribles", "explorar"],
        settings: []
    },
    messageLinkTooltip: {
        origin: "ported",
        icon: "tooltip",
        tags: ["vista previa", "enlaces", "mensajes", "tooltip", "reenvíos", "reenvios", "respuestas"],
        settings: ["messageLinkOnLink", "messageLinkOnReply", "messageLinkOnForward", "messageLinkDisplay"]
    },
    exportMessages: {
        origin: "ported",
        icon: "fileExport",
        tags: ["exportar", "mensajes", "texto", "contactos", "amigos", "json", "guardar"],
        settings: ["exportMessagesOpenFileAfterExport", "exportMessagesExportContacts"],
        restart: "partial"
    },
    downloadAllAttachments: {
        origin: "ported",
        icon: "download",
        tags: ["descargar", "adjuntos", "archivos", "zip", "download", "attachments"],
        settings: ["downloadAllFileTypes"]
    },
    splitLargeMessages: {
        origin: "ported",
        icon: "split",
        tags: ["dividir", "mensajes largos", "2000", "fragmentos", "límite", "limite", "split"],
        settings: ["splitSendDelay", "splitMode", "splitInSlowmode", "slowmodeMax"],
        restart: "partial"
    },
    recentDMSwitcher: {
        origin: "ported",
        icon: "switcher",
        tags: ["cambiar md", "mensajes directos", "ctrl tab", "recientes", "historial", "superposición"],
        settings: [
            "rdmsVisualStyle", "rdmsOverlayMode", "rdmsAmountOfUsers", "rdmsOverlayRowLength",
            "rdmsOverlayShowAvatars", "rdmsToastDurationMs"
        ]
    },
    voiceRejoin: {
        origin: "ported",
        icon: "rejoin",
        tags: ["reconectar", "voz", "llamada", "rejoin", "reiniciar", "último canal"],
        settings: ["voiceRejoinDelay", "voiceRejoinTimeout", "voiceRejoinPreventMode", "voiceRejoinApplyOnlyToDms"]
    },
    ignoreCalls: {
        origin: "ported",
        icon: "phoneOff",
        tags: ["ignorar llamadas", "llamadas", "bloquear", "usuarios", "grupos", "rechazar"],
        settings: ["ignoreCallsPermanentlyIgnoredUsers"]
    },
    contentWarning: {
        origin: "ported",
        icon: "eyeOff",
        tags: ["aviso de contenido", "difuminar", "palabras", "filtro", "ocultar", "content warning"],
        settings: ["contentWarningWords", "contentWarningOnClick"]
    },
    zipPreview: {
        origin: "ported",
        icon: "archive",
        tags: ["zip", "vista previa", "comprimir", "archivos", "adjuntos", "carpetas"],
        settings: []
    },
    globalSearch: {
        origin: "ported",
        icon: "globe",
        tags: ["búsqueda global", "buscar", "mensajes", "servidores", "dm", "lupa"],
        settings: []
    },
    focusMode: {
        origin: "ported",
        icon: "target",
        tags: ["modo concentración", "concentracion", "focus", "ocultar", "silencio", "listas blancas"],
        settings: ["focusModeServerWhitelist", "focusModeDmWhitelist"]
    },
    exportToMarkdown: {
        origin: "ported",
        icon: "markdown",
        tags: ["markdown", "exportar canal", "historial", "fechas", "backup", "archivo"],
        settings: [
            "exportMarkdownIncludeEmbeds", "exportMarkdownIncludeReactions", "exportMarkdownIncludeAttachments",
            "exportMarkdownIncludeEditHistory", "exportMarkdownIncludePinIndicator",
            "exportMarkdownIncludeSystemMessages", "exportMarkdownBatchDelay", "exportMarkdownDebugMode"
        ]
    }
};

export function getCatalogEntry(moduleId: string): ModuleCatalogEntry {
    return MODULE_CATALOG[moduleId] ?? { origin: "cordy", icon: "sparkles", tags: [], settings: [] };
}
