/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ChannelTabs de kamaras (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import "./style.css";
import "../compartido/animations.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { Logger } from "@utils/Logger";
import { findByPropsLazy, findLazy } from "@webpack";
import {
    ChannelRouter,
    ChannelStore,
    createRoot,
    FluxDispatcher,
    NavigationRouter,
    ReadStateStore,
    SelectedChannelStore,
    SelectedGuildStore,
    useCallback,
    useEffect,
    useMemo,
    UserStore,
    useState,
} from "@webpack/common";

import { ensureKeybindRegistry, register as registerKeybind, unregister as unregisterKeybind } from "../compartido/keybinds";
import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { TabBar, animatedCloseTab, shakeTab, resetTabBarState } from "./tabBar";
import { ROUTE_ICONS } from "./tabMeta";
import { openTabContextMenu, openGroupContextMenu, openChildContextMenu, initNativeMenus, cleanupNativeMenus, registerContextMenuPatches, unregisterContextMenuPatches, type TabActionHandlers, type GroupActionHandlers, type ChildActionHandlers } from "./contextMenu";
import type { Tab, ChannelTab, RouteTab } from "./types";
import { isGroupTab, type GroupTab } from "./types";
import { GroupNamePrompt } from "./groupNamePrompt";
import {
    channelPayloadTouchesOpenTabs,
    presencePayloadTouchesOpenDmTabs,
    tabListContainsChannel,
    voicePayloadTouchesOpenTabs,
} from "./eventFilters";

import {
    createGroup as _createGroup,
    addToGroup as _addToGroup,
    removeFromGroup as _removeFromGroup,
    dissolveGroup as _dissolveGroup,
    closeGroup as _closeGroup,
    moveToGroup as _moveToGroup,
    pinGroup as _pinGroup,
    moveWithinGroup as _moveWithinGroup,
    pinChildInGroup as _pinChildInGroup,
    renameGroupInState as _renameGroup,
    setGroupColorInState as _setGroupColor,
    toggleCollapsedInState as _toggleCollapsed,
    findTabLocation,
    type TabState,
} from "./groupState";
import type { ContextMenuMode } from "./contextMenuConfig";
import { createMultiSelect, toggleSelect, rangeSelect, clearSelection, getSelectedIndices, type MultiSelectState } from "./multiSelect";

const AckUtils = findByPropsLazy("ack") as { ack: (channelId: string, messageId: string) => void; };

const QuickSwitcherKeybind = findLazy(m => m?.R?.action && m?.R?.binds?.some?.((b: string) => b === "mod+k")) as { R: { action: () => void; }; };

/** Rutas conocidas de Discord que se pueden representar como pestañas */
const ROUTE_TAB_CONFIG: Record<string, { label: string }> = {
    "/channels/@me": { label: "Amigos" },
    "/message-requests": { label: "Solicitudes de mensajes" },
    "/store": { label: "Nitro" },
    "/shop": { label: "Tienda" },
    "/quest-home": { label: "Misiones" },
};

// ─── API de registro de rutas externas ──────────────────────────────────

/** Configuración de una pestaña de ruta registrada externamente */
interface ExternalRouteConfig {
    /** Etiqueta de la pestaña que se muestra en la barra de pestañas */
    label: string;
    /** URI de datos SVG para el icono de la pestaña */
    icon?: string;
    /**
     * Se llama cuando la pestaña se activa (al hacer clic en ella o cambiar a ella).
     * Si se proporciona, la pestaña se convierte en "virtual": no se llama a NavigationRouter.transitionTo.
     * El plugin es responsable de mostrar su propia interfaz (por ejemplo, una superposición en page_).
     */
    onActivate?: () => void;
    /**
     * Se llama cuando el usuario navega fuera de una pestaña virtual (hace clic en otra pestaña,
     * canal o ruta). Úsalo para limpiar cualquier interfaz superpuesta.
     */
    onDeactivate?: () => void;
}

const externalRouteCallbacks = new Map<string, ExternalRouteConfig>();

/** Registro de constructores de menús contextuales de pestañas virtuales */
const routeContextMenuBuilders = new Map<string, () => React.ReactElement[]>();

export function registerRouteContextMenu(path: string, builder: () => React.ReactElement[]) {
    routeContextMenuBuilders.set(path, builder);
}

export function unregisterRouteContextMenu(path: string) {
    routeContextMenuBuilders.delete(path);
}

export function getRouteContextMenuBuilder(path: string): (() => React.ReactElement[]) | undefined {
    return routeContextMenuBuilders.get(path);
}

function registerExternalRoute(path: string, config: ExternalRouteConfig) {
    ROUTE_TAB_CONFIG[path] = { label: config.label };
    if (config.icon) ROUTE_ICONS[path] = config.icon;
    externalRouteCallbacks.set(path, config);
}

function closeExternalRoute(path: string) {
    const idx = tabs.findIndex(t => t.type === "route" && t.path === path);
    if (idx !== -1) closeTab(idx);
}

function unregisterExternalRoute(path: string) {
    // Desactivar si está activa actualmente
    const activeTab = tabs[activeTabIndex];
    if (activeTab?.type === "route" && activeTab.path === path) {
        externalRouteCallbacks.get(path)?.onDeactivate?.();
    }
    delete ROUTE_TAB_CONFIG[path];
    delete ROUTE_ICONS[path];
    externalRouteCallbacks.delete(path);
    // Cerrar cualquier pestaña abierta para esta ruta
    const idx = tabs.findIndex(t => t.type === "route" && t.path === path);
    if (idx !== -1) closeTab(idx);
}

interface ChannelTabsAPI {
    /**
     * Registra una pestaña de ruta personalizada. Si se proporciona `onActivate`, la pestaña es "virtual":
     * al hacer clic en ella se llama a tu callback en lugar de navegar por el enrutador de Discord.
     */
    registerRoute(path: string, config: ExternalRouteConfig): void;
    /** Anula el registro de una pestaña de ruta personalizada. Llama a onDeactivate si la pestaña está activa. */
    unregisterRoute(path: string): void;
    /** Abre o cambia mediante código a una pestaña de ruta. */
    openRoute(path: string): void;
    /** Cierra la pestaña de una ruta (sin anular su registro). Navega a la siguiente pestaña. */
    closeRoute(path: string): void;
    /** Registra elementos de menú contextual personalizados para una ruta de pestaña virtual */
    registerRouteContextMenu(path: string, builder: () => React.ReactElement[]): void;
    /** Anula el registro de elementos de menú contextual personalizados para una ruta de pestaña virtual */
    unregisterRouteContextMenu(path: string): void;
}

declare global {
    interface Window {
        __channelTabs?: ChannelTabsAPI;
    }
}

function openQuickSwitcher() {
    try { QuickSwitcherKeybind.R.action(); } catch { }
}

function openChannelTabsSettings() {
    try {
        const { openPluginModal } = require("@components/settings");
        const cordyPlugin = (globalThis as any).Vencord?.Plugins?.plugins?.Cordy;
        if (!cordyPlugin) return;
        openPluginModal(cordyPlugin);
    } catch (e) {
        logger.warn("No se pudo abrir el modal de ajustes:", e);
    }
}

const logger = new Logger("ChannelTabs");

// ─── Estado simple de pestañas (sin sobrecarga de PaneManager) ───────────

let tabs: Tab[] = [];
let activeTabIndex = -1;
let activeChildIndex: number | null = null;
let idCounter = 0;
const listeners = new Set<() => void>();
let restoreTimer1: ReturnType<typeof setTimeout> | undefined;
let restoreTimer2: ReturnType<typeof setTimeout> | undefined;

let notifyRaf = 0;
function notify() {
    if (notifyRaf) return;
    notifyRaf = requestAnimationFrame(() => {
        notifyRaf = 0;
        listeners.forEach(fn => fn());
    });
}
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

function openTab(channelId: string, guildId: string | null) {
    const existing = tabs.findIndex(t => t.type === "channel" && t.channelId === channelId);
    if (existing !== -1) {
        activeTabIndex = existing;
        notify();
        return;
    }

    tabs.push({
        type: "channel",
        id: `tab-${++idCounter}`,
        channelId,
        guildId,
        pinned: false,
    });
    activeTabIndex = tabs.length - 1;
    notify();
    scheduleSave();
}

function openRouteTab(path: string, navigate = false) {
    const config = ROUTE_TAB_CONFIG[path];
    if (!config) return;

    const existing = tabs.findIndex(t => t.type === "route" && t.path === path);
    if (existing !== -1) {
        activeTabIndex = existing;
        notify();
        if (navigate) navigateTo(tabs[existing]);
        return;
    }

    tabs.push({
        type: "route",
        id: `tab-${++idCounter}`,
        path,
        label: config.label,
        pinned: false,
    });
    activeTabIndex = tabs.length - 1;
    notify();
    scheduleSave();
    if (navigate) navigateTo(tabs[activeTabIndex]);
}

function openTabBackground(channelId: string, guildId: string | null): boolean {
    const existing = tabs.findIndex(t => t.type === "channel" && t.channelId === channelId);
    if (existing !== -1) return false;

    tabs.push({
        type: "channel",
        id: `tab-${++idCounter}`,
        channelId,
        guildId,
        pinned: false,
    });
    notify();
    scheduleSave();
    return true;
}

function closeTab(index: number) {
    if (index < 0 || index >= tabs.length || tabs[index].pinned) return;
    // Desactivar la pestaña virtual ANTES de eliminarla (onDeactivate necesita la pestaña en el arreglo)
    if (index === activeTabIndex) deactivateVirtualTab(index);
    tabs.splice(index, 1);

    if (tabs.length === 0) {
        activeTabIndex = -1;
    } else if (activeTabIndex >= tabs.length) {
        activeTabIndex = tabs.length - 1;
    } else if (index < activeTabIndex) {
        activeTabIndex--;
    }

    notify();
    scheduleSave();

    // Navegar a la nueva pestaña activa
    const tab = tabs[activeTabIndex];
    if (tab) navigateTo(tab);
}

function activateTab(index: number) {
    if (index < 0 || index >= tabs.length) return;
    activeTabIndex = index;
    notify();
    scheduleSave();
}

function nextTab() {
    if (tabs.length <= 1) return;
    activeTabIndex = (activeTabIndex + 1) % tabs.length;
    notify();
    navigateTo(tabs[activeTabIndex]);
}

function prevTab() {
    if (tabs.length <= 1) return;
    activeTabIndex = (activeTabIndex - 1 + tabs.length) % tabs.length;
    notify();
    navigateTo(tabs[activeTabIndex]);
}

function pinTab(index: number) {
    if (index < 0 || index >= tabs.length) return;
    const tab = tabs[index];
    tab.pinned = !tab.pinned;
    if (tab.pinned) {
        tabs.splice(index, 1);
        const insertAt = tabs.findIndex(t => !t.pinned);
        tabs.splice(insertAt === -1 ? tabs.length : insertAt, 0, tab);
        activeTabIndex = tabs.indexOf(tab);
    }
    notify();
    scheduleSave();
}

function closeOtherTabs(keepIndex: number) {
    const keptTab = tabs[keepIndex];
    const wasActive = keepIndex === activeTabIndex;
    const kept = tabs.filter((t, i) => i === keepIndex || t.pinned);
    activeTabIndex = kept.findIndex(t => t.id === keptTab?.id);
    tabs = kept;
    notify();
    scheduleSave();
    if (!wasActive) {
        const tab = tabs[activeTabIndex];
        if (tab) navigateTo(tab);
    }
}

function closeTabsToLeft(fromIndex: number) {
    const activeTab = tabs[activeTabIndex];
    tabs = tabs.filter((t, i) => i >= fromIndex || t.pinned);
    // Buscar la pestaña activa en el nuevo arreglo o limitar al final
    activeTabIndex = activeTab ? Math.max(0, tabs.indexOf(activeTab)) : Math.min(activeTabIndex, tabs.length - 1);
    if (activeTabIndex >= tabs.length) activeTabIndex = tabs.length - 1;
    notify();
    scheduleSave();
    const tab = tabs[activeTabIndex];
    if (tab) navigateTo(tab);
}

function closeTabsToRight(fromIndex: number) {
    const activeTab = tabs[activeTabIndex];
    tabs = tabs.filter((t, i) => i <= fromIndex || t.pinned);
    activeTabIndex = activeTab ? Math.max(0, tabs.indexOf(activeTab)) : Math.min(activeTabIndex, tabs.length - 1);
    notify();
    scheduleSave();
    const tab = tabs[activeTabIndex];
    if (tab) navigateTo(tab);
}

function moveTab(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= tabs.length) return;
    // Limitar el destino al rango válido (tras extraer el origen, el máximo es length-1)
    const clampedTo = Math.min(to, tabs.length - 1);
    const [tab] = tabs.splice(from, 1);
    tabs.splice(clampedTo, 0, tab);
    if (activeTabIndex === from) activeTabIndex = clampedTo;
    else if (from < activeTabIndex && clampedTo >= activeTabIndex) activeTabIndex--;
    else if (from > activeTabIndex && clampedTo <= activeTabIndex) activeTabIndex++;
    notify();
    scheduleSave();
}

// ─── Marcar como leído ────────────────────────────────────────────────────

function markAsRead(indices: number[]) {
    for (const i of indices) {
        const tab = tabs[i];
        if (!tab || tab.type !== "channel") continue;
        const lastMsg = ReadStateStore.lastMessageId(tab.channelId);
        if (lastMsg) AckUtils.ack(tab.channelId, lastMsg);
    }
    notify();
}

function markTabAsRead(index: number) { markAsRead([index]); }
function markAllAsRead() { markAsRead(tabs.map((_, i) => i)); }
function markOthersAsRead(index: number) { markAsRead(tabs.map((_, i) => i).filter(i => i !== index)); }
function markToLeftAsRead(index: number) { markAsRead(tabs.map((_, i) => i).filter(i => i < index)); }
function markToRightAsRead(index: number) { markAsRead(tabs.map((_, i) => i).filter(i => i > index)); }

// ─── Operaciones de grupos ───────────────────────────────────────────────

function getTabState(): TabState {
    return { tabs, activeTabIndex, activeChildIndex };
}

function applyTabState(state: TabState) {
    tabs = state.tabs;
    activeTabIndex = state.activeTabIndex;
    activeChildIndex = state.activeChildIndex;
    notify();
    scheduleSave();
}

function createGroupFromIndices(indices: number[], name: string, color: string | null = null) {
    const groupId = `tab-${++idCounter}`;
    applyTabState(_createGroup(getTabState(), indices, groupId, name, color));
}

function addTabToGroup(tabId: string, groupId: string) {
    applyTabState(_addToGroup(getTabState(), tabId, groupId));
}

function removeTabFromGroup(tabId: string) {
    const emptyBehavior = settings.store.emptyGroupBehavior ?? "dissolve";
    applyTabState(_removeFromGroup(getTabState(), tabId, emptyBehavior as "dissolve" | "keep"));
}

function dissolveGroupById(groupId: string) {
    applyTabState(_dissolveGroup(getTabState(), groupId));
}

function closeGroupById(groupId: string) {
    const group = tabs.find(t => t.id === groupId);
    if (group && isGroupTab(group)) {
        for (const child of group.children) {
            if (child.type === "route") {
                externalRouteCallbacks.get(child.path)?.onDeactivate?.();
            }
        }
    }
    applyTabState(_closeGroup(getTabState(), groupId));
    const tab = tabs[activeTabIndex];
    if (tab) navigateTo(tab);
}

function moveTabToGroup(tabId: string, targetGroupId: string) {
    const emptyBehavior = settings.store.emptyGroupBehavior ?? "dissolve";
    applyTabState(_moveToGroup(getTabState(), tabId, targetGroupId, emptyBehavior as "dissolve" | "keep"));
}

function toggleGroupPin(groupId: string) {
    applyTabState(_pinGroup(getTabState(), groupId));
}

function reorderChildInGroup(groupId: string, from: number, to: number) {
    applyTabState(_moveWithinGroup(getTabState(), groupId, from, to));
}

function toggleChildPin(groupId: string, childId: string) {
    applyTabState(_pinChildInGroup(getTabState(), groupId, childId));
}

function renameGroup(groupId: string, name: string) {
    applyTabState(_renameGroup(getTabState(), groupId, name));
}

function setGroupColor(groupId: string, color: string | null) {
    applyTabState(_setGroupColor(getTabState(), groupId, color));
}

function toggleGroupCollapsed(groupId: string) {
    applyTabState(_toggleCollapsed(getTabState(), groupId));
}

function activateChild(groupIndex: number, childIndex: number) {
    const group = tabs[groupIndex];
    if (!group || !isGroupTab(group) || childIndex < 0 || childIndex >= group.children.length) return;
    activeTabIndex = groupIndex;
    activeChildIndex = childIndex;
    notify();
    scheduleSave();
    navigateTo(group.children[childIndex]);
}

function markGroupAsRead(groupId: string) {
    const group = tabs.find(t => t.id === groupId && isGroupTab(t));
    if (!group || !isGroupTab(group)) return;
    for (const child of group.children) {
        if (child.type === "channel") {
            const lastMsg = ReadStateStore.lastMessageId(child.channelId);
            if (lastMsg) AckUtils.ack(child.channelId, lastMsg);
        }
    }
    notify();
}

// ─── Ajustes ─────────────────────────────────────────────────────────────

/** Construir propiedades CSS personalizadas a partir de los ajustes: se aplican en línea al contenedor de la barra de pestañas */
function getStyleVars(): Record<string, string> {
    const s = settings.store;
    return {
        "--vc-channelTabs-fontSize": s.fontSize + "px",
        "--vc-channelTabs-tabHeight": s.tabHeight + "px",
        "--vc-channelTabs-barHeight": (s.tabHeight + 6) + "px",
        "--vc-channelTabs-iconSize": s.iconSize + "px",
        "--vc-channelTabs-tabGap": s.tabGap + "px",
        "--vc-channelTabs-tabPadding": s.tabPadding + "px",
        "--vc-channelTabs-tabRadius": s.tabRadius + "px",
        "--vc-channelTabs-bottomMargin": s.bottomMargin + "px",
        "--vc-channelTabs-pinOpacity": String(s.pinIconOpacity),
        "--vc-channelTabs-closeOpacity": String(s.closeIconOpacity),
    };
}

export const settings = createCordySettings({
    tabBarPosition: "tabBarPosition",
    showServerIcon: "showServerIcon",
    autoOpenDMs: "autoOpenDMs",
    autoOpenMentions: "autoOpenMentions",
    restoreTabs: "restoreTabs",
    tabOverflowMode: "tabOverflowMode",
    fontSize: "fontSize",
    tabHeight: "tabHeight",
    iconSize: "iconSize",
    tabGap: "tabGap",
    tabPadding: "tabPadding",
    tabRadius: "tabRadius",
    bottomMargin: "bottomMargin",
    animationSpeed: "animationSpeed",
    tabMaxWidth: "tabMaxWidth",
    closeButtonVisibility: "closeButtonVisibility",
    activeTabStyle: "activeTabStyle",
    doubleClickAction: "doubleClickAction",
    contextMenuMode: "contextMenuMode",
    tabActionConfigs: "tabActionConfigs",
    tabsSubmenuPosition: "tabsSubmenuPosition",
    pinIconOpacity: "pinIconOpacity",
    closeIconOpacity: "closeIconOpacity",
    maxGroupIcons: "maxGroupIcons",
    groupChipStyle: "groupChipStyle",
    emptyGroupBehavior: "emptyGroupBehavior",
    savedTabs: "savedTabs",
    keybind_nextTab: "keybind_nextTab",
    keybind_nextTab_enabled: "keybind_nextTab_enabled",
    keybind_prevTab: "keybind_prevTab",
    keybind_prevTab_enabled: "keybind_prevTab_enabled",
    keybind_closeTab: "keybind_closeTab",
    keybind_closeTab_enabled: "keybind_closeTab_enabled",
    keybind_nextTabBracket: "keybind_nextTabBracket",
    keybind_nextTabBracket_enabled: "keybind_nextTabBracket_enabled",
    keybind_prevTabBracket: "keybind_prevTabBracket",
    keybind_prevTabBracket_enabled: "keybind_prevTabBracket_enabled",
    keybind_tabByNumber: "keybind_tabByNumber",
    keybind_tabByNumber_enabled: "keybind_tabByNumber_enabled",
    keybind_groupTabs: "keybind_groupTabs",
    keybind_groupTabs_enabled: "keybind_groupTabs_enabled",
    keybind_ungroupTabs: "keybind_ungroupTabs",
    keybind_ungroupTabs_enabled: "keybind_ungroupTabs_enabled"
});

const KEYBIND_PLUGIN_ID = "Cordy.channelTabs";

function isActive(): boolean {
    return isCordySettingTrue("enableChannelTabs");
}

settings.def.tabBarPosition.onChange = () => { if (isActive()) repositionTabBar(); };
for (const key of [
    "tabOverflowMode", "fontSize", "tabHeight", "iconSize", "tabGap", "tabPadding",
    "tabRadius", "bottomMargin", "animationSpeed", "tabMaxWidth", "closeButtonVisibility",
    "activeTabStyle", "contextMenuMode", "tabsSubmenuPosition", "pinIconOpacity",
    "closeIconOpacity"
]) {
    settings.def[key].onChange = () => { if (isActive()) notify(); };
}

import { DEFAULT_ACTION_CONFIGS, type TabActionConfig } from "./contextMenuConfig";

/** Analizar tabActionConfigs desde los ajustes, usando los valores predeterminados como respaldo */
export function getTabActionConfigs(): TabActionConfig[] {
    const raw = settings.store.tabActionConfigs;
    if (!raw) return [...DEFAULT_ACTION_CONFIGS];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch { }
    return [...DEFAULT_ACTION_CONFIGS];
}

/** Guardar tabActionConfigs en los ajustes */
export function setTabActionConfigs(configs: TabActionConfig[]) {
    settings.store.tabActionConfigs = JSON.stringify(configs);
    notify();
}

// ─── Navegación ──────────────────────────────────────────────────────────

let originalTransitionToChannel: ((...args: any[]) => any) | null = null;
let originalTransitionToGuild: ((...args: any[]) => any) | null = null;
let navigationTimer: ReturnType<typeof setTimeout> | undefined;

function deactivateVirtualTab(prevIndex?: number) {
    const idx = prevIndex ?? activeTabIndex;
    const prev = tabs[idx];
    if (prev?.type === "route") {
        externalRouteCallbacks.get(prev.path)?.onDeactivate?.();
    }
}

function navigateTo(tab: Tab, prevIndex?: number) {
    // Desactivar cualquier pestaña virtual previamente activa antes de cambiar
    deactivateVirtualTab(prevIndex);

    navigating = true;
    if (tab.type === "channel") {
        if (originalTransitionToGuild && tab.guildId) {
            originalTransitionToGuild(tab.guildId);
        }
        if (originalTransitionToChannel) {
            originalTransitionToChannel(tab.channelId);
        }
    } else if (tab.type === "route") {
        const ext = externalRouteCallbacks.get(tab.path);
        if (ext?.onActivate) {
            // Pestaña virtual — llamar al callback del plugin en lugar de navegar
            ext.onActivate();
        } else {
            NavigationRouter.transitionTo(tab.path);
        }
    }
    if (navigationTimer) clearTimeout(navigationTimer);
    navigationTimer = setTimeout(() => {
        navigationTimer = undefined;
        navigating = false;
    }, 100);
}

function patchNavigation() {
    if (originalTransitionToChannel) return; // Ya parcheado — evitar parchear dos veces al recargar en caliente
    originalTransitionToChannel = ChannelRouter.transitionToChannel.bind(ChannelRouter);
    ChannelRouter.transitionToChannel = function (channelId: string, ...args: any[]) {
        const channel = ChannelStore.getChannel(channelId);
        openTab(channelId, channel?.guild_id ?? null);
        originalTransitionToChannel!(channelId, ...args);
    };

    originalTransitionToGuild = NavigationRouter.transitionToGuild.bind(NavigationRouter);
}

function unpatchNavigation() {
    if (originalTransitionToChannel) {
        ChannelRouter.transitionToChannel = originalTransitionToChannel;
        originalTransitionToChannel = null;
    }
    originalTransitionToGuild = null;
}

// ─── Persistencia ────────────────────────────────────────────────────────

function saveTabs() {
    try {
        settings.store.savedTabs = JSON.stringify({
            activeIndex: Math.max(0, activeTabIndex >= tabs.length ? tabs.length - 1 : activeTabIndex),
            activeChildIdx: activeChildIndex,
            tabs: tabs.map(t => {
                if (t.type === "route") {
                    return { type: "route", path: t.path, label: t.label, pinned: t.pinned };
                }
                if (t.type === "group") {
                    return {
                        type: "group",
                        name: (t as GroupTab).name,
                        color: (t as GroupTab).color,
                        pinned: t.pinned,
                        collapsed: (t as GroupTab).collapsed,
                        children: (t as GroupTab).children.map(c => {
                            if (c.type === "route") {
                                return { type: "route", path: c.path, label: c.label, pinned: c.pinned };
                            }
                            return { type: "channel", channelId: c.channelId, guildId: c.guildId, pinned: c.pinned };
                        }),
                    };
                }
                return { type: "channel", channelId: (t as any).channelId, guildId: (t as any).guildId, pinned: t.pinned };
            }),
        });
    } catch (e) {
        logger.warn("No se pudieron guardar las pestañas:", e);
    }
}

function restoreTabs() {
    if (!settings.store.restoreTabs) return;
    const raw = settings.store.savedTabs;
    if (!raw) return;
    try {
        const parsed = JSON.parse(raw);
        const saved: any[] = Array.isArray(parsed) ? parsed : parsed.tabs;
        const savedIndex: number = Array.isArray(parsed) ? 0 : (parsed.activeIndex ?? 0);
        const savedChildIdx: number | null = parsed.activeChildIdx ?? null;

        tabs = saved.map((t: any) => {
            if (t.type === "group") {
                const children = (t.children ?? []).map((c: any) => {
                    if (c.type === "route") {
                        return { type: "route" as const, id: `tab-${++idCounter}`, path: c.path, label: c.label, pinned: c.pinned ?? false };
                    }
                    return { type: "channel" as const, id: `tab-${++idCounter}`, channelId: c.channelId, guildId: c.guildId ?? null, pinned: c.pinned ?? false };
                });
                if (children.length === 0 && (settings.store.emptyGroupBehavior ?? "dissolve") === "dissolve") {
                    return null;
                }
                return {
                    type: "group" as const,
                    id: `tab-${++idCounter}`,
                    name: t.name ?? "Grupo",
                    color: t.color ?? null,
                    pinned: t.pinned ?? false,
                    collapsed: t.collapsed ?? true,
                    children,
                };
            }
            if (t.type === "route") {
                return { type: "route" as const, id: `tab-${++idCounter}`, path: t.path, label: t.label, pinned: t.pinned ?? false };
            }
            // Compatibilidad hacia atrás: las pestañas antiguas no tienen campo type
            return { type: "channel" as const, id: `tab-${++idCounter}`, channelId: t.channelId, guildId: t.guildId ?? null, pinned: t.pinned ?? false };
        }).filter(Boolean) as Tab[];

        activeTabIndex = tabs.length > 0 ? Math.min(savedIndex, tabs.length - 1) : -1;
        activeChildIndex = savedChildIdx;

        // Validar activeChildIndex
        if (activeChildIndex !== null) {
            const activeTab = tabs[activeTabIndex];
            if (!activeTab || !isGroupTab(activeTab) || activeChildIndex >= activeTab.children.length) {
                activeChildIndex = null;
            }
        }

        if (tabs.length > 0) {
            // Bloquear CHANNEL_SELECT durante el inicio para que la navegación predeterminada
            // de Discord (normalmente Amigos) no cree una pestaña espuria
            startupGuard = true;
            restoreTimer1 = setTimeout(() => {
                restoreTimer1 = undefined;
                if (!isActive()) return;
                const tab = tabs[activeTabIndex];
                if (tab && isGroupTab(tab) && activeChildIndex !== null) {
                    navigateTo(tab.children[activeChildIndex]);
                } else if (tab) {
                    navigateTo(tab);
                }
                // Liberar la protección cuando la navegación se estabiliza
                restoreTimer2 = setTimeout(() => { restoreTimer2 = undefined; startupGuard = false; }, 200);
            }, 500);
        }
        notify();
    } catch (e) {
        logger.warn("No se pudieron restaurar las pestañas:", e);
    }
}

function resetState() {
    tabs = [];
    activeTabIndex = -1;
    activeChildIndex = null;
    startupGuard = false;
    listeners.clear();
    if (notifyRaf) { cancelAnimationFrame(notifyRaf); notifyRaf = 0; }
    if (restoreTimer1) { clearTimeout(restoreTimer1); restoreTimer1 = undefined; }
    if (restoreTimer2) { clearTimeout(restoreTimer2); restoreTimer2 = undefined; }
    if (navigationTimer) { clearTimeout(navigationTimer); navigationTimer = undefined; }
    navigating = false;
}

// ─── Raíz de React ───────────────────────────────────────────────────────

function QuickAccessBar() {
    const [, forceUpdate] = useState(0);
    useEffect(() => subscribe(() => forceUpdate(n => n + 1)), []);

    const [multiSelect, setMultiSelect] = useState<MultiSelectState>(() => createMultiSelect());

    const handleMultiSelectToggle = useCallback((index: number, e: React.MouseEvent) => {
        if (e.shiftKey) {
            setMultiSelect(ms => rangeSelect(ms, index, "bar"));
        } else {
            setMultiSelect(ms => toggleSelect(ms, index, "bar"));
        }
    }, []);

    // Estado del prompt de nombre: { mode: "create", indices } o { mode: "rename", groupId }
    const [namePrompt, setNamePrompt] = useState<{ mode: "create"; indices: number[] } | { mode: "rename"; groupId: string } | null>(null);

    const groupHandlers: GroupActionHandlers = useMemo(() => ({
        onPinGroup: toggleGroupPin,
        onRenameGroup: (groupId: string) => {
            setNamePrompt({ mode: "rename", groupId });
        },
        onSetGroupColor: setGroupColor,
        onMarkGroupRead: markGroupAsRead,
        onCloseGroup: closeGroupById,
        onUngroupTabs: dissolveGroupById,
    }), []);

    const childHandlers: ChildActionHandlers = useMemo(() => ({
        onPinChild: toggleChildPin,
        onRemoveFromGroup: removeTabFromGroup,
        onMoveToGroup: moveTabToGroup,
        onCloseChild: (_groupId: string, childId: string) => {
            removeTabFromGroup(childId);
        },
    }), []);

    const onActivate = useCallback((tab: Tab) => {
        setMultiSelect(ms => clearSelection(ms));
        const prevIndex = activeTabIndex;
        const idx = tabs.findIndex(t => t.id === tab.id);
        if (idx !== -1) activateTab(idx);
        navigateTo(tab, prevIndex);
    }, []);

    const onContextMenu = useCallback((e: React.MouseEvent, idx: number) => {
        const tab = tabs[idx];
        if (!tab) return;
        const actions: TabActionHandlers = {
            onClose: (i: number) => animatedCloseTab(i, closeTab),
            onCloseOthers: closeOtherTabs,
            onCloseToLeft: closeTabsToLeft,
            onCloseToRight: closeTabsToRight,
            onPin: pinTab,
            onMarkAsRead: markTabAsRead,
            onMarkAllAsRead: markAllAsRead,
            onMarkOthersAsRead: markOthersAsRead,
            onMarkToLeftAsRead: markToLeftAsRead,
            onMarkToRightAsRead: markToRightAsRead,
        };
        const mode = (settings.store.contextMenuMode ?? "hybrid") as ContextMenuMode;
        const configs = getTabActionConfigs();
        const submenuPosition = (settings.store.tabsSubmenuPosition ?? "below") as "above" | "below";
        openTabContextMenu(e, tab, idx, actions, mode, configs, submenuPosition);
    }, []);

    const onGroupContextMenu = useCallback((e: React.MouseEvent, idx: number) => {
        const tab = tabs[idx];
        if (!tab || !isGroupTab(tab)) return;
        openGroupContextMenu(e, tab as GroupTab, idx, groupHandlers);
    }, [groupHandlers]);

    const onChildContextMenu = useCallback((e: React.MouseEvent, groupId: string, childIdx: number) => {
        const group = tabs.find(t => t.id === groupId);
        if (!group || !isGroupTab(group)) return;
        const child = (group as GroupTab).children[childIdx];
        if (!child) return;
        const allGroups = tabs.filter(t => isGroupTab(t)) as GroupTab[];
        openChildContextMenu(e, child, childIdx, groupId, allGroups, childHandlers);
    }, [childHandlers]);

    useEffect(() => {
        const handler = () => {
            const selected = getSelectedIndices(multiSelect);
            if (selected.length > 0) {
                setNamePrompt({ mode: "create", indices: selected });
            } else if (activeTabIndex >= 0 && !isGroupTab(tabs[activeTabIndex])) {
                setNamePrompt({ mode: "create", indices: [activeTabIndex] });
            }
        };
        document.addEventListener("channeltabs:group-selected", handler);
        return () => document.removeEventListener("channeltabs:group-selected", handler);
    }, [multiSelect, activeTabIndex]);

    const handleNamePromptConfirm = useCallback((name: string) => {
        if (!namePrompt) return;
        if (namePrompt.mode === "create") {
            createGroupFromIndices(namePrompt.indices, name);
            setMultiSelect(ms => clearSelection(ms));
        } else {
            renameGroup(namePrompt.groupId, name);
        }
        setNamePrompt(null);
    }, [namePrompt]);

    const handleNamePromptCancel = useCallback(() => {
        setNamePrompt(null);
    }, []);

    if (tabs.length === 0) return null;

    return (
        <ErrorBoundary>
            <div style={getStyleVars() as any}>
                <TabBar
                    showServerIcon={settings.store.showServerIcon}
                    onActivate={onActivate}
                    tabs={tabs}
                    activeTabIndex={activeTabIndex}
                    onClose={closeTab}
                    onPin={pinTab}
                    onMove={moveTab}
                    onContextMenu={onContextMenu}
                    onNewTab={openQuickSwitcher}
                    onOpenSettings={openChannelTabsSettings}
                    doubleClickAction={settings.store.doubleClickAction ?? "pin"}
                    activeChildIndex={activeChildIndex}
                    maxGroupIcons={settings.store.maxGroupIcons}
                    groupChipStyle={settings.store.groupChipStyle}
                    onToggleGroupCollapsed={toggleGroupCollapsed}
                    onActivateChild={activateChild}
                    onCloseChild={(_gid: string, cid: string) => removeTabFromGroup(cid)}
                    onMoveChild={reorderChildInGroup}
                    onPinChild={toggleChildPin}
                    onDropToGroup={addTabToGroup}
                    onDropFromGroup={(_tabId: string, _idx: number) => removeTabFromGroup(_tabId)}
                    onGroupContextMenu={onGroupContextMenu}
                    onChildContextMenu={onChildContextMenu}
                    onCreateGroup={createGroupFromIndices}
                    onAddCurrentTabToGroup={(groupId: string) => {
                        const currentChannel = SelectedChannelStore.getChannelId();
                        if (!currentChannel) return;
                        const currentTab = tabs.find(t => t.type === "channel" && t.channelId === currentChannel);
                        if (currentTab) addTabToGroup(currentTab.id, groupId);
                    }}
                    multiSelectIndices={multiSelect.selected}
                    onMultiSelectToggle={handleMultiSelectToggle}
                />
            </div>
        </ErrorBoundary>
    );
}

// ─── Inyección en el DOM ─────────────────────────────────────────────────

let containerEl: HTMLDivElement | null = null;
let reactRoot: any = null;
let retryTimeout: ReturnType<typeof setTimeout> | null = null;

function repositionTabBar() {
    if (!containerEl) return;
    // El orden CSS se encarga del posicionamiento real — solo alternar la clase
    const isBottom = settings.store.tabBarPosition === "bottom";
    containerEl.classList.toggle("vc-channelTabs-bottom", isBottom);
    notify();
}

// ─── Corrección de flex de los hijos de página ──────────────────────────

let pageChildObserver: MutationObserver | null = null;

/** Valores de altura en línea originales de los hijos de page_, para restaurarlos en removeUI. */
const originalPageChildHeights = new WeakMap<HTMLElement, string>();

const FIXED_PAGE_CHROME_CHILD_IDS = new Set([
    "vc-channelTabs-container",
    "vc-minimalCallBar-root",
]);

function isFixedPageChromeChild(child: HTMLElement) {
    return FIXED_PAGE_CHROME_CHILD_IDS.has(child.id);
}

/**
 * Aplicar propiedades flex a los hijos de page_ para que compartan espacio con la barra de pestañas.
 * Los divs envoltorio de Discord suelen tener `height: 100%` / `width: 100%` en línea, lo que
 * impide que flex-shrink funcione en un diseño de columna, provocando que el área de chat
 * desborde la altura de la barra de pestañas y rompa los cálculos de desplazamiento virtual.
 */
function applyPageChildFlex(page: HTMLElement) {
    for (const child of Array.from(page.children) as HTMLElement[]) {
        if (isFixedPageChromeChild(child)) {
            child.style.flex = "";
            child.style.minHeight = "";
            continue;
        }
        // Guardar la altura original para restaurarla
        if (!originalPageChildHeights.has(child)) {
            originalPageChildHeights.set(child, child.style.height);
        }
        child.style.flex = "1";
        child.style.minHeight = "0";
        // Limpiar height: 100% — flex: 1 se encarga del tamaño en un diseño de columna
        if (child.style.height === "100%") child.style.height = "auto";
    }
}

function setupPageChildObserver(page: HTMLElement) {
    if (pageChildObserver) return;
    pageChildObserver = new MutationObserver(() => applyPageChildFlex(page));
    pageChildObserver.observe(page, { childList: true });
}

function teardownPageChildObserver() {
    if (pageChildObserver) { pageChildObserver.disconnect(); pageChildObserver = null; }
}

function injectUI() {
    if (!isActive()) return;
    // Inyectar en page_ (persiste entre las vistas Inicio/Amigos/Chat).
    // Cambiar page_ de flex-row a flex-column, barra de pestañas arriba o abajo,
    // los hijos existentes reciben flex:1 para llenar el espacio restante.
    const page = document.querySelector('[class*="page_"]') as HTMLElement;
    if (!page) {
        retryTimeout = setTimeout(injectUI, 1000);
        return;
    }

    // Hacer que los hijos existentes llenen el espacio restante. El envoltorio de Discord suele tener
    // `height: 100%` en línea, que anula flex-shrink en un diseño de columna,
    // provocando desbordamiento cuando la barra de pestañas ocupa espacio. Limpiarlo.
    applyPageChildFlex(page);

    page.style.flexDirection = "column";

    containerEl = document.createElement("div");
    containerEl.id = "vc-channelTabs-container";
    // El orden CSS se encarga del posicionamiento arriba/abajo — solo añadir y establecer la clase
    containerEl.classList.toggle("vc-channelTabs-bottom", settings.store.tabBarPosition === "bottom");
    page.appendChild(containerEl);

    // Vigilar si Discord vuelve a renderizar los hijos de page_ (se pierde nuestro ajuste flex)
    setupPageChildObserver(page);

    reactRoot = createRoot(containerEl);
    reactRoot.render(<QuickAccessBar />);
    logger.info("Barra de acceso rápido inyectada");
}

function removeUI() {
    if (retryTimeout) { clearTimeout(retryTimeout); retryTimeout = null; }
    teardownPageChildObserver();
    if (reactRoot) { try { reactRoot.unmount(); } catch { } reactRoot = null; }
    if (containerEl) {
        const page = containerEl.parentElement;
        containerEl.remove();
        containerEl = null;
        // Restaurar el diseño de page_
        if (page) {
            page.style.flexDirection = "";
            for (const child of Array.from(page.children)) {
                const el = child as HTMLElement;
                el.style.flex = "";
                el.style.minHeight = "";
                // Restaurar la altura en línea original (puede haber sido "100%")
                const orig = originalPageChildHeights.get(el);
                el.style.height = orig ?? "";
            }
        }
    }
}

// ─── Manejadores de Flux ─────────────────────────────────────────────────

/** Protección: al navegar mediante un clic en una pestaña, ignorar los ecos de CHANNEL_SELECT */
let navigating = false;
/** Suprimir CHANNEL_SELECT durante el inicio para no alterar las pestañas restauradas */
let startupGuard = false;

function onChannelSelect(data: { channelId: string | null; guildId: string | null; }) {
    if (!isActive() || navigating || startupGuard) return;

    // Desactivar cualquier pestaña virtual cuando el usuario navega mediante la interfaz de Discord
    deactivateVirtualTab();

    if (data.channelId) {
        openTab(data.channelId, data.guildId);
    } else {
        // channelId es nulo — comprobar si es una ruta conocida
        const path = window.location.pathname;
        if (ROUTE_TAB_CONFIG[path]) {
            openRouteTab(path);
        }
    }

}

function onChannelScopedUpdate(data: any) {
    if (!isActive()) return;
    if (channelPayloadTouchesOpenTabs(tabs, data)) notify();
}

function onPresenceUpdate(data: any) {
    if (!isActive()) return;
    if (presencePayloadTouchesOpenDmTabs(tabs, data, id => ChannelStore.getChannel(id))) notify();
}

function onVoiceStateUpdate(data: any) {
    if (!isActive()) return;
    if (voicePayloadTouchesOpenTabs(tabs, data)) notify();
}

function onMessageCreate(data: { message: { author: { id: string; }; mentions?: { id: string; }[]; }; channelId: string; }) {
    if (!isActive()) return;
    const channelId = data.channelId ?? (data as any).message?.channel_id;
    let openedTab = false;

    try {
        const currentUserId = UserStore.getCurrentUser()?.id;
        if (!currentUserId || data.message.author.id === currentUserId) {
            if (tabListContainsChannel(tabs, channelId)) notify();
            return;
        }

        const channel = channelId ? ChannelStore.getChannel(channelId) : null;
        if (channel) {
            if (settings.store.autoOpenDMs && channel.isDM?.()) {
                openedTab = openTabBackground(channelId, null);
            }
            if (settings.store.autoOpenMentions && data.message.mentions?.some(u => u.id === currentUserId)) {
                openedTab = openTabBackground(channelId, channel.guild_id ?? null) || openedTab;
            }
        }
    } catch { }

    if (!openedTab && tabListContainsChannel(tabs, channelId)) notify();
}

let saveTimeout: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
    if (saveTimeout) return;
    saveTimeout = setTimeout(() => { saveTimeout = null; saveTabs(); }, 500);
}

// ─── Inicio, parada y módulo ────────────────────────────────────────────────

export function startChannelTabs() {
    if (!isActive()) return;
    ensureKeybindRegistry();

    window.__channelTabs = {
        registerRoute: registerExternalRoute,
        unregisterRoute: unregisterExternalRoute,
        openRoute: (path: string) => openRouteTab(path, true),
        closeRoute: closeExternalRoute,
        registerRouteContextMenu,
        unregisterRouteContextMenu,
    };

    registerKeybind({
        plugin: KEYBIND_PLUGIN_ID,
        settings: settings as any,
        keybinds: {
            nextTab: {
                action: "Pestaña siguiente",
                defaultKeys: "ctrl+Tab",
                defaultEnabled: true,
                handler: () => { if (isActive() && tabs.length > 1) nextTab(); },
                textInputBehavior: "allow"
            },
            prevTab: {
                action: "Pestaña anterior",
                defaultKeys: "ctrl+shift+Tab",
                defaultEnabled: true,
                handler: () => { if (isActive() && tabs.length > 1) prevTab(); },
                textInputBehavior: "allow"
            },
            closeTab: {
                action: "Cerrar pestaña activa",
                defaultKeys: "ctrl+KeyW",
                defaultEnabled: true,
                handler: () => {
                    if (!isActive() || activeTabIndex < 0) return;
                    if (tabs[activeTabIndex]?.pinned) shakeTab(activeTabIndex);
                    else animatedCloseTab(activeTabIndex, closeTab);
                }
            },
            nextTabBracket: {
                action: "Pestaña siguiente (corchete)",
                defaultKeys: "ctrl+shift+BracketRight",
                defaultEnabled: false,
                handler: () => { if (isActive()) nextTab(); }
            },
            prevTabBracket: {
                action: "Pestaña anterior (corchete)",
                defaultKeys: "ctrl+shift+BracketLeft",
                defaultEnabled: false,
                handler: () => { if (isActive()) prevTab(); }
            },
            tabByNumber: {
                action: "Activar pestaña por número (1-9)",
                defaultKeys: "ctrl+shift",
                defaultEnabled: false,
                handler: {
                    type: "layer" as const,
                    handler: (_e: KeyboardEvent, digit: number) => {
                        if (!isActive()) return;
                        const idx = digit - 1;
                        if (idx < tabs.length) {
                            activateTab(idx);
                            navigateTo(tabs[idx]);
                        }
                    }
                }
            },
            groupTabs: {
                action: "Agrupar pestañas seleccionadas",
                defaultKeys: "ctrl+KeyG",
                defaultEnabled: true,
                handler: () => {
                    if (!isActive()) return;
                    document.dispatchEvent(new CustomEvent("channeltabs:group-selected"));
                },
                textInputBehavior: "block" as const
            },
            ungroupTabs: {
                action: "Desagrupar grupo seleccionado",
                defaultKeys: "ctrl+shift+KeyG",
                defaultEnabled: true,
                handler: () => {
                    if (!isActive()) return;
                    const tab = tabs[activeTabIndex];
                    if (tab && isGroupTab(tab)) dissolveGroupById(tab.id);
                },
                textInputBehavior: "block" as const
            }
        }
    });

    initNativeMenus();
    registerContextMenuPatches();

    restoreTabs();
    patchNavigation();
    injectUI();

    FluxDispatcher.subscribe("CHANNEL_SELECT", onChannelSelect);
    FluxDispatcher.subscribe("MESSAGE_CREATE", onMessageCreate);
    FluxDispatcher.subscribe("CHANNEL_ACK", onChannelScopedUpdate);
    FluxDispatcher.subscribe("PRESENCE_UPDATES", onPresenceUpdate);
    FluxDispatcher.subscribe("TYPING_START", onChannelScopedUpdate);
    FluxDispatcher.subscribe("TYPING_STOP", onChannelScopedUpdate);
    FluxDispatcher.subscribe("VOICE_STATE_UPDATES", onVoiceStateUpdate);
    FluxDispatcher.subscribe("CALL_UPDATE", onChannelScopedUpdate);

    if (tabs.length === 0) {
        const ch = SelectedChannelStore.getChannelId();
        if (ch) {
            openTab(ch, SelectedGuildStore.getGuildId());
        } else {
            const path = window.location.pathname;
            if (ROUTE_TAB_CONFIG[path]) openRouteTab(path);
        }
    }

    logger.info("ChannelTabs iniciado");
}

export function stopChannelTabs() {
    unregisterContextMenuPatches();
    cleanupNativeMenus();
    deactivateVirtualTab();

    delete window.__channelTabs;
    unregisterKeybind(KEYBIND_PLUGIN_ID);

    FluxDispatcher.unsubscribe("CHANNEL_SELECT", onChannelSelect);
    FluxDispatcher.unsubscribe("MESSAGE_CREATE", onMessageCreate);
    FluxDispatcher.unsubscribe("CHANNEL_ACK", onChannelScopedUpdate);
    FluxDispatcher.unsubscribe("PRESENCE_UPDATES", onPresenceUpdate);
    FluxDispatcher.unsubscribe("TYPING_START", onChannelScopedUpdate);
    FluxDispatcher.unsubscribe("TYPING_STOP", onChannelScopedUpdate);
    FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", onVoiceStateUpdate);
    FluxDispatcher.unsubscribe("CALL_UPDATE", onChannelScopedUpdate);

    if (saveTimeout) { clearTimeout(saveTimeout); saveTimeout = null; }
    saveTabs();

    unpatchNavigation();
    removeUI();
    resetState();
    resetTabBarState();

    logger.info("ChannelTabs detenido");
}

export const channelTabsModule: CordyModule = {
    id: "channelTabs",
    name: "ChannelTabs",
    description: "Barra de pestañas de acceso rápido para canales, mensajes directos, rutas y grupos de pestañas.",
    settingKey: "enableChannelTabs",
    conflicts: [
        {
            plugin: "ChannelTabs",
            severity: "danger",
            reason: "El plugin individual ChannelTabs registra la misma barra de pestañas y expone window.__channelTabs, por lo que se duplicarían pestañas y menús.",
            advice: "Mantén activo solo uno de los dos."
        },
        {
            plugin: "MinimalCallBar",
            severity: "info",
            reason: "MinimalCallBar puede mostrar su barra integrada dentro de la barra de pestañas cuando su modo es «Integrada en las pestañas».",
            advice: "Si usas ambos módulos de Cordy, funcionan juntos; si usas el plugin externo MinimalCallBar, desactiva su integración o este módulo para evitar solapamientos."
        },
        {
            plugin: "OpenInNewTab",
            severity: "info",
            reason: "OpenInNewTab también añade botones para abrir canales en pestañas nuevas; pueden aparecer controles duplicados.",
            advice: "Pueden convivir; si ves botones repetidos, desactiva uno de los dos."
        }
    ],
    start() {
        startChannelTabs();
    },
    stop() {
        stopChannelTabs();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableChannelTabs"
                description="Pestañas rápidas para canales y mensajes directos, con grupos, fijado, restaurar pestañas, menús contextuales y atajos de teclado."
                authors="kamaras"
                license="GPL-3.0-or-later"
                notes={[
                    "Usa el registro interno de atajos de Cordy (claves keybind_* de ChannelTabs); no necesita settingsHub.",
                    "El botón de ajustes de la barra abre los ajustes del plugin Cordy en Vencord.",
                    "Al desactivar el módulo se retiran la barra, los menús contextuales, los atajos y la API window.__channelTabs."
                ]}
            >
                <ChannelTabsPanel />
            </ModulePanel>
        );
    }
};

function ChannelTabsPanel() {
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
            <span style={{ fontSize: "0.85em", color: "var(--text-muted)" }}>
                Posición: {settings.store.tabBarPosition ?? "top"} · Pestañas guardadas: {tabs.length}.
            </span>
        </div>
    );
}
