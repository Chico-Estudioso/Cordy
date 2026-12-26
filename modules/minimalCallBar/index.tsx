/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MinimalCallBar de kamaras (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import "./style.css";
import "../compartido/animations.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { findByPropsLazy, findStoreLazy } from "@webpack";
import { ChannelRouter, ChannelStore, createRoot, FluxDispatcher, React } from "@webpack/common";

import { ensureKeybindRegistry, register as registerKeybind, unregister as unregisterKeybind } from "../compartido/keybinds";
import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { CompactBar } from "./components/CompactBar";
import { ControlButton } from "./components/ControlButton";
import { getSortedVoiceStates } from "./voiceParticipants";

// ─── Almacenes y acciones de carga diferida ──────────────────────────────────

const CallStore = findStoreLazy("CallStore") as {
    getCalls: () => Array<{ channelId: string; [key: string]: any }>;
    isCallActive: (channelId: string) => boolean;
};

const VoiceStateStore = findStoreLazy("VoiceStateStore") as {
    getVoiceStatesForChannel: (channelId: string) => Record<string, any>;
    /** NOTA: recibe un guildId (null para MD). Llamarlo sin argumentos siempre devuelve null. */
    getCurrentClientVoiceChannelId: (guildId: string | null) => string | null;
    getVoiceStateForUser: (userId: string) => { channelId?: string; connectedAt?: number; } | undefined;
    isCurrentClientInVoiceChannel: () => boolean;
};

const SelectedChannelStore = findStoreLazy("SelectedChannelStore") as {
    /** Canal al que estamos unidos (o uniéndonos) por voz: CV de servidor o llamada privada. Null si no estamos en voz. */
    getVoiceChannelId: () => string | null;
    getChannelId: () => string | null;
};

const GuildStore = findStoreLazy("GuildStore") as {
    getGuild: (guildId: string) => { name: string; } | undefined;
};

const SpeakingStore = findStoreLazy("SpeakingStore") as {
    isSpeaking: (userId: string) => boolean;
};

const RTCConnectionStore = findStoreLazy("RTCConnectionStore") as {
    isConnected: () => boolean;
    isDisconnected: () => boolean;
    getState: () => string;
    getChannelId: () => string | null;
    getGuildId: () => string | null;
    getAveragePing: () => number;
    getDuration: () => number;
};

const UserStore = findStoreLazy("UserStore") as {
    getCurrentUser: () => { id: string; } | undefined;
};

/** Controla el diseño durante la llamada, incluido si se renderiza el chat de texto del canal de voz. */
const ChannelRTCStore = findStoreLazy("ChannelRTCStore") as {
    getLayout: (channelId: string) => string;
    getChatOpen: (channelId: string) => boolean;
};

const ChannelRTCActions = findByPropsLazy("updateLayout", "updateChatOpen") as {
    updateLayout: (channelId: string, layout: string) => void;
    updateChatOpen: (channelId: string, open: boolean) => void;
};

const RTC_LAYOUT_NO_CHAT = "no-chat";
const RTC_LAYOUT_NORMAL = "normal";

const MediaEngineActions = findByPropsLazy("toggleSelfMute", "toggleSelfDeaf") as {
    toggleSelfMute: () => void;
    toggleSelfDeaf: () => void;
};

const VideoActions = findByPropsLazy("toggleVideo") as {
    toggleVideo: () => void;
};

const ScreenshareActions = findByPropsLazy("toggleScreenShare") as {
    toggleScreenShare: () => void;
};

const VoiceChannelActions = findByPropsLazy("selectVoiceChannel") as {
    selectVoiceChannel: (channelId: string) => void;
    disconnect: () => void;
};

// ─── Ajustes ─────────────────────────────────────────────────────────────────

export const settings = createCordySettings({
    displayMode: "displayMode",
    showMic: "showMic",
    showDeafen: "showDeafen",
    showCamera: "showCamera",
    showScreenshare: "showScreenshare",
    showOverflow: "showOverflow",
    responsiveAvatars: "responsiveAvatars",
    maxVisibleAvatars: "maxVisibleAvatars",
    tooltipUsers: "tooltipUsers",
    tooltipDuration: "tooltipDuration",
    tooltipChannel: "tooltipChannel",
    hoverDelay: "hoverDelay",
    clickAction: "clickAction",
    expandWhenViewing: "expandWhenViewing",
    showVoiceTextChat: "showVoiceTextChat",
    keepBarWhenExpanded: "keepBarWhenExpanded",
    keybind_cycleMode: "keybind_cycleMode",
    keybind_cycleMode_enabled: "keybind_cycleMode_enabled",
    keybind_expandCollapse: "keybind_expandCollapse",
    keybind_expandCollapse_enabled: "keybind_expandCollapse_enabled"
});

settings.def.displayMode.onChange = () => {
    if (isActive() && activeCallChannelId && overlayHidden) rebuildBar();
};
settings.def.expandWhenViewing.onChange = () => {
    if (!isActive()) return;
    manualOverride = false;
    applyAutoExpand();
};
settings.def.showVoiceTextChat.onChange = () => {
    if (!isActive()) return;
    if (settings.store.showVoiceTextChat) applyVoiceTextChat();
    else restoreVoiceTextChat();
};
settings.def.keepBarWhenExpanded.onChange = () => {
    if (!isActive()) return;
    if (!activeCallChannelId || overlayHidden) return;
    if (settings.store.keepBarWhenExpanded) injectBar();
    else void removeBar(true);
};

const KEYBIND_PLUGIN_ID = "Cordy.minimalCallBar";

function isActive(): boolean {
    return isCordySettingTrue("enableMinimalCallBar");
}

// ─── Estado a nivel de módulo ────────────────────────────────────────────────

export type ConnectionState = "connected" | "connecting" | "disconnected";

let barContainer: HTMLDivElement | null = null;
let barRoot: ReturnType<typeof createRoot> | null = null;
let overlayHidden = false;
let activeCallChannelId: string | null = null;
let activeGuildId: string | null = null;
let connectionState: ConnectionState = "disconnected";
let callStartedAt = 0;
let renderScheduled = false;
let renderRaf = 0;
let isConnectedToCall = false;
let minimizeButton: HTMLButtonElement | null = null;
let minimizeObserver: MutationObserver | null = null;
let minimizeObserverTarget: Element | null = null;
let removeBarInFlight: Promise<void> | null = null;
let cancelRemoveBarWait: (() => void) | null = null;
const pendingSelectTimers = new Set<ReturnType<typeof setTimeout>>();
/** Se incrementa en cada entrada, cambio o salida de sesión para que la limpieza asíncrona no pueda resucitar una barra obsoleta. */
let sessionEpoch = 0;
/** Recuerda el diseño RTC que sustituimos para poder restaurarlo al salir. */
let layoutOverride: { channelId: string; previous: string; } | null = null;
/** Se establece cuando el usuario alterna manualmente la superposición; suprime la expansión automática hasta que cambia la vista. */
let manualOverride = false;

// ─── Resolución de la sesión de voz ──────────────────────────────────────────

export interface VoiceSession {
    channelId: string;
    channel: any;
    guildId: string | null;
    /** Verdadero para canales de voz de servidores (tipo 2) y canales de escenario (tipo 13). */
    isGuildVoice: boolean;
    connection: ConnectionState;
}

function classifyConnection(channelId: string): ConnectionState {
    try {
        // RTC es autoritativo en cuanto existe una sesión multimedia para este canal exacto.
        if (RTCConnectionStore.getChannelId() === channelId && RTCConnectionStore.isConnected()) {
            return "connected";
        }
    } catch { /* almacén no listo */ }
    try {
        // Hemos seleccionado este canal para voz, pero RTC aún no se ha estabilizado.
        if (SelectedChannelStore.getVoiceChannelId() === channelId) return "connecting";
    } catch { /* almacén no listo */ }
    return "disconnected";
}

/**
 * Resuelve la sesión de voz que se debe mostrar, abarcando tanto canales de voz de
 * servidores como llamadas privadas y de grupo privado.
 *
 * SelectedChannelStore.getVoiceChannelId() es la fuente de verdad independiente del
 * servidor para "el canal en el que estamos": se establece tanto en CV de servidores
 * como en llamadas privadas, y se borra en el momento en que salimos. CallStore solo
 * conoce las llamadas privadas y de grupo privado, así que se usa únicamente como
 * alternativa para seguir mostrando una barra con opción de volver a una llamada
 * privada sonando o en curso a la que no estamos conectados.
 */
function resolveVoiceSession(): VoiceSession | null {
    let channelId: string | null = null;
    try { channelId = SelectedChannelStore.getVoiceChannelId(); } catch { /* almacén no listo */ }

    if (!channelId) {
        // Alternativa: una llamada privada o de grupo privado activa a la que no estamos conectados (opción para volver a unirse).
        try {
            for (const call of CallStore.getCalls()) {
                if (!CallStore.isCallActive(call.channelId)) continue;
                const ch = ChannelStore.getChannel(call.channelId);
                if (ch && (ch.type === 1 || ch.type === 3)) {
                    channelId = call.channelId;
                    break;
                }
            }
        } catch { /* almacenes no listos */ }
    }

    if (!channelId) return null;

    const channel = ChannelStore.getChannel(channelId);
    if (!channel) return null;

    const guildId = channel.guild_id ?? null;
    return {
        channelId,
        channel,
        guildId,
        isGuildVoice: channel.type === 2 || channel.type === 13,
        connection: classifyConnection(channelId),
    };
}

/** Marca de tiempo real de unión desde nuestro propio estado de voz, para que los temporizadores sobrevivan a recargas del plugin. */
function resolveCallStartedAt(channelId: string): number {
    try {
        const me = UserStore.getCurrentUser();
        const vs = me && VoiceStateStore.getVoiceStateForUser(me.id);
        if (vs?.channelId === channelId && vs.connectedAt) {
            // connectedAt está en segundos de época.
            return vs.connectedAt * 1000;
        }
    } catch { /* almacén no listo */ }
    return Date.now();
}

function getChannelName(channel: any): string {
    if (channel.name) return channel.name;
    if (channel.rawRecipients?.length) {
        return channel.rawRecipients.map((r: any) => r.global_name ?? r.username).join(", ");
    }
    return "Llamada";
}

function getGuildName(guildId: string | null): string | undefined {
    if (!guildId) return undefined;
    try { return GuildStore.getGuild(guildId)?.name; } catch { return undefined; }
}

function rejoinCall() {
    if (!activeCallChannelId) return;
    try {
        VoiceChannelActions.selectVoiceChannel(activeCallChannelId);
    } catch { /* ignorar */ }
}

function handleBarClick() {
    if (!isActive()) return;
    if (!isConnectedToCall && activeCallChannelId) {
        // Estado desconectado: navegar al canal de la llamada
        try {
            ChannelRouter.transitionToChannel(activeCallChannelId);
        } catch { /* ignorar */ }
        return;
    }
    // Estado conectado: seguir el ajuste clickAction
    if (settings.store.clickAction === "navigate" && activeCallChannelId) {
        try {
            ChannelRouter.transitionToChannel(activeCallChannelId);
        } catch { /* ignorar */ }
        return;
    }
    // toggleOverlay: navegar al canal de la llamada y luego mostrar la vista completa.
    //
    // Se expande deliberadamente en lugar de alternar: transitionToChannel despacha
    // CHANNEL_SELECT de forma síncrona, así que la expansión automática de onChannelSelect
    // puede haberse ejecutado ya cuando llegamos aquí. Alternar la contraería de inmediato
    // otra vez, dejando la superposición oculta y sin barra. La barra solo se puede pulsar
    // mientras está contraída, así que "expandir" es la única intención razonable.
    // Captura la intención *antes* de navegar: la expansión automática de onChannelSelect
    // se ejecuta de forma síncrona dentro de transitionToChannel y, de lo contrario,
    // cambiaría el estado justo debajo de nosotros.
    const wasExpanded = !overlayHidden;
    if (activeCallChannelId) {
        try {
            ChannelRouter.transitionToChannel(activeCallChannelId);
        } catch { /* ignorar */ }
    }
    // Se establece después de navegar: onChannelSelect restablece manualOverride.
    manualOverride = true;
    if (wasExpanded) collapseOverlay();
    else if (overlayHidden) expandOverlay();
}

// ─── Inyección de la barra ───────────────────────────────────────────────────

function getEffectiveMode(): "strip" | "tab" | "bottom" {
    const mode = settings.store.displayMode;
    // Alternativa del modo B: si el contenedor de channelTabs no está en el DOM, usar strip
    if (mode === "tab" && !document.querySelector("#vc-channelTabs-container")) {
        return "strip";
    }
    return mode as "strip" | "tab" | "bottom";
}

/**
 * La barra se muestra siempre que la vista completa de la llamada está oculta, o junto a
 * ella cuando el usuario ha optado por mantener ambas en pantalla a la vez.
 */
function barShouldBeVisible(): boolean {
    if (!activeCallChannelId) return false;
    return overlayHidden || settings.store.keepBarWhenExpanded;
}

function injectBar() {
    if (!isActive()) return;
    if (barContainer) return;
    // Evita que una limpieza asíncrona compita con una nueva inyección después de que la llamada ya terminó.
    if (!barShouldBeVisible()) return;

    const mode = getEffectiveMode();
    if (mode === "tab") return; // Modo B: channelTabs se encarga del renderizado mediante window.__minimalCallBar

    barContainer = document.createElement("div");
    barContainer.id = "vc-minimalCallBar-root";

    if (mode === "strip") {
        const page = document.querySelector('[class*="page_"]');
        if (!page) return;
        // Usa el orden CSS para quedar arriba junto a channelTabs (que usa order: -1)
        barContainer.style.order = "-1";
        const tabsContainer = page.querySelector("#vc-channelTabs-container");
        if (tabsContainer) {
            tabsContainer.after(barContainer);
        } else {
            page.insertBefore(barContainer, page.firstChild);
        }
    } else if (mode === "bottom") {
        const form = document.querySelector('[class*="channelTextArea_"]');
        if (!form) return;
        form.parentElement?.insertBefore(barContainer, form);
    }

    barRoot = createRoot(barContainer);

    // Animación de entrada
    barContainer.classList.add("vc-anim-slideUp");
    barContainer.addEventListener("animationend", () => {
        barContainer?.classList.remove("vc-anim-slideUp");
    }, { once: true });

    renderBar();
}

function renderBar() {
    if (!barRoot || !activeCallChannelId) return;

    const channel = ChannelStore.getChannel(activeCallChannelId);
    if (!channel) return;

    const mode = getEffectiveMode();
    if (mode === "tab") return;

    let ping = 0;
    try { ping = RTCConnectionStore.getAveragePing(); } catch { /* no listo */ }

    barRoot.render(
        <ErrorBoundary>
            <CompactBar
                channelId={activeCallChannelId}
                channelName={getChannelName(channel)}
                guildName={getGuildName(activeGuildId)}
                callStartedAt={callStartedAt}
                mode={mode as "strip" | "bottom"}
                isConnected={isConnectedToCall}
                connection={connectionState}
                ping={ping}
                onToggleOverlay={toggleOverlay}
                onRejoin={rejoinCall}
                onBarClick={handleBarClick}
            />
        </ErrorBoundary>
    );
}

/**
 * @param immediate Omite la animación de salida. Se usa cuando la vista completa de la llamada
 * ocupa el lugar de la barra: reproducir un desvanecido de 500 ms mientras la superposición
 * ya está en pantalla se percibe como un fallo visual.
 */
function cleanupBar(container: HTMLDivElement | null = barContainer, root: typeof barRoot = barRoot) {
    if (root) {
        try { root.unmount(); } catch { /* ignorar */ }
    }
    container?.remove();
    if (barRoot === root) barRoot = null;
    if (barContainer === container) barContainer = null;
}

function removeBar(immediate = false): Promise<void> {
    if (removeBarInFlight) {
        if (immediate) cancelRemoveBarWait?.();
        return removeBarInFlight;
    }
    if (!barContainer) return Promise.resolve();

    const container = barContainer;
    const root = barRoot;
    removeBarInFlight = (async () => {
        if (!immediate) {
            // Animación de salida: reproducirla y luego limpiar
            container.classList.add("vc-anim-fadeOut");
            await new Promise<void>(resolve => {
                let settled = false;
                let timeout: ReturnType<typeof setTimeout> | undefined;
                const finish = () => {
                    if (settled) return;
                    settled = true;
                    if (timeout) clearTimeout(timeout);
                    container.removeEventListener("animationend", finish);
                    if (cancelRemoveBarWait === finish) cancelRemoveBarWait = null;
                    resolve();
                };
                timeout = setTimeout(finish, 500); // alternativa por si animationend nunca se dispara
                container.addEventListener("animationend", finish, { once: true });
                cancelRemoveBarWait = finish;
            });
        }

        cleanupBar(container, root);
    })().finally(() => { removeBarInFlight = null; });
    return removeBarInFlight;
}

function scheduleRender() {
    if (!isActive() || renderScheduled) return;
    renderScheduled = true;
    renderRaf = requestAnimationFrame(() => {
        renderRaf = 0;
        renderScheduled = false;
        if (!isActive()) return;
        renderBar();
    });
}

// ─── Inyección del botón de minimizar ───────────────────────────────────────

function injectMinimizeButton() {
    // Descarta una referencia obsoleta a un botón que Discord ya quitó del DOM.
    if (minimizeButton && !minimizeButton.isConnected) minimizeButton = null;
    if (minimizeButton) return;

    const bottomControls = document.querySelector(
        '[class*="chat_"] > [class*="wrapper_"]:has([class*="callContainer_"]) [class*="bottomControls_"]'
    );
    if (!bottomControls) return;

    minimizeButton = document.createElement("button");
    minimizeButton.className = "vc-minimalCallBar-overlayMinimize";
    minimizeButton.title = "Minimizar a la barra compacta";
    minimizeButton.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20"><path d="M7.41 15.41L12 10.83L16.59 15.41L18 14L12 8L6 14L7.41 15.41Z"/></svg>';
    minimizeButton.addEventListener("click", (e) => {
        e.stopPropagation();
        collapseOverlay();
    });

    // Inyectar en los controles del borde derecho de la barra inferior
    const rightEdge = bottomControls.querySelectorAll('[class*="edgeControls_"]');
    const rightEdgeEl = rightEdge.length > 1 ? rightEdge[1] : rightEdge[0];
    if (rightEdgeEl) {
        rightEdgeEl.appendChild(minimizeButton);
    } else {
        bottomControls.appendChild(minimizeButton);
    }
}

function removeMinimizeButton() {
    if (minimizeButton) {
        minimizeButton.remove();
        minimizeButton = null;
    }
    if (minimizeObserver) {
        minimizeObserver.disconnect();
        minimizeObserver = null;
        minimizeObserverTarget = null;
    }
}

function startMinimizeObserver() {
    if (!isActive()) return;
    const chat = document.querySelector('[class*="chat_"]');
    if (!chat) return;
    // Discord cambia el contenedor del chat al navegar, lo que deja huérfano al observador sin avisar.
    if (minimizeObserver) {
        if (minimizeObserverTarget?.isConnected && minimizeObserverTarget === chat) return;
        minimizeObserver.disconnect();
    }
    minimizeObserverTarget = chat;

    minimizeObserver = new MutationObserver(() => {
        // Vuelve a inyectar si la superposición se recreó mientras estaba expandida
        if (!overlayHidden && activeCallChannelId && !minimizeButton?.isConnected) {
            minimizeButton = null;
            injectMinimizeButton();
        }
    });
    minimizeObserver.observe(chat, { childList: true, subtree: true });
}

// ─── Expandir y contraer la superposición ───────────────────────────────────

function collapseOverlay() {
    overlayHidden = true;
    document.body.classList.add("vc-minimalCallBar-hideOverlay");
    removeMinimizeButton();
    if (removeBarInFlight) {
        // Sigue en curso un desvanecido: barContainer no es null pero está condenado, así que
        // esperar a la limpieza es la única forma de evitar acabar con la superposición oculta
        // y sin barra.
        const epoch = sessionEpoch;
        void removeBarInFlight.then(() => {
            if (epoch === sessionEpoch) injectBar();
        });
    } else if (!barContainer) {
        injectBar();
    }
}

function expandOverlay() {
    overlayHidden = false;
    document.body.classList.remove("vc-minimalCallBar-hideOverlay");

    if (settings.store.keepBarWhenExpanded) {
        // Ambas en pantalla: mantener la barra montada y solo engancharse a la vista de la llamada.
        injectBar();
        injectMinimizeButton();
        startMinimizeObserver();
        scheduleRender();
        return;
    }

    const epoch = sessionEpoch;
    void removeBar(true).then(() => {
        if (epoch !== sessionEpoch || overlayHidden) return;
        injectMinimizeButton();
        startMinimizeObserver();
    });
}

function toggleOverlay() {
    // Un cambio manual prevalece sobre la preferencia de expansión automática hasta la siguiente navegación.
    manualOverride = true;
    if (overlayHidden) {
        expandOverlay();
    } else {
        collapseOverlay();
    }
}

// ─── Cambio de modo ──────────────────────────────────────────────────────────

function cycleMode() {
    if (!isActive()) return;
    const modes = ["strip", "tab", "bottom"] as const;
    const current = settings.store.displayMode;
    const idx = modes.indexOf(current as any);
    const next = modes[(idx + 1) % modes.length];
    settings.store.displayMode = next;
    if (overlayHidden && activeCallChannelId) rebuildBar();
}

// ─── Manejadores de FluxDispatcher ───────────────────────────────────────────

/**
 * Todos los eventos que pueden iniciar, terminar, mover o interrumpir una sesión de voz.
 *
 * VOICE_CHANNEL_SELECT es el importante y antes faltaba: es el evento que Discord dispara
 * al unirse, salir o cambiar de canal de voz, y es la única señal para los canales de voz
 * de servidores (que nunca producen eventos CALL_*).
 */
const VOICE_EVENTS = [
    "VOICE_CHANNEL_SELECT",
    "RTC_CONNECTION_STATE",
    "CALL_CREATE",
    "CALL_UPDATE",
    "CALL_DELETE",
    "CHANNEL_DELETE",
    "GUILD_DELETE",
    "CONNECTION_CLOSED",
    "LOGOUT",
] as const;

/**
 * Los canales de voz de servidores usan por defecto el diseño RTC "no-chat", que pone una clase
 * `noChat_` en el elemento de contenido del chat y suprime por completo el chat de texto del
 * canal. Combinado con nuestro propio CSS que oculta la vista de la llamada, deja una página
 * realmente vacía: Discord no renderiza nada en absoluto.
 *
 * Cambiar el diseño a "normal" hace que Discord renderice el chat de texto propio del canal de
 * voz, de modo que el estado contraído muestra la barra compacta encima de un chat usable en
 * lugar de un espacio en blanco. El diseño anterior se recuerda y se restaura, ya que es el
 * estado por canal que Discord persiste.
 */
function applyVoiceTextChat() {
    if (!settings.store.showVoiceTextChat) return;
    const channelId = activeCallChannelId;
    // Solo voz de servidor: las llamadas privadas ya renderizan su conversación.
    if (!channelId || !activeGuildId) return;
    try {
        const current = ChannelRTCStore.getLayout(channelId);
        if (current !== RTC_LAYOUT_NO_CHAT) return;
        layoutOverride = { channelId, previous: current };
        ChannelRTCActions.updateLayout(channelId, RTC_LAYOUT_NORMAL);
    } catch { /* almacén o acciones no listos */ }
}

function restoreVoiceTextChat() {
    if (!layoutOverride) return;
    const { channelId, previous } = layoutOverride;
    layoutOverride = null;
    try {
        // Revertir solo si nada más lo cambió mientras tanto.
        if (ChannelRTCStore.getLayout(channelId) === RTC_LAYOUT_NORMAL) {
            ChannelRTCActions.updateLayout(channelId, previous);
        }
    } catch { /* almacén o acciones no listos */ }
}

/** Verdadero cuando la barra compacta debe ceder ante la vista completa de la llamada de Discord en la sesión actual. */
function shouldAutoExpand(): boolean {
    if (!activeCallChannelId) return false;
    const pref = settings.store.expandWhenViewing;
    if (pref === "never") return false;
    if (pref === "guild" && !activeGuildId) return false;
    try {
        // Solo mientras se está mirando realmente el propio canal de la llamada.
        return SelectedChannelStore.getChannelId() === activeCallChannelId;
    } catch { return false; }
}

/** Aplica la preferencia de expansión automática salvo que el usuario la haya anulado manualmente. */
function applyAutoExpand() {
    if (!activeCallChannelId || manualOverride) return;
    const wantExpanded = shouldAutoExpand();
    if (wantExpanded && overlayHidden) {
        expandOverlay();
    } else if (!wantExpanded && !overlayHidden) {
        collapseOverlay();
    } else if (!barContainer && barShouldBeVisible()) {
        injectBar();
    }
}

/** Desmonta la barra y la vuelve a construir, ignorando el resultado si la sesión cambió mientras tanto. */
function rebuildBar() {
    const epoch = sessionEpoch;
    void removeBar().then(() => {
        if (epoch !== sessionEpoch) return;
        injectBar();
    });
}

function enterSession(session: VoiceSession) {
    sessionEpoch++;
    activeCallChannelId = session.channelId;
    activeGuildId = session.guildId;
    connectionState = session.connection;
    isConnectedToCall = session.connection === "connected";
    callStartedAt = resolveCallStartedAt(session.channelId);
    manualOverride = false;
    applyVoiceTextChat();

    if (shouldAutoExpand()) {
        overlayHidden = false;
        document.body.classList.remove("vc-minimalCallBar-hideOverlay");
        if (settings.store.keepBarWhenExpanded) injectBar();
        else void removeBar(true);
        injectMinimizeButton();
        startMinimizeObserver();
    } else {
        overlayHidden = true;
        document.body.classList.add("vc-minimalCallBar-hideOverlay");
        injectBar();
    }
}

function exitSession(immediate = false) {
    sessionEpoch++;
    restoreVoiceTextChat();
    activeCallChannelId = null;
    activeGuildId = null;
    connectionState = "disconnected";
    isConnectedToCall = false;
    overlayHidden = false;
    manualOverride = false;
    if (renderRaf) {
        cancelAnimationFrame(renderRaf);
        renderRaf = 0;
        renderScheduled = false;
    }
    for (const timer of pendingSelectTimers) clearTimeout(timer);
    pendingSelectTimers.clear();
    document.body.classList.remove("vc-minimalCallBar-hideOverlay");
    removeMinimizeButton();
    void removeBar(immediate);
}

/**
 * Punto único de reconciliación para cada evento relacionado con voz. Gestiona cuatro
 * transiciones: ninguno -> sesión (unirse), sesión -> otro canal (cambiar), cambio de
 * estado de conexión y sesión -> ninguno (salir / llamada terminada / canal o servidor eliminado).
 */
function syncVoiceState() {
    if (!isActive()) return;
    try {
        const session = resolveVoiceSession();

        if (!session) {
            if (activeCallChannelId) exitSession();
            return;
        }

        if (!activeCallChannelId) {
            enterSession(session);
            return;
        }

        if (session.channelId !== activeCallChannelId) {
            // Cambio de canal (salto de servidor a servidor, o directamente de una llamada a otra).
            // Intercambia el estado en el sitio en lugar de desmontar: el widget es el mismo,
            // solo cambió su sujeto, y un desmontaje animado aquí competiría con la nueva inyección.
            sessionEpoch++;
            restoreVoiceTextChat(); // devolver al canal antiguo su propio diseño
            activeCallChannelId = session.channelId;
            activeGuildId = session.guildId;
            connectionState = session.connection;
            isConnectedToCall = session.connection === "connected";
            callStartedAt = resolveCallStartedAt(session.channelId);
            manualOverride = false;
            applyVoiceTextChat();
            applyAutoExpand();
            scheduleRender();
            return;
        }

        // Mismo canal: reconciliar el estado de conexión.
        const prev = connectionState;
        connectionState = session.connection;
        isConnectedToCall = session.connection === "connected";

        if (prev !== connectionState) {
            if (prev !== "connected" && connectionState === "connected") {
                // Recién (re)conectado: tomar la marca de tiempo autoritativa de unión.
                callStartedAt = resolveCallStartedAt(session.channelId);
                manualOverride = false;
                applyAutoExpand();
            }
            scheduleRender();
        }

        activeGuildId = session.guildId;
    } catch { /* ignorar: lanzar una excepción desde un manejador de FluxDispatcher rompe la pasarela */ }
}

function onVoiceStateUpdate() {
    if (!isActive()) return;
    try {
        syncVoiceState();
        if (activeCallChannelId) scheduleRender();
    } catch { /* ignorar */ }
}

function scheduleSelectTask(epoch: number, task: () => void, delay = 100) {
    const timer = setTimeout(() => {
        pendingSelectTimers.delete(timer);
        if (!isActive() || epoch !== sessionEpoch) return;
        task();
    }, delay);
    pendingSelectTimers.add(timer);
}

function onChannelSelect() {
    if (!isActive()) return;
    try {
        syncVoiceState();
        if (!activeCallChannelId) return;

        // Navegar hacia o desde el canal de la llamada vuelve a activar la preferencia de expansión automática.
        manualOverride = false;
        // Discord recalcula el diseño RTC en CHANNEL_SELECT, así que vuelve a aplicarlo.
        applyVoiceTextChat();
        applyAutoExpand();

        const epoch = sessionEpoch;
        if (!overlayHidden) {
            // Expandida: Discord reconstruye la vista de la llamada al navegar, así que vuelve a enganchar nuestros hooks en ella.
            scheduleSelectTask(epoch, () => {
                if (!activeCallChannelId || overlayHidden) return;
                injectMinimizeButton();
                startMinimizeObserver();
                // La navegación puede destruir el contenedor de la barra incluso mientras está expandida.
                if (settings.store.keepBarWhenExpanded && !barContainer?.isConnected) {
                    void removeBar(true).then(injectBar);
                }
            });
            return;
        }
        // Volver a inyectar la barra tras navegar solo si Discord destruyó nuestro contenedor
        scheduleSelectTask(epoch, () => {
            if (!activeCallChannelId || !overlayHidden) return;
            if (barContainer?.isConnected) {
                scheduleRender(); // el contenedor sigue siendo válido, solo hay que volver a renderizar
            } else {
                rebuildBar();
            }
        });
    } catch { /* ignorar */ }
}

// ─── API del modo B (para la integración con channelTabs) ────────────────────

function exposeTabAPI() {
    (window as any).__minimalCallBar = {
        isActive: () => isActive() && overlayHidden && activeCallChannelId !== null,
        isConnected: () => isActive() && isConnectedToCall,
        getConnectionState: () => connectionState,
        getCallInfo: () => {
            if (!isActive() || !activeCallChannelId) return null;
            const channel = ChannelStore.getChannel(activeCallChannelId);
            const voiceStates = getSortedVoiceStates(activeCallChannelId, activeGuildId);
            let ping = 0;
            try { ping = RTCConnectionStore.getAveragePing(); } catch { /* no listo */ }
            return {
                channelId: activeCallChannelId,
                channelName: channel ? getChannelName(channel) : "Llamada",
                guildId: activeGuildId,
                guildName: getGuildName(activeGuildId),
                isGuildVoice: channel ? (channel.type === 2 || channel.type === 13) : false,
                callStartedAt,
                isConnected: isConnectedToCall,
                connection: connectionState,
                ping,
                participants: voiceStates.map((vs: any) => ({
                    userId: vs.userId,
                    muted: vs.selfMute || vs.mute,
                    deafened: vs.selfDeaf || vs.deaf,
                    video: vs.selfVideo ?? false,
                    streaming: vs.selfStream ?? false,
                    speaking: SpeakingStore?.isSpeaking?.(vs.userId) ?? false,
                })),
            };
        },
        controls: {
            toggleMute: () => MediaEngineActions.toggleSelfMute(),
            toggleDeafen: () => MediaEngineActions.toggleSelfDeaf(),
            toggleCamera: () => VideoActions.toggleVideo(),
            toggleScreenshare: () => ScreenshareActions.toggleScreenShare(),
            disconnect: () => VoiceChannelActions.disconnect(),
            rejoin: () => rejoinCall(),
        },
        CompactBar,
        ControlButton,
        settings,
    };
}

function removeTabAPI() {
    delete (window as any).__minimalCallBar;
}

// ─── Inicio, parada y módulo ────────────────────────────────────────────────

let startFallbackTimer: ReturnType<typeof setTimeout> | undefined;

export function startMinimalCallBar() {
    ensureKeybindRegistry();

    for (const event of VOICE_EVENTS) FluxDispatcher.subscribe(event, syncVoiceState);
    FluxDispatcher.subscribe("VOICE_STATE_UPDATES", onVoiceStateUpdate);
    FluxDispatcher.subscribe("CHANNEL_SELECT", onChannelSelect);

    exposeTabAPI();

    registerKeybind({
        plugin: KEYBIND_PLUGIN_ID,
        settings: settings as any,
        keybinds: {
            cycleMode: {
                action: "Cambiar modo de visualización",
                defaultKeys: "ctrl+shift+KeyM",
                defaultEnabled: true,
                handler: () => cycleMode()
            },
            expandCollapse: {
                action: "Expandir o contraer la llamada",
                defaultKeys: "",
                defaultEnabled: false,
                handler: () => { if (isActive() && activeCallChannelId) toggleOverlay(); }
            }
        }
    });

    // Comprueba si ya estamos en una llamada o canal de voz al reactivar el módulo.
    startFallbackTimer = setTimeout(() => {
        startFallbackTimer = undefined;
        if (isActive()) syncVoiceState();
    }, 500);
}

export function stopMinimalCallBar() {
    if (startFallbackTimer) {
        clearTimeout(startFallbackTimer);
        startFallbackTimer = undefined;
    }
    for (const timer of pendingSelectTimers) clearTimeout(timer);
    pendingSelectTimers.clear();
    if (renderRaf) {
        cancelAnimationFrame(renderRaf);
        renderRaf = 0;
        renderScheduled = false;
    }
    cancelRemoveBarWait?.();

    for (const event of VOICE_EVENTS) FluxDispatcher.unsubscribe(event, syncVoiceState);
    FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", onVoiceStateUpdate);
    FluxDispatcher.unsubscribe("CHANNEL_SELECT", onChannelSelect);

    unregisterKeybind(KEYBIND_PLUGIN_ID);
    removeTabAPI();
    exitSession(true);
}

export const minimalCallBarModule: CordyModule = {
    id: "minimalCallBar",
    name: "MinimalCallBar",
    description: "Sustituye el panel grande de llamadas por una barra compacta de 32 px para llamadas privadas y canales de voz de servidores.",
    settingKey: "enableMinimalCallBar",
    conflicts: [
        {
            plugin: "MinimalCallBar",
            severity: "danger",
            reason: "El plugin individual MinimalCallBar modifica el mismo panel de llamadas y expone la misma API `window.__minimalCallBar`.",
            advice: "Mantén activo solo uno de los dos."
        },
        {
            plugin: "ChannelTabs",
            severity: "info",
            reason: "MinimalCallBar puede integrar su barra dentro de ChannelTabs cuando eliges el modo «Integrada en las pestañas».",
            advice: "Si usas el módulo ChannelTabs de Cordy, el modo de pestañas se integra automáticamente; si usas el plugin externo ChannelTabs, desactiva ChannelTabs de Cordy para no duplicar pestañas."
        },
        {
            plugin: "CallBar",
            severity: "warning",
            reason: "CallBar también sustituye el panel de llamadas por una barra compacta.",
            advice: "Usa solo una barra de llamada a la vez."
        }
    ],
    start() {
        startMinimalCallBar();
    },
    stop() {
        stopMinimalCallBar();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableMinimalCallBar"
                description="Barra de llamada compacta para canales de voz y mensajes directos, con controles de micrófono, auriculares, cámara, pantalla y menú adicional."
                authors="kamaras"
                license="GPL-3.0-or-later"
                notes={[
                    "La barra puede aparecer como franja superior, franja inferior o integrada en las pestañas de ChannelTabs.",
                    "Se integra con el registro interno de atajos de Cordy (teclas keybind_* de MinimalCallBar); no necesita settingsHub.",
                    "Expone window.__minimalCallBar solo mientras el módulo está activo y lo elimina al desactivarse."
                ]}
            >
                <MinimalCallBarPanel />
            </ModulePanel>
        );
    }
};

function MinimalCallBarPanel() {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
            <span style={{ fontSize: "0.85em", color: "var(--text-muted)" }}>
                Modo actual: {settings.store.displayMode ?? "strip"} · Sonido del chat de voz: {settings.store.showVoiceTextChat ? "sí" : "no"}.
            </span>
        </div>
    );
}
