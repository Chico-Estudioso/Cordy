/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

import { addContextMenuPatch, findGroupChildrenByChildId, NavContextMenuPatchCallback, removeContextMenuPatch } from "@api/ContextMenu";
import { GuildStore, Menu, UserStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { debugLog, setDebugEnabled } from "./debug";
import { openExportModal } from "./ExportModal";

const settings = createCordySettings({
    includeEmbeds: "exportMarkdownIncludeEmbeds",
    includeReactions: "exportMarkdownIncludeReactions",
    includeAttachments: "exportMarkdownIncludeAttachments",
    includeEditHistory: "exportMarkdownIncludeEditHistory",
    includePinIndicator: "exportMarkdownIncludePinIndicator",
    includeSystemMessages: "exportMarkdownIncludeSystemMessages",
    batchDelay: "exportMarkdownBatchDelay",
    debugMode: "exportMarkdownDebugMode"
});

export const exportToMarkdownPatches: any[] = [];

const channelContextMenuPatch: NavContextMenuPatchCallback = (children, props) => {
    if (!isCordySettingTrue("enableExportToMarkdown")) return;
    const channel = props?.channel;
    if (!channel || [4, 15, 16].includes(channel.type)) return;

    const group = findGroupChildrenByChildId("mark-channel-read", children) ?? children;
    group.push(
        <Menu.MenuItem
            id="cordy-export-to-markdown"
            label="Exportar a Markdown"
            action={() => {
                const debugEnabled = settings.store.debugMode === true;
                setDebugEnabled(debugEnabled);
                void debugLog("INFO", "Elemento de menú pulsado", { channelId: channel.id, channelName: channel.name });
                const exportChannel = {
                    ...channel,
                    recipients: channel.recipients?.map((recipient: any) =>
                        typeof recipient === "string" ? UserStore.getUser(recipient) ?? { username: recipient } : recipient
                    )
                };
                openExportModal(
                    exportChannel,
                    props.guild ?? GuildStore.getGuild(channel.guild_id),
                    {
                        batchDelay: Number(settings.store.batchDelay ?? 600),
                        includeEmbeds: settings.store.includeEmbeds !== false,
                        includeReactions: settings.store.includeReactions !== false,
                        includeAttachments: settings.store.includeAttachments !== false,
                        includeEditHistory: settings.store.includeEditHistory !== false,
                        includePinIndicator: settings.store.includePinIndicator !== false,
                        includeSystemMessages: settings.store.includeSystemMessages !== false
                    }
                );
            }}
        />
    );
};

export const exportToMarkdownModule: CordyModule = {
    id: "exportToMarkdown",
    name: "ExportToMarkdown",
    description: "Exporta todo el historial de un canal a un archivo Markdown desde su menú contextual, con filtros de fecha y opciones de formato.",
    settingKey: "enableExportToMarkdown",
    conflicts: [
        {
            plugin: "ExportToMarkdown",
            severity: "danger",
            reason: "El plugin individual ExportToMarkdown añade la misma opción de exportar canales a Markdown.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addContextMenuPatch("channel-context", channelContextMenuPatch);
        addContextMenuPatch("thread-context", channelContextMenuPatch);
        addContextMenuPatch("user-context", channelContextMenuPatch);
        addContextMenuPatch("gdm-context", channelContextMenuPatch);
    },
    stop() {
        removeContextMenuPatch("channel-context", channelContextMenuPatch);
        removeContextMenuPatch("thread-context", channelContextMenuPatch);
        removeContextMenuPatch("user-context", channelContextMenuPatch);
        removeContextMenuPatch("gdm-context", channelContextMenuPatch);
        setDebugEnabled(false);
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableExportToMarkdown"
                description="Exportar a Markdown: añade al menú contextual de canales, hilos, MD y grupos la opción de descargar o copiar su historial completo con encabezados, respuestas, embeds, adjuntos, reacciones, mensajes fijados y del sistema."
                authors="miwgel"
                license="MIT"
                notes={[
                    "Los menús contextuales se registran dinámicamente al activar el módulo; las opciones de formato, intervalo de fechas y retraso entre peticiones se configuran en los ajustes de Cordy.",
                    "La exportación pide los mensajes a Discord por lotes de 100 con reintentos y espera ante límites de peticiones; puedes cancelarla en cualquier momento desde el propio diálogo.",
                    "El historial de ediciones solo aparece si otro plugin como MessageLogger lo ha guardado localmente; si activas el modo de depuración se escribe un registro en la carpeta de datos de Discord."
                ]}
            />
        );
    }
};
