/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en RecentDMSwitcher de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: mmeta.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import * as DataStore from "@api/DataStore";
import { Button } from "@components/Button";
import { IS_MAC } from "@utils/constants";
import { classNameFactory } from "@utils/css";
import {
    ChannelRouter,
    ChannelStore,
    closeModal,
    FluxDispatcher,
    IconUtils,
    openModal,
    React,
    RelationshipStore,
    SelectedChannelStore,
    showToast,
    UserStore
} from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const STORAGE_KEY = "RDMSwitch_history";
const cl = classNameFactory("cordy-rdms-");

const settings = createCordySettings({
    visualStyle: "rdmsVisualStyle",
    overlayMode: "rdmsOverlayMode",
    amountOfUsers: "rdmsAmountOfUsers",
    overlayRowLength: "rdmsOverlayRowLength",
    overlayShowAvatars: "rdmsOverlayShowAvatars",
    toastDurationMs: "rdmsToastDurationMs"
});

let rmdsDmChannelIds: string[] = [];
let isCyclingSessionActive = false;
let suppressRdmsWhileCycling = false;
let cycleSnapshot: string[] = [];
let cycleIndex = -1;
let overlayModalKey: string | null = null;
let overlayRerender: (() => void) | null = null;
let listenersAttached = false;
let fluxAttached = false;

function isDirectMessageChannel(channelId: string | null | undefined): boolean {
    if (!channelId) return false;
    const channel = ChannelStore.getChannel(channelId);
    if (!channel) return false;
    try {
        return Boolean(channel.isDM() || channel.isGroupDM());
    } catch {
        return false;
    }
}

function pushChannelToFront(channelId: string) {
    rmdsDmChannelIds = rmdsDmChannelIds.filter(id => id !== channelId);
    rmdsDmChannelIds.unshift(channelId);
    const max = Number(settings.store.amountOfUsers ?? 20);
    if (rmdsDmChannelIds.length > max) rmdsDmChannelIds.length = max;
    void DataStore.set(STORAGE_KEY, rmdsDmChannelIds);
}

function sanitizeHistory(ids: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    const max = Number(settings.store.amountOfUsers ?? 20);
    for (const id of ids) {
        if (!id || seen.has(id)) continue;
        if (!ChannelStore.hasChannel(id)) continue;
        if (!isDirectMessageChannel(id)) continue;
        seen.add(id);
        result.push(id);
        if (result.length >= max) break;
    }
    return result;
}

function beginCycleSession() {
    if (isCyclingSessionActive) return;
    isCyclingSessionActive = true;
    suppressRdmsWhileCycling = true;

    const currentId = SelectedChannelStore.getChannelId();
    cycleSnapshot = sanitizeHistory([
        ...(isDirectMessageChannel(currentId) ? [currentId!] : []),
        ...rmdsDmChannelIds
    ]);
    cycleIndex = 0;
}

function stepCycle(direction: 1 | -1) {
    if (!isCyclingSessionActive || cycleSnapshot.length === 0) return;
    const total = cycleSnapshot.length;
    if (total <= 1) return;

    cycleIndex = (cycleIndex + direction + total) % total;
    const targetId = cycleSnapshot[cycleIndex];
    if (!targetId || !ChannelStore.hasChannel(targetId)) return;

    const visualStyle = settings.store.visualStyle;
    if (visualStyle === "overlay") renderOverlay();
    else if (visualStyle === "toast") showCycleToast();
}

function endCycleSession() {
    if (!isCyclingSessionActive) return;
    isCyclingSessionActive = false;
    suppressRdmsWhileCycling = false;

    if (cycleIndex >= 0 && cycleIndex < cycleSnapshot.length) {
        const selected = cycleSnapshot[cycleIndex];
        if (selected) {
            ChannelRouter.transitionToChannel(selected);
            pushChannelToFront(selected);
        }
    }

    cycleSnapshot = [];
    cycleIndex = -1;
    unmountOverlay();
}

function stopEvent(e: KeyboardEvent) {
    try {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
    } catch { }
}

function onKeyDown(e: KeyboardEvent) {
    const hasCtrl = e.ctrlKey || (IS_MAC && e.metaKey);
    if (!hasCtrl) return;

    if (e.key === "Tab") {
        stopEvent(e);
        if (!isCyclingSessionActive) beginCycleSession();
        stepCycle(e.shiftKey ? -1 : 1);
    }
}

function onKeyUp(e: KeyboardEvent) {
    if (e.key === "Control" || (IS_MAC && e.key === "Meta")) {
        stopEvent(e);
        const stillHeld = e.ctrlKey || e.metaKey;
        if (!stillHeld) endCycleSession();
    }
}

function getDisplayForChannel(id: string) {
    const channel = ChannelStore.getChannel(id);
    if (!channel) return { name: "Desconocido", avatar: "" };

    if (channel.isDM()) {
        const userId = channel.recipients?.[0];
        const user = userId ? UserStore.getUser(userId) : null;
        const friendNick = user ? RelationshipStore.getNickname(user.id) : null;
        return {
            name: friendNick ?? user?.globalName ?? user?.username ?? "MD",
            avatar: user ? IconUtils.getUserAvatarURL(user, true, 64) : ""
        };
    }

    if (channel.isGroupDM()) {
        return {
            name: channel.name ?? "Grupo",
            avatar: (IconUtils as any).getChannelIconURL?.(channel) ?? ""
        };
    }

    return { name: channel.name ?? "Canal", avatar: "" };
}

function openOverlayModal() {
    if (overlayModalKey) return;
    overlayModalKey = openModal(() => <OverlayContent />);
}

function renderOverlay() {
    if (settings.store.visualStyle !== "overlay") return;
    if (!isCyclingSessionActive) return;
    openOverlayModal();
    overlayRerender?.();
}

function unmountOverlay() {
    if (!overlayModalKey) return;
    closeModal(overlayModalKey);
    overlayModalKey = null;
}

function OverlayContent() {
    const [, setTick] = React.useState(0);
    React.useEffect(() => {
        overlayRerender = () => setTick(tick => tick + 1);
        return () => { overlayRerender = null; };
    }, []);

    const mode = settings.store.overlayMode;
    const showAvatars = settings.store.overlayShowAvatars !== false;
    const maxCount = Math.max(3, Math.min(7, Number(settings.store.overlayRowLength ?? 5)));

    const pageSize = mode === "current" ? 1 : maxCount;
    const visibleList = mode === "current"
        ? [cycleSnapshot[cycleIndex]]
        : cycleSnapshot;

    let pageCount = 1;
    let currentPage = 0;
    if (mode !== "current") {
        pageCount = Math.max(1, Math.ceil(visibleList.length / pageSize));
        currentPage = Math.min(pageCount - 1, Math.floor((cycleIndex >= 0 ? cycleIndex : 0) / pageSize));
    }

    const start = currentPage * pageSize;
    const end = Math.min(start + pageSize, visibleList.length);
    const pageItems = visibleList.slice(start, end);

    const cards = pageItems.map(id => {
        const { name, avatar } = getDisplayForChannel(id!);
        const isActive = id === cycleSnapshot[cycleIndex];

        return (
            <div
                key={id}
                className={cl("background")}
                style={{
                    boxShadow: isActive
                        ? "0 0 0 2px var(--brand-500) inset, 0 4px 12px rgba(0, 0, 0, 0.25)"
                        : "0 2px 8px rgba(0, 0, 0, 0.15)"
                }}
            >
                {showAvatars && avatar && (
                    <img alt="" src={avatar} className={cl("avatar")} />
                )}
                <div className={cl("name")}>{name}</div>
            </div>
        );
    });

    const dots = pageCount > 1 ? (
        <div className={cl("page-indicator-container")}>
            {Array.from({ length: pageCount }).map((_, i) => (
                <div
                    key={i}
                    className={cl("page-indicator")}
                    style={{
                        background: i === currentPage ? "var(--brand-500)" : "var(--interactive-muted)",
                        opacity: i === currentPage ? 1 : 0.6
                    }}
                />
            ))}
        </div>
    ) : null;

    return (
        <div className={cl("overlay-container")}>
            <div className={cl("cards-container")}>
                <div className={cl("cards")}>{cards}</div>
                {dots}
            </div>
        </div>
    );
}

function showCycleToast() {
    if (settings.store.visualStyle !== "toast") return;
    const id = cycleSnapshot[cycleIndex];
    if (!id) return;
    const { name } = getDisplayForChannel(id);
    showToast({
        text: `Cambiando a: ${name}`,
        position: "bottom",
        duration: Number(settings.store.toastDurationMs ?? 600)
    });
}

function onGuildSelect({ guildId }: { guildId?: string | null; }) {
    if (!isCyclingSessionActive) return;
    if (guildId) {
        const targetId = cycleSnapshot[cycleIndex];
        if (targetId) ChannelRouter.transitionToChannel(targetId);
    }
}

function onChannelSelect({ channelId }: { channelId?: string | null; }) {
    if (suppressRdmsWhileCycling) return;
    if (!channelId) return;
    if (!isDirectMessageChannel(channelId)) return;
    pushChannelToFront(channelId);
}

async function clearHistory() {
    rmdsDmChannelIds = [];
    cycleSnapshot = [];
    cycleIndex = -1;
    await DataStore.set(STORAGE_KEY, []);
    showToast({ text: "Historial de MD recientes borrado.", variant: "success" });
}

export const recentDMSwitcherModule: CordyModule = {
    id: "recentDMSwitcher",
    name: "RecentDMSwitcher",
    description: "Permite alternar con Ctrl+Tab entre los mensajes directos usados recientemente (Ctrl+Mayús+Tab al revés).",
    settingKey: "enableRecentDMSwitcher",
    conflicts: [
        {
            plugin: "RecentDMSwitcher",
            severity: "danger",
            reason: "El plugin individual RecentDMSwitcher captura el mismo atajo Ctrl+Tab y muestra su propia superposición.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    async start() {
        const saved = await DataStore.get<string[]>(STORAGE_KEY);
        rmdsDmChannelIds = Array.isArray(saved) ? sanitizeHistory(saved) : [];

        const current = SelectedChannelStore.getChannelId();
        if (isDirectMessageChannel(current)) pushChannelToFront(current!);

        if (!listenersAttached) {
            document.addEventListener("keydown", onKeyDown, true);
            document.addEventListener("keyup", onKeyUp, true);
            listenersAttached = true;
        }
        if (!fluxAttached) {
            FluxDispatcher.subscribe("GUILD_SELECT", onGuildSelect);
            FluxDispatcher.subscribe("CHANNEL_SELECT", onChannelSelect);
            fluxAttached = true;
        }
    },
    stop() {
        if (listenersAttached) {
            document.removeEventListener("keydown", onKeyDown, true);
            document.removeEventListener("keyup", onKeyUp, true);
            listenersAttached = false;
        }
        if (fluxAttached) {
            FluxDispatcher.unsubscribe("GUILD_SELECT", onGuildSelect);
            FluxDispatcher.unsubscribe("CHANNEL_SELECT", onChannelSelect);
            fluxAttached = false;
        }
        isCyclingSessionActive = false;
        suppressRdmsWhileCycling = false;
        cycleSnapshot = [];
        cycleIndex = -1;
        unmountOverlay();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableRecentDMSwitcher"
                description="Cambiar entre MD recientes: mantén pulsado Ctrl y pulsa Tab para recorrer tus conversaciones privadas recientes; añade Mayús para ir en sentido inverso y suelta Ctrl para abrir la seleccionada."
                authors="mmeta (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El historial se guarda localmente en el almacén de datos de Vencord y se limita al número de usuarios configurado.",
                    "Puedes elegir entre superposición estilo Alt+Tab, aviso emergente o sin indicador visual.",
                    "Al desactivar el módulo se liberan el atajo y la superposición, pero el historial guardado se conserva."
                ]}
            >
                <Button size="small" variant="dangerSecondary" onClick={() => void clearHistory()}>
                    Borrar historial de MD recientes
                </Button>
            </ModulePanel>
        );
    }
};
