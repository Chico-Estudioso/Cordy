/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportMessages de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: veygax y dat_insanity.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { addContextMenuPatch, removeContextMenuPatch } from "@api/ContextMenu";
import { showNotification } from "@api/Notifications";
import ErrorBoundary from "@components/ErrorBoundary";
import { copyToClipboard } from "@utils/clipboard";
import { saveFile } from "@utils/web";
import type { Message } from "@vencord/discord-types";
import { Menu, showToast } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue, readCordySetting } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import type { ContactsExport, ContactsList } from "./types";

const settings = createCordySettings({
    openFileAfterExport: "exportMessagesOpenFileAfterExport",
    exportContacts: "exportMessagesExportContacts"
});

let contactList: ContactsExport | undefined;

function isActive() {
    return isCordySettingTrue("enableExportMessages");
}

function formatMessage(message: Message) {
    const { author } = message;
    const timestamp = new Date(message.timestamp.toString()).toLocaleString("es-ES");

    let content = `[${timestamp}] ${author.username}`;
    if (author.discriminator !== "0") {
        content += `#${author.discriminator}`;
    }
    content += `: ${message.content}`;

    if (message.attachments?.length > 0) {
        content += "\n  Adjuntos:";
        message.attachments.forEach(attachment => {
            content += `\n    - ${attachment.filename} (${attachment.url})`;
        });
    }

    if (message.embeds?.length > 0) {
        content += "\n  Embeds:";
        message.embeds.forEach(embed => {
            if (embed.rawTitle) content += `\n    Título: ${embed.rawTitle}`;
            if (embed.rawDescription) content += `\n    Descripción: ${embed.rawDescription}`;
            if (embed.url) content += `\n    URL: ${embed.url}`;
        });
    }

    return content;
}

function revealExportedFile(path: unknown) {
    if (typeof path !== "string" || !path) return;
    try {
        const nativeFileManager = (DiscordNative as any)?.fileManager;
        if (typeof nativeFileManager?.showItemInFolder === "function") {
            nativeFileManager.showItemInFolder(path);
        }
    } catch { }
}

async function exportMessage(message: Message) {
    const timestamp = new Date(message.timestamp.toString()).toISOString().split("T")[0];
    const filename = `mensaje-${message.id}-${timestamp}.txt`;
    const content = formatMessage(message);

    try {
        if (IS_DISCORD_DESKTOP) {
            const data = new TextEncoder().encode(content);
            const result = await DiscordNative.fileManager.saveWithDialog(data, filename);

            if (result && settings.store.openFileAfterExport) {
                revealExportedFile(result);
            }
        } else {
            const file = new File([content], filename, { type: "text/plain;charset=utf-8" });
            saveFile(file);
        }

        showNotification({
            title: "Exportar mensaje",
            body: `Mensaje exportado correctamente como ${filename}`,
            icon: "📄"
        });
    } catch {
        showNotification({
            title: "Exportar mensaje",
            body: "No se pudo exportar el mensaje",
            icon: "❌"
        });
    }
}

function ExportIcon() {
    return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
        </svg>
    );
}

const messageContextMenuPatch = (children: Array<React.ReactElement<any> | null>, props: { message?: Message; }) => {
    if (!isActive() || !props?.message) return;

    children.push(
        <Menu.MenuItem
            id="cordy-export-message"
            label="Exportar mensaje"
            leadingAccessory={{ type: "icon", icon: ExportIcon }}
            action={() => exportMessage(props.message!)}
        />
    );
};

function getUsernames(contacts: ContactsList[], type: number): string[] {
    return contacts
        .filter(entry => entry.type === type)
        .map(entry => entry.user.discriminator === "0" ? entry.user.username : `${entry.user.username}#${entry.user.discriminator}`);
}

export function exportMessagesGetContacts(contacts: ContactsList[]) {
    contactList = {
        friendsAdded: getUsernames(contacts, 1),
        blockedUsers: getUsernames(contacts, 2),
        incomingFriendRequests: getUsernames(contacts, 3),
        outgoingFriendRequests: getUsernames(contacts, 4)
    };
}

export function exportMessagesRenderButton() {
    return (
        <ErrorBoundary noop key="cordy-export-contacts">
            <button className="cordy-export-contacts-button" onClick={() => copyContactsToClipboard()}>
                Exportar
            </button>
        </ErrorBoundary>
    );
}

export function copyContactsToClipboard() {
    if (contactList) {
        void copyToClipboard(JSON.stringify(contactList));
        showToast({
            text: "Contactos copiados al portapapeles correctamente.",
            variant: "success",
            duration: 3000,
            position: "bottom"
        });
        return;
    }

    showToast({
        text: "La lista de contactos aún no está disponible. Abre la pestaña «Todos» antes de exportar.",
        variant: "critical",
        duration: 3000,
        position: "bottom"
    });
}

export const exportMessagesPatches = [
    {
        find: "fetchRelationships(){",
        predicate: () => isCordySettingTrue("enableExportMessages") && readCordySetting<boolean>("exportMessagesExportContacts") === true,
        replacement: {
            match: /(\.then\(\i)=>(\i\.\i\.dispatch\({type:"LOAD_RELATIONSHIPS_SUCCESS",relationships:(\i\.body)}\))/,
            replace: "$1=>{$2; $self.exportMessagesGetContacts($3)}"
        }
    },
    {
        find: ".getLastFocusableElement()}",
        predicate: () => isCordySettingTrue("enableExportMessages") && readCordySetting<boolean>("exportMessagesExportContacts") === true,
        replacement: {
            match: /("aria-label":(\i).{0,25}children:null!=\i)\?(this\.renderChildren\(\i\)):null/,
            replace: "$1?($2===\"Todos\"||$2===\"Friends\"?[...$3,$self.exportMessagesRenderButton()]:$3):null"
        }
    }
];

export const exportMessagesModule: CordyModule = {
    id: "exportMessages",
    name: "ExportMessages",
    description: "Permite exportar cualquier mensaje a un archivo de texto y, opcionalmente, copiar la lista de contactos.",
    settingKey: "enableExportMessages",
    conflicts: [
        {
            plugin: "ExportMessages",
            severity: "danger",
            reason: "El plugin individual ExportMessages añade la misma opción de exportación al menú de mensajes.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addContextMenuPatch("message", messageContextMenuPatch);
    },
    stop() {
        removeContextMenuPatch("message", messageContextMenuPatch);
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableExportMessages"
                description="Exportar mensajes: añade al menú contextual de cada mensaje la opción de guardarlo como archivo de texto con autor, fecha, adjuntos y embeds."
                authors="veygax y dat_insanity (Equicord)"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "La exportación de mensajes se registra como menú contextual dinámico al activar el módulo.",
                    "La opción de exportar contactos usa parches estáticos de la pestaña Amigos; si la activas, recarga Discord para que aparezca el botón.",
                    "En Discord de escritorio el archivo se guarda con el diálogo del sistema; en navegador se descarga directamente."
                ]}
            />
        );
    }
};
