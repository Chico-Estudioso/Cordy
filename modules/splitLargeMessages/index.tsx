/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en SplitLargeMessages de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: Reycko y justjxke.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addMessagePreSendListener, removeMessagePreSendListener, type MessageSendListener } from "@api/MessageEvents";
import { copyWithToast, getCurrentChannel, insertTextIntoChatInputBox, sendMessage } from "@utils/discord";
import { Logger } from "@utils/Logger";
import { sleep } from "@utils/misc";
import type { Channel } from "@vencord/discord-types";
import { ChannelStore, ComponentDispatch, PermissionsBits, PermissionStore, showToast, UserStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { splitMessage, type SplitMode } from "./splitMessage";

const MESSAGE_LIMIT = 2000;
const NITRO_MESSAGE_LIMIT = 4000;
const SLOWMODE_BUFFER_MS = 250;
const logger = new Logger("Cordy.SplitLargeMessages");
const splitModes = new Set<SplitMode>(["characters", "spaces", "newlines"]);

const settings = createCordySettings({
    sendDelay: "splitSendDelay",
    splitMode: "splitMode",
    splitInSlowmode: "splitInSlowmode",
    slowmodeMax: "slowmodeMax"
});

export function isSplitLargeMessagesActive() {
    return isCordySettingTrue("enableSplitLargeMessages");
}

function getMessageLimit() {
    return UserStore.getCurrentUser()?.premiumType === 2 ? NITRO_MESSAGE_LIMIT : MESSAGE_LIMIT;
}

function getSplitMode(value: unknown): SplitMode {
    return typeof value === "string" && splitModes.has(value as SplitMode)
        ? value as SplitMode
        : "newlines";
}

function canBypassSlowmode(channel: Channel) {
    return PermissionStore.can(PermissionsBits.MANAGE_MESSAGES, channel)
        || PermissionStore.can(PermissionsBits.MANAGE_CHANNELS, channel);
}

function getSendDelay(channel: Channel) {
    const configuredDelay = Number(settings.store.sendDelay ?? 1) * 1000;
    const slowmodeDelay = (channel.rateLimitPerUser ?? 0) * 1000;

    return canBypassSlowmode(channel)
        ? configuredDelay
        : Math.max(configuredDelay, slowmodeDelay + SLOWMODE_BUFFER_MS);
}

function canSplitInChannel(channel: Channel | undefined) {
    if (!channel) return false;
    if (!channel.rateLimitPerUser || canBypassSlowmode(channel)) return true;

    return Boolean(settings.store.splitInSlowmode)
        && channel.rateLimitPerUser <= Number(settings.store.slowmodeMax ?? 5);
}

async function sendChunks(channelId: string, chunks: string[], delay: number) {
    let sent = 0;

    try {
        for (const [index, chunk] of chunks.entries()) {
            await sendMessage(channelId, { content: chunk }, true);
            sent++;

            if (index < chunks.length - 1) await sleep(delay);
        }
    } catch (error) {
        logger.error(`Error tras enviar ${sent}/${chunks.length} fragmentos.`, error);
        return sent;
    }

    return sent;
}

function restoreUnsentContent(channelId: string, chunks: string[], sent: number) {
    const unsentContent = chunks.slice(sent).join("");
    if (!unsentContent) return;

    if (getCurrentChannel()?.id === channelId) {
        insertTextIntoChatInputBox(unsentContent);
    } else {
        copyWithToast(unsentContent, "Los fragmentos no enviados se copiaron al portapapeles.");
    }
}

const listener: MessageSendListener = async (channelId, message) => {
    if (!isSplitLargeMessagesActive()) return;

    const limit = getMessageLimit();
    if (message.content.length <= limit) return;

    const channel = ChannelStore.getChannel(channelId);
    if (!canSplitInChannel(channel)) {
        showToast({
            text: "No se puede dividir este mensaje por el modo lento del canal.",
            variant: "critical"
        });
        return { cancel: true };
    }

    const chunks = splitMessage(message.content, limit, getSplitMode(settings.store.splitMode));
    ComponentDispatch.dispatchToLastSubscribed("CLEAR_TEXT");

    const sent = await sendChunks(channelId, chunks, getSendDelay(channel!));
    if (sent !== chunks.length) {
        restoreUnsentContent(channelId, chunks, sent);
        showToast({
            text: `Solo se enviaron ${sent}/${chunks.length} fragmentos del mensaje.`,
            variant: "critical"
        });
    }

    return { cancel: true };
};

export const splitLargeMessagesPatches = [
    {
        find: 'type:"MESSAGE_LENGTH_UPSELL"',
        replacement: {
            match: /if\((\i\.length)>(\i)/,
            replace: "if(!$self.isSplitLargeMessagesActive()&&$1>$2"
        }
    },
    {
        find: ".onHideAutocomplete?",
        replacement: {
            match: /(?<=getData\(\i\.type\);)if\((\i\.length)>(\i)\)/,
            replace: "if(!$self.isSplitLargeMessagesActive()&&$1>$2)"
        }
    }
];

export const splitLargeMessagesModule: CordyModule = {
    id: "splitLargeMessages",
    name: "SplitLargeMessages",
    description: "Divide automáticamente los mensajes que superan el límite de Discord en varios fragmentos antes de enviarlos.",
    settingKey: "enableSplitLargeMessages",
    conflicts: [
        {
            plugin: "SplitLargeMessages",
            severity: "danger",
            reason: "El plugin individual SplitLargeMessages divide los mismos mensajes largos.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addMessagePreSendListener(listener);
    },
    stop() {
        removeMessagePreSendListener(listener);
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableSplitLargeMessages"
                description="Dividir mensajes largos: si intentas enviar un texto que supera el límite de Discord (2000 caracteres, o 4000 con Nitro), se envía en varios fragmentos consecutivos."
                authors="Reycko y justjxke (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El oyente de envío se registra dinámicamente al activar el módulo, pero los parches que omiten la comprobación de longitud de Discord se aplican al cargar Cordy; si activas el módulo tras iniciar Discord puede hacer falta recargar para poder escribir mensajes largos.",
                    "En canales con modo lento se espera el tiempo necesario entre fragmentos; puedes permitir dividir en modo lento hasta el máximo configurado.",
                    "Si falla el envío de algún fragmento, el texto restante se restaura en el cuadro de chat o se copia al portapapeles."
                ]}
            />
        );
    }
};
