/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en UnreadCountBadge de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: Joona.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import type { Channel } from "@vencord/discord-types";
import { findComponentByCodeLazy } from "@webpack";
import { JoinedThreadsStore, ReadStateStore, UserGuildSettingsStore, useStateFromStores } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const NumberBadge = findComponentByCodeLazy("BADGE_NOTIFICATION_BACKGROUND", "let{count:");

const settings = createCordySettings({
    showOnMutedChannels: "unreadShowOnMutedChannels",
    notificationCountLimit: "unreadNotificationCountLimit"
});

export const unreadCountBadgePatches = [
    {
        find: "CHANNEL(void 0===",
        replacement: [
            {
                match: /\.Children\.count.+?:null(?<=,channel:\i.+?)/,
                replace: "$&,$self.renderUnreadCountBadge({channel: arguments[0].channel})"
            }
        ]
    },
    {
        find: "collapsedMax:6,voiceStates:",
        replacement: [
            {
                match: /mentionsCount:\i.{0,50}?null/,
                replace: "$&,$self.renderUnreadCountBadge({channel: arguments[0].thread})"
            }
        ]
    }
];

export const renderUnreadCountBadge = ErrorBoundary.wrap(({ channel }: { channel?: Channel; }) => {
    if (!isCordySettingTrue("enableUnreadCountBadge") || !channel) return null;

    const unreadCount = useStateFromStores([ReadStateStore], () => ReadStateStore.getUnreadCount(channel.id));
    if (!unreadCount) return null;

    const muted = channel.guild_id
        ? UserGuildSettingsStore.isChannelMuted(channel.guild_id, channel.id)
        : false;
    const threadMuted = channel.guild_id ? JoinedThreadsStore.isMuted(channel.id) : false;
    if (!settings.store.showOnMutedChannels && (muted || threadMuted)) return null;

    const count = unreadCount > 99 && settings.store.notificationCountLimit ? "+99" : unreadCount;

    return <NumberBadge color="var(--brand-500)" count={count} />;
}, { noop: true });

export const unreadCountBadgeModule: CordyModule = {
    id: "unreadCountBadge",
    name: "UnreadCountBadge",
    description: "Muestra insignias con el número de mensajes sin leer en los canales y hilos de la lista de canales.",
    settingKey: "enableUnreadCountBadge",
    conflicts: [
        {
            plugin: "UnreadCountBadge",
            severity: "danger",
            reason: "El plugin individual UnreadCountBadge añade las mismas insignias.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableUnreadCountBadge"
                description="Contador de no leídos: añade una insignia numérica junto a los canales y hilos con mensajes pendientes."
                authors="Joona (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Los parches se aplican al cargar Cordy y el contador respeta el estado del módulo al instante.",
                    "Puedes mostrar también el contador en canales silenciados y limitar la cifra a «+99» en los ajustes de Cordy."
                ]}
            />
        );
    }
};
