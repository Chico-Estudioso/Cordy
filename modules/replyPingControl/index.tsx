/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ReplyPingControl de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: ant0n, MrDiamond y keircn.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { MessageStore, UserStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const settings = createCordySettings({
    alwaysPingOnReply: "replyPingAlwaysOnReply",
    replyPingWhitelist: "replyPingWhitelist",
    replyPingBlacklist: "replyPingBlacklist"
});

export const replyPingControlPatches = [
    {
        find: "_channelMessages",
        replacement: {
            match: /receiveMessage\((\i)\)\{/,
            replace: "$&$self.modifyReplyPingMentions($1);"
        }
    }
];

export function modifyReplyPingMentions(message: any): void {
    if (!isCordySettingTrue("enableReplyPingControl") || !message) return;

    const user = UserStore.getCurrentUser();
    if (!user || message.author?.id === user.id) return;

    const reference = message.message_reference ?? message.messageReference;
    if (!reference) return;
    const repliedMessage = MessageStore.getMessage(reference.channel_id ?? reference.channelId, reference.message_id ?? reference.messageId);
    if (!repliedMessage || repliedMessage.author?.id !== user.id) return;

    const blacklist = String(settings.store.replyPingBlacklist ?? "").split(",").map((id: string) => id.trim()).filter(Boolean);
    const whitelist = String(settings.store.replyPingWhitelist ?? "").split(",").map((id: string) => id.trim()).filter(Boolean);
    const authorId = message.author?.id;

    if (blacklist.includes(authorId)) {
        message.mentions = (message.mentions ?? []).filter((mention: any) => mention.id !== user.id);
        return;
    }

    if (whitelist.includes(authorId) || settings.store.alwaysPingOnReply) {
        if (!message.mentions?.some((mention: any) => mention.id === user.id)) {
            message.mentions = [...(message.mentions ?? []), user];
        }
    } else {
        message.mentions = (message.mentions ?? []).filter((mention: any) => mention.id !== user.id);
    }
}

export const replyPingControlModule: CordyModule = {
    id: "replyPingControl",
    name: "ReplyPingControl",
    description: "Controla si quieres recibir ping cuando alguien responde a tus mensajes, con listas de permitidos y bloqueados.",
    settingKey: "enableReplyPingControl",
    conflicts: [
        {
            plugin: "ReplyPingControl",
            severity: "danger",
            reason: "El plugin individual ReplyPingControl modifica las mismas menciones de respuesta.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableReplyPingControl"
                description="Control de ping en respuestas: decide si te avisan al responder a tus mensajes y excluye o incluye usuarios concretos por ID."
                authors="ant0n, MrDiamond y keircn (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El parche se aplica al cargar Cordy, pero solo actúa mientras el módulo está activado.",
                    "Las listas se escriben como IDs de usuario separados por comas; la lista de bloqueados tiene prioridad."
                ]}
            />
        );
    }
};
