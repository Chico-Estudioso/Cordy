/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en IgnoreCalls de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: TheArmagan y thororen.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addContextMenuPatch, removeContextMenuPatch } from "@api/ContextMenu";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { classNameFactory } from "@utils/css";
import type { Channel } from "@vencord/discord-types";
import { findComponentByCodeLazy } from "@webpack";
import { FluxDispatcher, Menu, React, Tooltip, UserStore } from "@webpack/common";
import type { ReactNode } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

interface CallUpdate {
    ringing: string[];
    ongoingRings: string[];
    messageId: string;
    region: string;
}

const cl = classNameFactory("cordy-ignore-calls-");
const Deafen = findComponentByCodeLazy<{ color?: string; }>("0-1.02-.1H3.05a9");

const callArgs: CallUpdate = {
    ringing: [],
    ongoingRings: [],
    messageId: "",
    region: ""
};

const ignoredChannelIds = new Set<string>();
let fluxAttached = false;

const settings = createCordySettings({
    permanentlyIgnoredUsers: "ignoreCallsPermanentlyIgnoredUsers"
});

export function isIgnoreCallsActive() {
    return isCordySettingTrue("enableIgnoreCalls");
}

function getPermanentlyIgnored(): string[] {
    return String(settings.store.permanentlyIgnoredUsers ?? "")
        .split(",")
        .map(id => id.trim())
        .filter(Boolean);
}

function filterOngoingRings(currentUserId: string) {
    return callArgs.ongoingRings.filter(id => id !== currentUserId);
}

function dismissRinging(channelId: string) {
    const currentUserId = UserStore.getCurrentUser()?.id;
    if (!currentUserId) return;
    FluxDispatcher.dispatch({
        type: "CALL_UPDATE",
        channelId,
        ringing: callArgs.ringing.filter(id => id !== currentUserId),
        ongoingRings: filterOngoingRings(currentUserId),
        messageId: callArgs.messageId,
        region: callArgs.region
    });
}

function onCallUpdate(data: Partial<CallUpdate>) {
    callArgs.ringing = data.ringing ?? [];
    callArgs.ongoingRings = Array.isArray(data.ongoingRings) ? data.ongoingRings : [];
    callArgs.messageId = data.messageId ?? "";
    callArgs.region = data.region ?? "";
}

function onIgnoreContextPatch(children: ReactNode[], props: { channel?: Channel; }) {
    if (!isIgnoreCallsActive() || !props?.channel) return;
    children.push(<IgnoreCallsMenuItems channel={props.channel} />);
}

function IgnoreCallsMenuItems({ channel }: { channel: Channel; }) {
    const [tempChecked, setTempChecked] = React.useState(() => ignoredChannelIds.has(channel.id));
    const [permChecked, setPermChecked] = React.useState(() => getPermanentlyIgnored().includes(channel.id));

    return (
        <>
            <Menu.MenuSeparator />
            <Menu.MenuCheckboxItem
                id="cordy-ignore-calls-temp"
                label="Ignorar llamadas temporalmente"
                checked={tempChecked}
                action={() => {
                    if (tempChecked) ignoredChannelIds.delete(channel.id);
                    else ignoredChannelIds.add(channel.id);
                    setTempChecked(!tempChecked);
                }}
            />
            <Menu.MenuCheckboxItem
                id="cordy-ignore-calls-perm"
                label="Ignorar llamadas permanentemente"
                checked={permChecked}
                action={() => {
                    const updated = getPermanentlyIgnored();
                    if (permChecked) {
                        const index = updated.indexOf(channel.id);
                        if (index >= 0) updated.splice(index, 1);
                    } else {
                        updated.push(channel.id);
                    }
                    settings.store.permanentlyIgnoredUsers = updated.join(", ");
                    setPermChecked(!permChecked);
                }}
            />
        </>
    );
}

export const renderIgnore = ErrorBoundary.wrap(({ channel }: { channel?: Channel; }) => {
    if (!isIgnoreCallsActive() || !channel?.id) return null;

    const currentUserId = UserStore.getCurrentUser()?.id;
    if (!currentUserId) return null;

    if (ignoredChannelIds.has(channel.id) || getPermanentlyIgnored().includes(channel.id)) {
        dismissRinging(channel.id);
        return null;
    }

    return (
        <ErrorBoundary noop>
            <Tooltip text="Ignorar llamada">
                {({ onMouseEnter, onMouseLeave }) => (
                    <Button
                        className={cl("button")}
                        size="small"
                        onMouseEnter={onMouseEnter}
                        onMouseLeave={onMouseLeave}
                        onClick={e => {
                            e.preventDefault();
                            e.stopPropagation();
                            dismissRinging(channel.id);
                        }}
                    >
                        {Deafen ? <Deafen color="var(--interactive-icon-active)" /> : null}
                    </Button>
                )}
            </Tooltip>
        </ErrorBoundary>
    );
}, { noop: true });

export const ignoreCallsPatches = [
    {
        find: "#{intl::INCOMING_CALL_ELLIPSIS}",
        replacement: {
            match: /(?<=onCallJoined:\(\).{0,150})\(\i\)\}\),className:\i\.\i\}\)/,
            replace: "$&,$self.renderIgnore({channel:arguments[0].channel})"
        }
    }
];

export const ignoreCallsModule: CordyModule = {
    id: "ignoreCalls",
    name: "IgnoreCalls",
    description: "Permite ignorar temporal o permanentemente llamadas de usuarios concretos o grupos de mensajes directos.",
    settingKey: "enableIgnoreCalls",
    conflicts: [
        {
            plugin: "IgnoreCalls",
            severity: "danger",
            reason: "El plugin individual IgnoreCalls añade el mismo botón para ignorar llamadas.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addContextMenuPatch("user-context", onIgnoreContextPatch as any);
        addContextMenuPatch("gdm-context", onIgnoreContextPatch as any);
        if (!fluxAttached) {
            FluxDispatcher.subscribe("CALL_UPDATE", onCallUpdate);
            fluxAttached = true;
        }
    },
    stop() {
        removeContextMenuPatch("user-context", onIgnoreContextPatch as any);
        removeContextMenuPatch("gdm-context", onIgnoreContextPatch as any);
        if (fluxAttached) {
            FluxDispatcher.unsubscribe("CALL_UPDATE", onCallUpdate);
            fluxAttached = false;
        }
        ignoredChannelIds.clear();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableIgnoreCalls"
                description="Ignorar llamadas: añade opciones en los menús contextuales de usuarios y grupos para ignorar sus llamadas temporalmente o de forma permanente, y un botón en la llamada entrante para descartarla."
                authors="TheArmagan y thororen (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El botón de ignorar se añade al parche de llamadas entrantes al cargar Cordy y solo actúa mientras el módulo está activado.",
                    "Las llamadas ignoradas temporalmente se olvidan al reiniciar Discord; las permanentes se guardan en los ajustes de Cordy como IDs separados por comas.",
                    "Al desactivar el módulo se quitan los menús contextuales y se dejan de escuchar eventos de llamadas."
                ]}
            />
        );
    }
};
