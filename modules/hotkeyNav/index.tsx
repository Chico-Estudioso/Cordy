/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en HotkeyNav de kamaras (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import "./style.css";
import "../compartido/animations.css";

import { addMemberListDecorator, removeMemberListDecorator } from "@api/MemberListDecorators";
import { findStoreLazy } from "@webpack";
import {
    ChannelRouter,
    ChannelStore,
    FluxDispatcher,
    GuildChannelStore,
    GuildStore,
    NavigationRouter,
    ReadStateStore,
    SelectedChannelStore,
    SelectedGuildStore,
    Tooltip,
    useEffect,
    useState,
} from "@webpack/common";

import { ensureKeybindRegistry, onModifierHold, register as registerKeybind, unregister as unregisterKeybind } from "../compartido/keybinds";
import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue, useCordyModuleActive } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const settings = createCordySettings({
    keybind_notificationLayer: "keybind_notificationLayer",
    keybind_dmPositionalLayer: "keybind_dmPositionalLayer",
    keybind_serverPositionalLayer: "keybind_serverPositionalLayer",
    keybind_notificationLayer_enabled: "keybind_notificationLayer_enabled",
    keybind_dmPositionalLayer_enabled: "keybind_dmPositionalLayer_enabled",
    keybind_serverPositionalLayer_enabled: "keybind_serverPositionalLayer_enabled",
    trackDms: "trackDms",
    trackMentions: "trackMentions",
    trackRolePings: "trackRolePings",
    trackEveryone: "trackEveryone",
    priorityOrder: "priorityOrder",
    keybind_channelNav_enabled: "keybind_channelNav_enabled",
    keybind_channelNav: "keybind_channelNav",
    channelNavMode: "channelNavMode",
    channelTimeout: "channelTimeout",
    includeCollapsedCategories: "includeCollapsedCategories",
    treatFavoritesAsCategory: "treatFavoritesAsCategory",
    alwaysShowHints: "alwaysShowHints",
    showHintsOnModHold: "showHintsOnModHold",
    keycapSide: "keycapSide",
    keycapStyle: "keycapStyle",
    keycapSize: "keycapSize",
    hintOpacity: "hintOpacity"
});

const KEYBIND_PLUGIN_ID = "Cordy.hotkeyNav";

function isActive() {
    return isCordySettingTrue("enableHotkeyNav");
}

const PrivateChannelSortStore = findStoreLazy("PrivateChannelSortStore") as {
    getPrivateChannelIds: () => string[];
};

const SortedGuildStore = findStoreLazy("SortedGuildStore") as {
    getGuildFolders: () => { folderId: string | null; guildIds: string[]; }[];
};

const ChannelListStore = findStoreLazy("ChannelListStore") as {
    getGuild: (guildId: string) => {
        guildChannels: {
            getSortedNamedCategories: () => { id: string; record: { name: string }; isCollapsed: boolean; isMuted: boolean; shownChannelIds: string[]; }[];
            favoritesCategory: { isCollapsed: boolean; shownChannelIds: string[]; };
            noParentCategory: { shownChannelIds: string[]; };
        };
    } | undefined;
};

// ─── tipos ─────────────────────────────────────────────────────────────────

interface NotificationEntry {
    channelId: string;
    guildId: string | null;
    type: "dm" | "mention" | "role" | "everyone";
    timestamp: number;
}

// ─── utilidades ────────────────────────────────────────────────────────────

function parsePriority(str: string): string[] {
    return str.split(",").map(s => s.trim()).filter(Boolean);
}

function parseModifier(str: string): { ctrl: boolean; shift: boolean; alt: boolean; meta: boolean; } {
    const parts = str.toLowerCase().split("+").map(s => s.trim());
    return {
        ctrl: parts.includes("ctrl"),
        shift: parts.includes("shift"),
        alt: parts.includes("alt"),
        meta: parts.includes("meta"),
    };
}


// ─── NotificationTracker ───────────────────────────────────────────────────

const NotificationTracker = {
    _notifications: [] as NotificationEntry[],
    _listeners: new Set<() => void>(),

    rebuild() {
        if (!isActive()) {
            this._notifications = [];
            this._listeners.forEach(fn => fn());
            return;
        }
        const entries: NotificationEntry[] = [];
        const store = settings.store;

        // Mensajes directos (DM)
        if (store.trackDms) {
            const dmIds = PrivateChannelSortStore.getPrivateChannelIds();
            for (const channelId of dmIds) {
                if (ReadStateStore.hasUnread(channelId)) {
                    const oldestUnread = ReadStateStore.getOldestUnreadMessageId(channelId);
                    entries.push({
                        channelId,
                        guildId: null,
                        type: "dm",
                        timestamp: oldestUnread ? Number(BigInt(oldestUnread) >> 22n) + 1420070400000 : Date.now(),
                    });
                }
            }
        }

        // Canales de servidor — menciones (incluye @mention, @role, @everyone)
        if (store.trackMentions || store.trackRolePings || store.trackEveryone) {
            const guilds = GuildStore.getGuilds();
            for (const guildId of Object.keys(guilds)) {
                const channels = GuildChannelStore.getChannels(guildId);
                if (!channels?.SELECTABLE) continue;

                for (const { channel } of channels.SELECTABLE) {
                    const mentionCount = ReadStateStore.getMentionCount(channel.id);
                    if (mentionCount > 0) {
                        const oldestUnread = ReadStateStore.getOldestUnreadMessageId(channel.id);
                        entries.push({
                            channelId: channel.id,
                            guildId,
                            type: "mention",
                            timestamp: oldestUnread ? Number(BigInt(oldestUnread) >> 22n) + 1420070400000 : Date.now(),
                        });
                    }
                }
            }
        }

        // Ordenar por grupo de prioridad y luego cronológicamente
        const priority = parsePriority(store.priorityOrder);
        entries.sort((a, b) => {
            const pa = priority.indexOf(a.type);
            const pb = priority.indexOf(b.type);
            if (pa !== pb) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
            return a.timestamp - b.timestamp;
        });

        this._notifications = entries.slice(0, 9);
        this._listeners.forEach(fn => fn());
    },

    getNotifications(): NotificationEntry[] {
        return this._notifications;
    },

    getNotificationNumber(channelId: string): number | null {
        if (!isActive() || !settings.store.keybind_notificationLayer_enabled) return null;
        const idx = this._notifications.findIndex(e => e.channelId === channelId);
        return idx === -1 ? null : idx + 1;
    },

    getNotificationNumberByGuild(guildId: string): number | null {
        if (!isActive() || !settings.store.keybind_notificationLayer_enabled) return null;
        const idx = this._notifications.findIndex(e => e.guildId === guildId);
        return idx === -1 ? null : idx + 1;
    },

    getDmPosition(channelId: string): number | null {
        if (!isActive() || !settings.store.keybind_dmPositionalLayer_enabled && !settings.store.alwaysShowHints) return null;
        const dmIds = PrivateChannelSortStore.getPrivateChannelIds();
        const idx = dmIds.indexOf(channelId);
        return idx >= 0 && idx < 9 ? idx + 1 : null;
    },

    getServerPosition(guildId: string): number | null {
        if (!isActive() || !settings.store.keybind_serverPositionalLayer_enabled && !settings.store.alwaysShowHints) return null;
        const folders = SortedGuildStore.getGuildFolders();
        let pos = 0;
        for (const folder of folders) {
            for (const id of folder.guildIds) {
                if (id === guildId) return pos < 9 ? pos + 1 : null;
                pos++;
                if (pos >= 9) return null;
            }
        }
        return null;
    },

    forceNotify() {
        this._listeners.forEach(fn => fn());
    },

    subscribe(listener: () => void) {
        this._listeners.add(listener);
        return () => { this._listeners.delete(listener); };
    },
};

// ─── gancho (hook) ─────────────────────────────────────────────────────────

function useNotificationTracker() {
    const [, forceUpdate] = useState(0);

    useEffect(() => {
        return NotificationTracker.subscribe(() => forceUpdate(n => n + 1));
    }, []);

    return NotificationTracker;
}

// ─── componentes ───────────────────────────────────────────────────────────

const MOD_ABBREV: Record<string, string> = {
    ctrl: "C", control: "C", alt: "A", shift: "S", meta: "M", cmd: "M", super: "M",
};

function formatModifier(mod: string): string {
    return mod.split("+").map(s => s.trim().toLowerCase()).map(s =>
        MOD_ABBREV[s] ?? s.charAt(0).toUpperCase()
    ).join("+");
}

function isModHeld(modKey: string): boolean {
    const key = modKey.toLowerCase();
    if ((key === "ctrl" || key === "control") && currentHeldMods.ctrl) return true;
    if (key === "alt" && currentHeldMods.alt) return true;
    if (key === "shift" && currentHeldMods.shift) return true;
    if ((key === "meta" || key === "cmd" || key === "super") && currentHeldMods.meta) return true;
    return false;
}

// Formatea el modificador resaltando las teclas mantenidas (devuelve una cadena HTML para inyectar en el DOM)
function formatModifierHTML(mod: string): string {
    return mod.split("+").map(s => s.trim().toLowerCase()).map(s => {
        const abbrev = MOD_ABBREV[s] ?? s.charAt(0).toUpperCase();
        const held = isModHeld(s);
        return held
            ? `<span class="vc-hotkeyNav-keycap-held">${abbrev}</span>`
            : `<span class="vc-hotkeyNav-keycap-dim">${abbrev}</span>`;
    }).join("+");
}

function KeycapHint({ notifNum, positionalNum, layerType }: {
    notifNum: number | null;
    positionalNum: number | null;
    layerType: "dm" | "server";
}) {
    if (notifNum == null && positionalNum == null) return null;

    const side = settings.store.keycapSide;
    const className = `vc-hotkeyNav-keycap vc-hotkeyNav-keycap-${side}`;

    // Tecla combinada: notificación y posición a la vez
    if (notifNum != null && positionalNum != null) {
        const notifMod = formatModifier(settings.store.keybind_notificationLayer);
        const posMod = formatModifier(layerType === "dm"
            ? settings.store.keybind_dmPositionalLayer
            : settings.store.keybind_serverPositionalLayer);
        const tooltipText = `${notifMod}+${notifNum} (aviso) | ${posMod}+${positionalNum} (posición)`;

        return (
            <Tooltip text={tooltipText}>
                {(tooltipProps: any) => (
                    <div {...tooltipProps} className={className} style={{ pointerEvents: "auto" }}>
                        <span>{notifNum}</span>
                        <span className="vc-hotkeyNav-keycap-divider">{"\u2502"}</span>
                        <span className="vc-hotkeyNav-keycap-dim">{positionalNum}</span>
                    </div>
                )}
            </Tooltip>
        );
    }

    // Tecla única — muestra la combinación completa con las teclas mantenidas resaltadas
    const isNotif = notifNum != null;
    const num = notifNum ?? positionalNum;
    const rawMod = isNotif
        ? settings.store.keybind_notificationLayer
        : (layerType === "dm" ? settings.store.keybind_dmPositionalLayer : settings.store.keybind_serverPositionalLayer);
    const modParts = rawMod.split("+").map(s => s.trim().toLowerCase());
    const label = `${formatModifier(rawMod)}+${num}`;

    return (
        <Tooltip text={label}>
            {(tooltipProps: any) => (
                <div {...tooltipProps} className={className} style={{ pointerEvents: "auto" }}>
                    {modParts.map((part, i) => (
                        <span key={i}>
                            {i > 0 && "+"}
                            <span className={isModHeld(part) ? "vc-hotkeyNav-keycap-held" : "vc-hotkeyNav-keycap-dim"}>
                                {MOD_ABBREV[part] ?? part.charAt(0).toUpperCase()}
                            </span>
                        </span>
                    ))}
                    <span>+{num}</span>
                </div>
            )}
        </Tooltip>
    );
}

// Decorador de DM — se renderiza mediante la API MemberListDecorators
function DmKeycapDecorator({ channel }: { channel: any; }) {
    useNotificationTracker();
    const active = useCordyModuleActive("enableHotkeyNav");

    const channelId = channel?.id;
    if (!active || !channelId) return null;

    const notifNum = shouldShowLayer("notification") ? NotificationTracker.getNotificationNumber(channelId) : null;
    const positionalNum = shouldShowLayer("dm") ? NotificationTracker.getDmPosition(channelId) : null;

    if (notifNum == null && positionalNum == null) return null;

    return (
        <div className="vc-hotkeyNav-dm-decorator">
            <KeycapHint notifNum={notifNum} positionalNum={positionalNum} layerType="dm" />
        </div>
    );
}

// ─── Inyección DOM en la barra de servidores ───────────────────────────────

let guildObserver: MutationObserver | null = null;
let guildUpdateTimer: ReturnType<typeof setTimeout> | null = null;

function applyEntranceAnim() {
    if (!hintsJustAppeared) return;
    hintsJustAppeared = false;
    document.querySelectorAll(".vc-hotkeyNav-keycap").forEach(el => {
        el.classList.add("vc-hotkeyNav-keycap-entering");
        el.addEventListener("animationend", () => el.classList.remove("vc-hotkeyNav-keycap-entering"), { once: true });
    });
}

function updateGuildHints() {
    if (!isActive()) {
        document.querySelectorAll(".vc-hotkeyNav-guild-hint").forEach(el => el.remove());
        return;
    }
    const guildNav = document.querySelector('[aria-label="Servers sidebar"]') ?? document.querySelector("nav ul");
    if (!guildNav) return;

    // Eliminar las pistas existentes
    document.querySelectorAll(".vc-hotkeyNav-guild-hint").forEach(el => el.remove());

    const folders = SortedGuildStore.getGuildFolders();
    let pos = 0;

    outer: for (const folder of folders) {
        for (const guildId of folder.guildIds) {
            if (pos >= 9) break outer;

            const notifNum = shouldShowLayer("notification") ? NotificationTracker.getNotificationNumberByGuild(guildId) : null;
            const serverPos = shouldShowLayer("server") ? NotificationTracker.getServerPosition(guildId) : null;

            if (notifNum == null && serverPos == null) {
                pos++;
                continue;
            }

            // Buscar el elemento del icono del servidor — data-list-item-id está dentro de un SVG foreignObject
            const guildEl = document.querySelector(`[data-list-item-id="guildsnav___${guildId}"]`);
            if (!guildEl) {
                pos++;
                continue;
            }

            // Salir de la cadena de SVG foreignObject hasta un contenedor HTML normal
            // Cadena de ancestros: wrapper__6e9f8 > foreignObject > svg > wrapper_cc5dd2 > foreignObject > svg > wrapper_cc5dd2 > blobContainer
            // Necesitamos blobContainer o listItem — cualquier cosa fuera de todos los SVG
            let containerEl: HTMLElement | null = guildEl as HTMLElement;
            while (containerEl && (containerEl.closest("svg") || containerEl.closest("foreignObject"))) {
                containerEl = containerEl.parentElement;
            }
            if (!containerEl) {
                pos++;
                continue;
            }

            // Asegurar posicionamiento relativo
            if (getComputedStyle(containerEl).position === "static") {
                containerEl.style.position = "relative";
            }

            const hint = document.createElement("div");
            hint.className = "vc-hotkeyNav-guild-hint vc-hotkeyNav-keycap vc-hotkeyNav-keycap-" + settings.store.keycapSide;

            if (notifNum != null && serverPos != null) {
                const notifMod = formatModifier(settings.store.keybind_notificationLayer);
                const serverMod = formatModifier(settings.store.keybind_serverPositionalLayer);
                hint.innerHTML = `<span>${notifNum}</span><span class="vc-hotkeyNav-keycap-divider">\u2502</span><span class="vc-hotkeyNav-keycap-dim">${serverPos}</span>`;
                hint.title = `${notifMod}+${notifNum} (aviso) | ${serverMod}+${serverPos} (posición)`;
            } else {
                const isNotif = notifNum != null;
                const num = notifNum ?? serverPos;
                const rawMod = isNotif ? settings.store.keybind_notificationLayer : settings.store.keybind_serverPositionalLayer;
                hint.innerHTML = `${formatModifierHTML(rawMod)}+<span>${num}</span>`;
                hint.title = `${formatModifier(rawMod)}+${num}`;
            }

            containerEl.appendChild(hint);
            pos++;
        }
    }

    // Burbujas de notificaciones de DM sobre la barra de servidores — dentro de #guild-list-unread-dms.
    // Estructura: #guild-list-unread-dms > div(envoltorio de animación) > div(listItem)
    // El data-list-item-id está muy dentro del SVG foreignObject.
    if (shouldShowLayer("dm")) {
        const dmGroup = document.getElementById("guild-list-unread-dms");
        if (dmGroup) {
            const dmIds = PrivateChannelSortStore.getPrivateChannelIds();
            // Cada hijo directo de dmGroup es un envoltorio de animación que contiene una burbuja de DM
            for (const wrapper of Array.from(dmGroup.children)) {
                const dataEl = wrapper.querySelector("[data-list-item-id^='guildsnav___']");
                if (!dataEl) continue;

                const channelId = (dataEl.getAttribute("data-list-item-id") ?? "").replace("guildsnav___", "");
                const dmIdx = dmIds.indexOf(channelId);
                if (dmIdx === -1 || dmIdx >= 9) continue;

                // Añadir directamente al div envoltorio de animación (fuera del SVG)
                const containerEl = wrapper as HTMLElement;
                containerEl.style.position = "relative";

                const dmHint = document.createElement("div");
                dmHint.className = "vc-hotkeyNav-guild-hint vc-hotkeyNav-keycap vc-hotkeyNav-keycap-" + settings.store.keycapSide;
                const rawMod = settings.store.keybind_dmPositionalLayer;
                dmHint.innerHTML = `${formatModifierHTML(rawMod)}+<span>${dmIdx + 1}</span>`;
                dmHint.title = `${formatModifier(rawMod)}+${dmIdx + 1}`;
                containerEl.appendChild(dmHint);
            }
        }
    }

    applyEntranceAnim();
}

function scheduleGuildUpdate() {
    if (guildUpdateTimer) clearTimeout(guildUpdateTimer);
    guildUpdateTimer = setTimeout(updateGuildHints, 100);
}

function startGuildObserver() {
    // Renderizado inicial
    updateGuildHints();

    // Vigilar cambios en el DOM de la barra de servidores
    const target = document.querySelector('[class*="guilds"]');
    if (!target) {
        console.warn("[HotkeyNav] No se encontró el elemento de la lista de servidores; observador de servidores desactivado");
        return;
    }
    guildObserver = new MutationObserver(scheduleGuildUpdate);
    guildObserver.observe(target, { childList: true, subtree: true });
}

function stopGuildObserver() {
    guildObserver?.disconnect();
    guildObserver = null;
    if (guildUpdateTimer) clearTimeout(guildUpdateTimer);
    guildUpdateTimer = null;
    document.querySelectorAll(".vc-hotkeyNav-guild-hint").forEach(el => el.remove());
}

// ─── Tipos y estado de navegación de canales ───────────────────────────────

interface CategoryInfo {
    categoryId: string | null; // null = sin categoría
    name: string;
    channels: { id: string; name: string; type: number; }[];
}

let activeCategoryIndex: number | null = null;
let categoryTimeout: ReturnType<typeof setTimeout> | null = null;
let channelObserver: MutationObserver | null = null;
let channelUpdateTimer: ReturnType<typeof setTimeout> | null = null;
let chordCategoryIndex: number | null = null;
let modHoldCleanup: (() => void) | undefined;

function getTargetGuildId(): string | null {
    return SelectedGuildStore.getGuildId() ?? SelectedGuildStore.getLastSelectedGuildId();
}

function resolveChannels(ids: string[]): { id: string; name: string; type: number; }[] {
    return ids
        .map(id => {
            const ch = ChannelStore.getChannel(id);
            return ch ? { id: ch.id, name: ch.name, type: ch.type } : null;
        })
        .filter((ch): ch is { id: string; name: string; type: number; } => ch != null)
        .slice(0, 9);
}

function getCategories(guildId: string): CategoryInfo[] {
    const guild = ChannelListStore.getGuild(guildId);
    if (!guild) return [];
    const gc = guild.guildChannels;
    const result: CategoryInfo[] = [];

    // 1. Favoritos como categoría virtual (configurable)
    if (settings.store.treatFavoritesAsCategory) {
        const favs = gc.favoritesCategory;
        if (favs?.shownChannelIds?.length > 0) {
            const channels = resolveChannels(favs.shownChannelIds);
            if (channels.length > 0) {
                result.push({
                    categoryId: "__favorites__",
                    name: "Favoritos",
                    channels,
                });
            }
        }
    }

    // 2. Categorías con nombre en orden visual
    const sorted = gc.getSortedNamedCategories();
    for (const cat of sorted) {
        if (result.length >= 9) break;
        if (cat.isCollapsed && !settings.store.includeCollapsedCategories) continue;

        const channelIds = cat.shownChannelIds ?? [];
        const channels = resolveChannels(channelIds);
        if (channels.length === 0) continue;

        result.push({
            categoryId: cat.id ?? null,
            name: cat.record?.name ?? "Sin nombre",
            channels: channels.slice(0, 9),
        });
    }

    // 3. Canales sin categoría al final
    if (result.length < 9) {
        const noParent = gc.noParentCategory;
        if (noParent?.shownChannelIds?.length > 0) {
            const channels = resolveChannels(noParent.shownChannelIds);
            if (channels.length > 0) {
                result.push({
                    categoryId: null,
                    name: "Sin categoría",
                    channels: channels.slice(0, 9),
                });
            }
        }
    }

    return result;
}

function exitCategoryState() {
    activeCategoryIndex = null;
    if (categoryTimeout) clearTimeout(categoryTimeout);
    categoryTimeout = null;
    scheduleChannelUpdate();
}

function enterCategoryState(catIndex: number) {
    activeCategoryIndex = catIndex;
    if (categoryTimeout) clearTimeout(categoryTimeout);
    categoryTimeout = setTimeout(exitCategoryState, settings.store.channelTimeout);
    scheduleChannelUpdate();
}

// ─── Inyección DOM en la lista de canales ──────────────────────────────────

function updateChannelHints() {
    if (!isActive()) {
        document.querySelectorAll(".vc-hotkeyNav-channel-hint").forEach(el => el.remove());
        document.querySelectorAll(".vc-hotkeyNav-cat-active").forEach(el => el.classList.remove("vc-hotkeyNav-cat-active"));
        document.querySelectorAll(".vc-hotkeyNav-cat-dimmed").forEach(el => el.classList.remove("vc-hotkeyNav-cat-dimmed"));
        return;
    }
    // Eliminar las pistas y estados existentes
    document.querySelectorAll(".vc-hotkeyNav-channel-hint").forEach(el => el.remove());
    document.querySelectorAll(".vc-hotkeyNav-cat-active").forEach(el => el.classList.remove("vc-hotkeyNav-cat-active"));
    document.querySelectorAll(".vc-hotkeyNav-cat-dimmed").forEach(el => el.classList.remove("vc-hotkeyNav-cat-dimmed"));

    if (!shouldShowLayer("channel") && activeCategoryIndex == null) return;

    const guildId = getTargetGuildId();
    if (!guildId) return;

    const categories = getCategories(guildId);
    const channelMod = formatModifier(settings.store.keybind_channelNav);
    const isStateful = settings.store.channelNavMode === "stateful";
    const inCategory = activeCategoryIndex != null;

    for (let catIdx = 0; catIdx < categories.length; catIdx++) {
        const cat = categories[catIdx];
        const catNum = catIdx + 1;

        for (let chIdx = 0; chIdx < cat.channels.length; chIdx++) {
            const ch = cat.channels[chIdx];
            const chNum = chIdx + 1;

            // Buscar el elemento del canal por data-list-item-id en la etiqueta <a>
            const channelLink = document.querySelector(`[data-list-item-id="channels___${ch.id}"]`);
            if (!channelLink) continue;

            // Subir hasta el contenedor <li> (containerDefault)
            const channelRow = channelLink.closest("li[class*='container']") ?? channelLink.closest("li") ?? channelLink.parentElement?.parentElement;
            if (!channelRow) continue;

            const containerEl = channelRow as HTMLElement;

            // Aplicar estados activo/atenuado en modo con estado
            if (isStateful && inCategory) {
                if (catIdx === activeCategoryIndex) {
                    containerEl.classList.add("vc-hotkeyNav-cat-active");
                } else {
                    containerEl.classList.add("vc-hotkeyNav-cat-dimmed");
                }
            }

            // Asegurar posicionamiento relativo para la superposición de la tecla
            if (getComputedStyle(containerEl).position === "static") {
                containerEl.style.position = "relative";
            }

            const hint = document.createElement("div");
            hint.className = "vc-hotkeyNav-channel-hint vc-hotkeyNav-keycap vc-hotkeyNav-keycap-" + settings.store.keycapSide;

            if (isStateful && inCategory && catIdx === activeCategoryIndex) {
                // Dentro de la categoría activa — mostrar solo el número de canal
                hint.innerHTML = `<span>${chNum}</span>`;
                hint.title = `Pulsa ${chNum} para navegar`;
            } else {
                // Mostrar notación con punto: mod+catNum.chNum
                const channelModHTML = formatModifierHTML(settings.store.keybind_channelNav);
                hint.innerHTML = `${channelModHTML}+<span class="vc-hotkeyNav-keycap-dim">${catNum}.</span><span>${chNum}</span>`;
                hint.title = `${channelMod}+${catNum} y luego ${chNum}`;
            }

            containerEl.appendChild(hint);
        }
    }

    applyEntranceAnim();
}

function scheduleChannelUpdate() {
    if (channelUpdateTimer) clearTimeout(channelUpdateTimer);
    channelUpdateTimer = setTimeout(updateChannelHints, 100);
}

function startChannelObserver() {
    // Retrasar el renderizado inicial para que Discord cargue la lista de canales
    if (channelUpdateTimer) clearTimeout(channelUpdateTimer);
    channelUpdateTimer = setTimeout(updateChannelHints, 500);

    // Vigilar cambios en el DOM — usar el área de contenido, ya que la lista de canales está dentro
    const target = document.querySelector('[class*="content"]');
    if (!target) {
        console.warn("[HotkeyNav] No se encontró el elemento de contenido; observador de canales desactivado");
        return;
    }
    channelObserver = new MutationObserver(scheduleChannelUpdate);
    channelObserver.observe(target, { childList: true, subtree: true });
}

function stopChannelObserver() {
    channelObserver?.disconnect();
    channelObserver = null;
    if (channelUpdateTimer) clearTimeout(channelUpdateTimer);
    channelUpdateTimer = null;
    activeCategoryIndex = null;
    if (categoryTimeout) clearTimeout(categoryTimeout);
    categoryTimeout = null;
    document.querySelectorAll(".vc-hotkeyNav-channel-hint").forEach(el => el.remove());
    document.querySelectorAll(".vc-hotkeyNav-cat-active").forEach(el => el.classList.remove("vc-hotkeyNav-cat-active"));
    document.querySelectorAll(".vc-hotkeyNav-cat-dimmed").forEach(el => el.classList.remove("vc-hotkeyNav-cat-dimmed"));
}

// ─── detección de modificadores mantenidos ─────────────────────────────────

// Rastrea qué capas deben mostrar pistas al mantener un modificador
let heldLayers: Set<string> = new Set(); // "notification" | "dm" | "server" | "channel"
let currentHeldMods: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean; } = { ctrl: false, alt: false, shift: false, meta: false };
let hintsJustAppeared = false; // true cuando cambian las capas — la animación de entrada se reproduce una vez

function modOverlaps(layerMod: string, held: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean; }): boolean {
    // Mostrar la capa si CUALQUIERA de los modificadores mantenidos forma parte de su combinación
    // p. ej., mantener Alt muestra las capas "alt", "alt+shift", "ctrl+alt"
    const parsed = parseModifier(layerMod);
    if (parsed.ctrl && held.ctrl) return true;
    if (parsed.alt && held.alt) return true;
    if (parsed.shift && held.shift) return true;
    if (parsed.meta && held.meta) return true;
    return false;
}

function updateHeldLayers(held: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean; }) {
    const newLayers = new Set<string>();
    const store = settings.store;

    if (store.keybind_notificationLayer_enabled && modOverlaps(store.keybind_notificationLayer, held)) newLayers.add("notification");
    if (store.keybind_dmPositionalLayer_enabled && modOverlaps(store.keybind_dmPositionalLayer, held)) newLayers.add("dm");
    if (store.keybind_serverPositionalLayer_enabled && modOverlaps(store.keybind_serverPositionalLayer, held)) newLayers.add("server");
    if (store.keybind_channelNav_enabled && modOverlaps(store.keybind_channelNav, held)) newLayers.add("channel");

    currentHeldMods = { ...held };

    // Actualizar solo si hay cambios
    const changed = newLayers.size !== heldLayers.size || [...newLayers].some(l => !heldLayers.has(l));
    if (changed) {
        const grew = newLayers.size > heldLayers.size;
        heldLayers = newLayers;
        hintsJustAppeared = grew; // animación de entrada solo al añadir capas
        // Forzar el redibujado de las pistas
        NotificationTracker.forceNotify(); // Redibujar el decorador de DM
        scheduleGuildUpdate();
        scheduleChannelUpdate();
    }
}


function shouldShowLayer(layer: string): boolean {
    if (!isActive()) return false;
    if (settings.store.alwaysShowHints) return true;
    return heldLayers.has(layer);
}

// ─── manejadores de eventos ────────────────────────────────────────────────

function onWindowBlur() {
    if (!isActive()) return;
    if (heldLayers.size > 0) {
        heldLayers.clear();
        NotificationTracker.forceNotify();
        scheduleGuildUpdate();
        scheduleChannelUpdate();
    }
}

function onReadStateChange() {
    if (!isActive()) return;
    NotificationTracker.rebuild();
    scheduleGuildUpdate();
    scheduleChannelUpdate();
}

function onGuildSelect() {
    if (!isActive()) return;
    exitCategoryState();
    scheduleChannelUpdate();
}

function flashNavigationTarget(channelId: string) {
    if (document.body.classList.contains("vc-anim-off")) return;
    // Pequeño retraso para que Discord renderice primero el canal como seleccionado
    setTimeout(() => {
        const row = document.querySelector(`[data-list-item-id="channels___${channelId}"]`);
        if (!row) return;
        row.classList.remove("vc-hotkeyNav-nav-flash"); // restablecer si ya está parpadeando
        void (row as HTMLElement).offsetWidth; // forzar reflujo para reiniciar la animación
        row.classList.add("vc-hotkeyNav-nav-flash");
        row.addEventListener("animationend", () => row.classList.remove("vc-hotkeyNav-nav-flash"), { once: true });
    }, 100);
}

// ─── Funciones manejadoras del registro ────────────────────────────────────

function handleNotificationJump(digit: number): void {
    if (!isActive()) return;
    const notifications = NotificationTracker.getNotifications();
    const entry = notifications[digit - 1];
    if (entry) {
        if (entry.guildId) {
            NavigationRouter.transitionToGuild(entry.guildId);
            ChannelRouter.transitionToChannel(entry.channelId);
        } else {
            ChannelRouter.transitionToChannel(entry.channelId);
        }
        flashNavigationTarget(entry.channelId);
    }
}

function handleDmPositionalJump(digit: number): void {
    if (!isActive()) return;
    const dmIds = PrivateChannelSortStore.getPrivateChannelIds();
    const channelId = dmIds[digit - 1];
    if (channelId) {
        ChannelRouter.transitionToChannel(channelId);
        flashNavigationTarget(channelId);
    }
}

function handleServerPositionalJump(digit: number): void {
    if (!isActive()) return;
    const folders = SortedGuildStore.getGuildFolders();
    let pos = 0;
    for (const folder of folders) {
        for (const guildId of folder.guildIds) {
            if (pos === digit - 1) {
                const lastChannel = SelectedChannelStore.getLastSelectedChannelId(guildId);
                if (lastChannel) {
                    NavigationRouter.transitionToGuild(guildId);
                    ChannelRouter.transitionToChannel(lastChannel);
                    flashNavigationTarget(lastChannel);
                } else {
                    NavigationRouter.transitionToGuild(guildId);
                }
                return;
            }
            pos++;
        }
    }
}

function handleChannelCategorySelect(digit: number): void {
    if (!isActive()) return;
    const guildId = getTargetGuildId();
    if (!guildId) return;

    const categories = getCategories(guildId);
    const catIdx = digit - 1;
    if (catIdx >= categories.length) return;

    if (settings.store.channelNavMode === "stateful") {
        enterCategoryState(catIdx);
        if (!SelectedGuildStore.getGuildId()) {
            NavigationRouter.transitionToGuild(guildId);
        }
    }
    // El modo de acorde lo gestiona el manejador de acordes del registro
}

// ─── keydown simplificado (solo gestiona dígitos sueltos con estado + Escape) ─

function onKeyDown(e: KeyboardEvent) {
    if (!isActive()) return;
    // Escape sale del estado de categoría de canal
    if (e.key === "Escape" && activeCategoryIndex != null) {
        e.preventDefault();
        exitCategoryState();
        return;
    }

    // Dígito suelto en modo de categoría con estado — seleccionar canal dentro de la categoría activa
    if (activeCategoryIndex != null && settings.store.keybind_channelNav_enabled) {
        const digitMatch = e.code.match(/^Digit([1-9])$/);
        if (!digitMatch) return;
        const noMods = !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey;
        if (noMods) {
            const num = parseInt(digitMatch[1]);
            const guildId = getTargetGuildId();
            if (guildId) {
                const categories = getCategories(guildId);
                const cat = categories[activeCategoryIndex];
                const ch = cat?.channels[num - 1];
                if (ch) {
                    e.preventDefault();
                    e.stopPropagation();
                    NavigationRouter.transitionToGuild(guildId);
                    ChannelRouter.transitionToChannel(ch.id);
                    flashNavigationTarget(ch.id);
                    exitCategoryState();
                    return;
                }
            }
            exitCategoryState();
        }
    }
}

// ─── módulo ────────────────────────────────────────────────────────────────

// ─── módulo ────────────────────────────────────────────────────────────────

export function startHotkeyNav() {
    ensureKeybindRegistry();
    NotificationTracker.rebuild();

    // Indicadores de mensajes directos mediante MemberListDecorators.
    addMemberListDecorator("cordyHotkeyNav", props => (
        <DmKeycapDecorator channel={props.channel} />
    ), "dms");

    startGuildObserver();
    startChannelObserver();

    FluxDispatcher.subscribe("MESSAGE_CREATE", onReadStateChange);
    FluxDispatcher.subscribe("CHANNEL_ACK", onReadStateChange);
    FluxDispatcher.subscribe("BULK_ACK", onReadStateChange);
    FluxDispatcher.subscribe("MESSAGE_DELETE", onReadStateChange);
    FluxDispatcher.subscribe("CHANNEL_SELECT", onGuildSelect);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onWindowBlur);

    modHoldCleanup = onModifierHold((mods) => {
        if (!isActive()) return;
        if (!settings.store.showHintsOnModHold && !settings.store.alwaysShowHints) return;
        updateHeldLayers(mods);
    });

    registerKeybind({
        plugin: KEYBIND_PLUGIN_ID,
        settings: settings as any,
        keybinds: {
            notificationLayer: {
                action: "Saltar a una notificación por número",
                defaultKeys: "ctrl+alt",
                defaultEnabled: true,
                handler: {
                    type: "layer" as const,
                    handler: (_e: KeyboardEvent, digit: number) => handleNotificationJump(digit)
                }
            },
            dmPositionalLayer: {
                action: "Saltar a un mensaje directo por posición",
                defaultKeys: "alt",
                defaultEnabled: true,
                handler: {
                    type: "layer" as const,
                    handler: (_e: KeyboardEvent, digit: number) => handleDmPositionalJump(digit)
                }
            },
            serverPositionalLayer: {
                action: "Saltar a un servidor por posición",
                defaultKeys: "alt+shift",
                defaultEnabled: true,
                handler: {
                    type: "layer" as const,
                    handler: (_e: KeyboardEvent, digit: number) => handleServerPositionalJump(digit)
                }
            },
            channelNav: {
                action: "Navegar a un canal (categoría y luego canal)",
                defaultKeys: "ctrl",
                defaultEnabled: true,
                handler: settings.store.channelNavMode === "chord"
                    ? {
                        type: "chord" as const,
                        timeout: () => settings.store.channelTimeout as number,
                        firstHandler: (_e: KeyboardEvent, digit: number) => {
                            if (!isActive()) return;
                            const guildId = getTargetGuildId();
                            if (!guildId) return;
                            const categories = getCategories(guildId);
                            if (digit - 1 >= categories.length) return;
                            chordCategoryIndex = digit - 1;
                            if (!SelectedGuildStore.getGuildId()) {
                                NavigationRouter.transitionToGuild(guildId);
                            }
                        },
                        secondHandler: (_e: KeyboardEvent, digit: number) => {
                            if (!isActive()) return;
                            if (chordCategoryIndex == null) return;
                            const guildId = getTargetGuildId();
                            if (!guildId) return;
                            const categories = getCategories(guildId);
                            const ch = categories[chordCategoryIndex]?.channels[digit - 1];
                            if (ch) {
                                if (!SelectedGuildStore.getGuildId()) {
                                    NavigationRouter.transitionToGuild(guildId);
                                }
                                ChannelRouter.transitionToChannel(ch.id);
                                flashNavigationTarget(ch.id);
                            }
                            chordCategoryIndex = null;
                        },
                        cancelOnEscape: true
                    }
                    : {
                        type: "layer" as const,
                        handler: (_e: KeyboardEvent, digit: number) => handleChannelCategorySelect(digit)
                    }
            }
        }
    });
}

export function stopHotkeyNav() {
    unregisterKeybind(KEYBIND_PLUGIN_ID);
    modHoldCleanup?.();
    modHoldCleanup = undefined;

    removeMemberListDecorator("cordyHotkeyNav");
    stopGuildObserver();
    stopChannelObserver();

    FluxDispatcher.unsubscribe("MESSAGE_CREATE", onReadStateChange);
    FluxDispatcher.unsubscribe("CHANNEL_ACK", onReadStateChange);
    FluxDispatcher.unsubscribe("BULK_ACK", onReadStateChange);
    FluxDispatcher.unsubscribe("MESSAGE_DELETE", onReadStateChange);
    FluxDispatcher.unsubscribe("CHANNEL_SELECT", onGuildSelect);
    document.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("blur", onWindowBlur);
    heldLayers.clear();
    chordCategoryIndex = null;
    activeCategoryIndex = null;
    if (categoryTimeout) clearTimeout(categoryTimeout);
    categoryTimeout = null;
    if (channelUpdateTimer) clearTimeout(channelUpdateTimer);
    channelUpdateTimer = null;
}

export const hotkeyNavModule: CordyModule = {
    id: "hotkeyNav",
    name: "HotkeyNav",
    description: "Navegación por teclado a notificaciones, mensajes directos, servidores y canales con pistas de teclas integradas.",
    settingKey: "enableHotkeyNav",
    conflicts: [
        {
            plugin: "HotkeyNav",
            severity: "danger",
            reason: "El plugin individual HotkeyNav registra los mismos atajos y muestras de teclas, lo que puede duplicar indicadores y capturar las mismas combinaciones.",
            advice: "Mantén activo solo uno de los dos."
        },
        {
            plugin: "KeybindRegistry",
            severity: "info",
            reason: "Cordy usa su propio registro interno de atajos compatible; si tienes otro plugin que expone window.__keybindRegistry, Cordy no lo sobrescribe, pero pueden coincidir combinaciones.",
            advice: "Revisa las combinaciones de atajos si notas que alguna pulsación no responde como esperas."
        }
    ],
    start() {
        startHotkeyNav();
    },
    stop() {
        stopHotkeyNav();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableHotkeyNav"
                description="HotkeyNav: atajos de teclado para saltar a notificaciones, mensajes directos, servidores y canales, con pistas visuales."
                authors="kamaras"
                license="GPL-3.0-or-later"
                notes={[
                    "Las claves de atajo y su activación se configuran en los ajustes de Cordy (claves keybind_*).",
                    "Cordy no requiere settingsHub ni ningún otro plugin: el registro de atajos está integrado y no sobrescribe el de terceros."
                ]}
            />
        );
    }
};
