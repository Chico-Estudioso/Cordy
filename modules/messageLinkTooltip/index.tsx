/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MessageLinkTooltip de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: Kyuuhachi.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import { getUserSettingLazy } from "@api/UserSettings";
import ErrorBoundary from "@components/ErrorBoundary";
import type { Message } from "@vencord/discord-types";
import { findComponentByCodeLazy } from "@webpack";
import { ChannelStore, Constants, MessageStore, RestAPI, Tooltip, useEffect, useState, useStateFromStores } from "@webpack/common";
import type { ComponentType } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const MessageDisplayCompact = getUserSettingLazy("textAndImages", "messageDisplayCompact")!;
const ChannelMessage = findComponentByCodeLazy("isFirstMessageInForumPost", "trackAnnouncementViews") as ComponentType<any>;

const settings = createCordySettings({
    onLink: "messageLinkOnLink",
    onReply: "messageLinkOnReply",
    onForward: "messageLinkOnForward",
    display: "messageLinkDisplay"
});

function isActive() {
    return isCordySettingTrue("enableMessageLinkTooltip");
}

export const messageLinkTooltipPatches = [
    {
        find: '"channelMention",children:[null',
        replacement: {
            match: /(?<=\.jsxs\)\()(\i\.\i),\{(?=role:"link")/,
            replace: "$self.messageLinkMentionTooltip,{Component:$1,vcProps:arguments[0],"
        }
    },
    {
        find: "#{intl::REPLY_QUOTE_MESSAGE_NOT_LOADED}",
        replacement: {
            match: /(\i\.\i),\{(?=className:\i\(\)\(\i\.\i,\i\.\i)/g,
            replace: "$self.messageLinkReplyTooltip,{Component:$1,vcProps:arguments[0],"
        }
    },
    {
        find: "#{intl::MESSAGE_FORWARDED}",
        replacement: {
            match: /(\i\.\i),\{(?=className:\i\.\i,onClick:\i)/g,
            replace: "$self.messageLinkForwardTooltip,{Component:$1,vcProps:arguments[0],"
        }
    }
];

export const messageLinkMentionTooltip = ErrorBoundary.wrap(({ Component, vcProps, ...props }: any) => {
    if (!isActive() || !settings.store.onLink) return <Component {...props} />;
    return withTooltip(Component, props, vcProps?.messageId, vcProps?.channelId);
}, { noop: true });

export const messageLinkReplyTooltip = ErrorBoundary.wrap(({ Component, vcProps, ...props }: any) => {
    if (!isActive() || !settings.store.onReply) return <Component {...props} />;
    const reference = vcProps?.baseMessage?.messageReference;
    if (!reference) return <Component {...props} />;
    return withTooltip(Component, props, reference.message_id, reference.channel_id);
}, { noop: true });

export const messageLinkForwardTooltip = ErrorBoundary.wrap(({ Component, vcProps, ...props }: any) => {
    if (!isActive() || !settings.store.onForward) return <Component {...props} />;
    const reference = vcProps?.message?.messageReference;
    if (!reference) return <Component {...props} />;
    return withTooltip(Component, props, reference.message_id, reference.channel_id);
}, { noop: true });

function withTooltip(Component: ComponentType<any>, props: any, messageId?: string, channelId?: string) {
    if (!messageId || !channelId) return <Component {...props} />;
    return (
        <Tooltip
            tooltipClassName="c98-message-link-tooltip"
            text={(
                <ErrorBoundary>
                    <MessagePreview channelId={channelId} messageId={messageId} />
                </ErrorBoundary>
            )}
        >
            {({ onMouseEnter, onMouseLeave }) => (
                <Component {...props} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} />
            )}
        </Tooltip>
    );
}

function MessagePreview({ channelId, messageId }: { channelId: string; messageId: string; }) {
    const channel = ChannelStore.getChannel(channelId);
    const message = useMessage(channelId, messageId);
    const rawCompact = MessageDisplayCompact.useSetting();
    const display = settings.store.display;

    const compact = display === "compact" ? true : display === "cozy" ? false : Boolean(rawCompact);

    if (!message || !channel) {
        return <span>Cargando vista previa...</span>;
    }

    return (
        <ChannelMessage
            id={`cordy-message-link-tooltip-${messageId}`}
            message={message}
            channel={channel}
            subscribeToComponentDispatch={false}
            compact={compact}
        />
    );
}

function useMessage(channelId: string, messageId: string): Message | undefined {
    const cachedMessage = useStateFromStores(
        [MessageStore],
        () => MessageStore.getMessage(channelId, messageId)
    );
    const [message, setMessage] = useState<Message | undefined>(cachedMessage);

    useEffect(() => {
        if (message != null) return;
        let cancelled = false;
        (async () => {
            try {
                const res = await RestAPI.get({
                    url: Constants.Endpoints.MESSAGES(channelId),
                    query: {
                        limit: 1,
                        around: messageId
                    },
                    retries: 2
                });
                const rawMessage = res.body?.[0];
                if (!rawMessage || cancelled) return;
                const loaded = MessageStore.getMessages(channelId)
                    .receiveMessage(rawMessage)
                    .get(messageId);
                if (!cancelled) setMessage(loaded);
            } catch { }
        })();
        return () => { cancelled = true; };
    }, [channelId, messageId, message]);

    return message;
}

export const messageLinkTooltipModule: CordyModule = {
    id: "messageLinkTooltip",
    name: "MessageLinkTooltip",
    description: "Muestra una vista previa del mensaje al pasar el ratón por enlaces a mensajes, respuestas y mensajes reenviados.",
    settingKey: "enableMessageLinkTooltip",
    conflicts: [
        {
            plugin: "MessageLinkTooltip",
            severity: "danger",
            reason: "El plugin individual MessageLinkTooltip muestra las mismas vistas previas.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableMessageLinkTooltip"
                description="Vista previa de mensajes enlazados: al pasar el ratón sobre un enlace, una respuesta o un reenvío aparece el mensaje original con formato de Discord."
                authors="Kyuuhachi (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Los parches se aplican al cargar Cordy y respetan el estado del módulo y de cada opción al instante.",
                    "Puedes activar o desactivar las vistas previas en enlaces, respuestas y reenvíos, y elegir el estilo compacto, cómodo o automático."
                ]}
            />
        );
    }
};
