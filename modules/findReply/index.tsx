/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FindReply de Vendicated y colaboradores (GPL-3.0-or-later).
 * Autor original: newwares.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { addMessagePopoverButton, removeMessagePopoverButton } from "@api/MessagePopover";
import type { Message } from "@vencord/discord-types";
import { findByPropsLazy } from "@webpack";
import { createRoot, MessageStore, showToast } from "@webpack/common";
import type { Root } from "react-dom/client";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import ReplyNavigator from "./ReplyNavigator";

const settings = createCordySettings({
    includePings: "findReplyIncludePings",
    includeAuthor: "findReplyIncludeAuthor",
    hideButtonIfNoReply: "findReplyHideButtonIfNoReply"
});

export const jumper: any = findByPropsLazy("jumpToMessage");

const POPOVER_ID = "cordy-find-reply";
let root: Root | null = null;
let element: HTMLDivElement | null = null;
let madeComponent = false;

function FindReplyIcon() {
    return (
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" width="18" height="18">
            <path d="M 7 3 L 7 11 C 7 11 7 12 6 12 L 5 12 C 4 12 4 12 4.983 13.115 L 8.164 17.036 C 9 18 9 18 9.844 17.018 L 12.991 13.277 C 14 12 14 12 13.006 11.985 L 12 12 C 12 12 11 12 11 11 L 11 3 C 11 2 11 2 10 2 L 8 2 C 7 2 7 2 7 3" />
        </svg>
    );
}

function findReplies(message: Message): Message[] {
    const allMessages = [...(MessageStore.getMessages(message.channel_id)?._array ?? [])]
        .filter((entry: any) => !entry.deleted)
        .sort((a: any, b: any) => a.timestamp.toString().localeCompare(b.timestamp.toString()));

    const found: Message[] = [];
    for (const other of allMessages as any[]) {
        if (other.timestamp.toString().localeCompare(message.timestamp.toString()) <= 0) continue;

        if (other.messageReference?.message_id === message.id) {
            found.push(other);
            continue;
        }
        if (settings.store.includePings && other.content?.includes(`<@${message.author.id}>`)) {
            found.push(other);
            continue;
        }
        if (settings.store.includeAuthor) {
            const referenced = allMessages.find((entry: any) => entry.id === other.messageReference?.message_id);
            if (referenced?.author?.id === message.author.id) found.push(other);
        }
    }
    return found;
}

function renderReplyNavigator(replies: Message[]) {
    const container = document.querySelector("[class*=channelBottomBarArea_]");
    if (!container) {
        showToast({ text: "No se encontró el contenedor de la barra inferior del chat.", variant: "critical" });
        return;
    }

    if (!madeComponent || !root) {
        madeComponent = true;
        element = document.createElement("div");
        container.appendChild(element);
        root = createRoot(element);
    }
    root.render(<ReplyNavigator replies={replies} />);
}

function cleanupReplyNavigator() {
    root?.unmount();
    root = null;
    element?.remove();
    element = null;
}

function renderFindReplyButton(message: Message) {
    if (!isCordySettingTrue("enableFindReply") || !message?.id) return null;

    const replies = findReplies(message);
    if (settings.store.hideButtonIfNoReply && replies.length === 0) return null;

    return {
        label: "Saltar a la respuesta",
        icon: FindReplyIcon,
        onClick: async () => {
            if (!replies.length) {
                showToast({ text: "No se encontró ninguna respuesta.", variant: "critical" });
                return;
            }

            const first = replies[0];
            jumper.jumpToMessage({
                channelId: first.channel_id,
                messageId: first.id,
                flash: true,
                jumpType: "INSTANT"
            });

            if (replies.length > 1) {
                showToast({ text: "Usa el panel inferior para recorrer las respuestas.", variant: "default" });
                renderReplyNavigator(replies);
            }
        }
    };
}

export const findReplyModule: CordyModule = {
    id: "findReply",
    name: "FindReply",
    description: "Permite saltar a la primera respuesta de un mensaje y recorrer el resto con un navegador en la parte inferior del chat.",
    settingKey: "enableFindReply",
    conflicts: [
        {
            plugin: "FindReply",
            severity: "danger",
            reason: "El plugin individual FindReply añade el mismo botón y navegador de respuestas.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addMessagePopoverButton(POPOVER_ID, renderFindReplyButton as any, FindReplyIcon);
        if (!isCordySettingTrue("enableFindReply")) removeMessagePopoverButton(POPOVER_ID);
    },
    stop() {
        removeMessagePopoverButton(POPOVER_ID);
        cleanupReplyNavigator();
        madeComponent = false;
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableFindReply"
                description="Buscar respuestas: añade un botón al menú de mensaje para saltar a las respuestas de ese mensaje, incluyendo opcionalmente menciones o respuestas a su autor."
                authors="newwares (Vencord/Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El botón de mensaje se registra dinámicamente al activar el módulo, sin recargar Discord.",
                    "Si hay varias respuestas, aparece un navegador flotante con páginas y un botón para cerrarlo."
                ]}
            />
        );
    }
};
