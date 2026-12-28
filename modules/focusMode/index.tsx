/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FocusMode de Vendicated y colaboradores (GPL-3.0-or-later).
 * Autor original: AutumnVN.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addContextMenuPatch, removeContextMenuPatch } from "@api/ContextMenu";
import type { Channel, Guild } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { Menu, React } from "@webpack/common";
import type { ReactNode } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue, readCordySetting } from "../compartido/settingsAdapter";
import { onSettingChange } from "../settingsHooks";
import type { CordyModule } from "../types";

const SortedGuildStore: any = findStoreLazy("SortedGuildStore");
const PrivateChannelSortStore: any = findStoreLazy("PrivateChannelSortStore");
const PrivateChannelReadStateStore: any = findStoreLazy("PrivateChannelReadStateStore");

const settings = createCordySettings({
    focusMode: "enableFocusMode",
    serverWhitelist: "focusModeServerWhitelist",
    dmWhitelist: "focusModeDmWhitelist"
});

let updateSortedGuildStore: (() => void) | undefined;
let updatePrivateChannelReadStateStore: (() => void) | undefined;
let unsubscribers: Array<() => void> = [];

export function focusModeActive(): boolean {
    return isCordySettingTrue("enableFocusMode");
}

export function focusModeServerWhitelist(): string {
    return String(readCordySetting<string>("focusModeServerWhitelist") ?? "");
}

export function focusModeDmWhitelist(): string {
    return String(readCordySetting<string>("focusModeDmWhitelist") ?? "");
}

export function focusModeSetUpdateSortedGuildStore(fn: () => void) {
    updateSortedGuildStore = fn;
}

export function focusModeSetUpdatePrivateChannelReadStateStore(fn: () => void) {
    updatePrivateChannelReadStateStore = fn;
}

export const focusModePatches = [
    {
        find: '"SortedGuildStore"',
        replacement: [
            {
                match: /for\(let (\i) in \i\.\i\.getGuilds\(\)\)/,
                replace: "$& !($self.focusModeActive() && !($self.focusModeServerWhitelist().includes($1) || !$1)) &&"
            },
            {
                match: /!\i\.\i\.isUnavailable\((\i\.id)\)/,
                replace: "$& || $self.focusModeActive() && !$self.focusModeServerWhitelist().includes($1)"
            },
            {
                match: /function (\i)\(\)\{.+?\.getGuildFolders\(\)\)&&/,
                replace: "$self.focusModeSetUpdateSortedGuildStore($1);$&"
            }
        ]
    },
    {
        find: '"UserGuildSettingsStore"',
        replacement: [
            {
                match: /isMuted\((\i)\){/,
                replace: "$& if ($self.focusModeActive() && !($self.focusModeServerWhitelist().includes($1) || !$1)) return true;"
            },
            {
                match: /isChannelMuted\(\i,(\i)\){/,
                replace: "$& if ($self.focusModeActive() && !$self.focusModeDmWhitelist().includes($1)) return true;"
            }
        ]
    },
    {
        find: '"GuildsBar"',
        replacement: [
            {
                match: /\.setNodeRef,draggable:!0/g,
                replace: "$& && !$self.focusModeActive()"
            }
        ]
    },
    {
        find: '"PrivateChannelSortStore"',
        replacement: [
            {
                match: /getPrivateChannelIds\(\)\{return (\i)\(\)/g,
                replace: "$&.filter(id => !($self.focusModeActive() && !$self.focusModeDmWhitelist().includes(id)))"
            }
        ]
    },
    {
        find: '"PrivateChannelReadStateStore"',
        replacement: [
            {
                match: /getUnreadPrivateChannelIds\(\)\{return (\i)/g,
                replace: "$&.filter(id => !($self.focusModeActive() && !$self.focusModeDmWhitelist().includes(id)))"
            },
            {
                match: /function (\i)\(\)\{.+?\.getPrivateChannelIds\(\)\.filter/,
                replace: "$self.focusModeSetUpdatePrivateChannelReadStateStore($1);$&"
            }
        ]
    }
];

function refreshFocusMode() {
    try {
        updateSortedGuildStore?.();
        SortedGuildStore.emitChange();
    } catch { }
    try {
        PrivateChannelSortStore.emitChange();
    } catch { }
    try {
        updatePrivateChannelReadStateStore?.();
        PrivateChannelReadStateStore.emitChange();
    } catch { }
}

function toggleServerWhitelist(children: ReactNode[], { guild }: { guild?: Guild; }) {
    if (!guild || focusModeActive()) return;

    const whitelist = focusModeServerWhitelist().split(",").map(id => id.trim()).filter(Boolean);
    const included = whitelist.includes(guild.id);

    children.splice(-1, 0,
        <Menu.MenuItem
            id="cordy-focus-mode-toggle-server-whitelist"
            label={included ? "Quitar del modo concentración" : "Añadir al modo concentración"}
            action={() => {
                const next = included
                    ? whitelist.filter(id => id !== guild.id)
                    : [...whitelist, guild.id];
                settings.store.serverWhitelist = next.join(",");
                refreshFocusMode();
            }}
        />
    );
}

function toggleDmWhitelist(children: ReactNode[], { channel }: { channel?: Channel; }) {
    if (!channel || !(channel.isDM() || channel.isGroupDM()) || focusModeActive()) return;

    const whitelist = focusModeDmWhitelist().split(",").map(id => id.trim()).filter(Boolean);
    const included = whitelist.includes(channel.id);

    children.splice(-1, 0,
        <Menu.MenuItem
            id="cordy-focus-mode-toggle-dm-whitelist"
            label={included ? "Quitar del modo concentración" : "Añadir al modo concentración"}
            action={() => {
                const next = included
                    ? whitelist.filter(id => id !== channel.id)
                    : [...whitelist, channel.id];
                settings.store.dmWhitelist = next.join(",");
                refreshFocusMode();
            }}
        />
    );
}

export const focusModeModule: CordyModule = {
    id: "focusMode",
    name: "FocusMode",
    description: "Oculta y silencia todos los servidores y mensajes directos excepto los incluidos en las listas blancas.",
    settingKey: "enableFocusMode",
    conflicts: [
        {
            plugin: "FocusMode",
            severity: "danger",
            reason: "El plugin individual FocusMode aplica los mismos parches para ocultar servidores y MD.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addContextMenuPatch("guild-context", toggleServerWhitelist as any);
        addContextMenuPatch("user-context", toggleDmWhitelist as any);
        addContextMenuPatch("gdm-context", toggleDmWhitelist as any);

        unsubscribers = [
            onSettingChange("enableFocusMode", () => refreshFocusMode()),
            onSettingChange("focusModeServerWhitelist", () => refreshFocusMode()),
            onSettingChange("focusModeDmWhitelist", () => refreshFocusMode())
        ];

        if (focusModeActive()) refreshFocusMode();
    },
    stop() {
        removeContextMenuPatch("guild-context", toggleServerWhitelist as any);
        removeContextMenuPatch("user-context", toggleDmWhitelist as any);
        removeContextMenuPatch("gdm-context", toggleDmWhitelist as any);

        for (const unsubscribe of unsubscribers) unsubscribe();
        unsubscribers = [];
        refreshFocusMode();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableFocusMode"
                description="Modo concentración: oculta y silencia los servidores y canales privados que no estén en las listas blancas, manteniendo solo lo que elijas."
                authors="AutumnVN"
                license="GPL-3.0-or-later"
                notes={[
                    "Los servidores y MD permitidos se configuran en los ajustes de Cordy como IDs separados por comas; también puedes añadirlos o quitarlos desde sus menús contextuales cuando el modo concentración está desactivado.",
                    "El modo concentración no borra ni marca como leídos los mensajes ni abandona servidores: solo oculta y silencia su visualización hasta que lo desactives.",
                    "Los parches se aplican al cargar Cordy y respetan el estado del módulo y las listas blancas en tiempo real."
                ]}
            />
        );
    }
};
