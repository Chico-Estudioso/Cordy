/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en DownloadAllAttachments de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: dhopcs y ShaunLWM.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { addMessagePopoverButton, removeMessagePopoverButton } from "@api/MessagePopover";
import { CloudDownloadIcon } from "@components/Icons";
import { Logger } from "@utils/Logger";
import { pluralise } from "@utils/misc";
import { saveFile } from "@utils/web";
import type { MessageAttachment } from "@vencord/discord-types";
import { showToast } from "@webpack/common";
import { zipSync } from "fflate";
import pLimit from "p-limit";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const logger = new Logger("Cordy.DownloadAllAttachments");
const POPOVER_ID = "cordy-download-all-attachments";
const MAX_ZIP_BYTES = 1024 ** 3;

const settings = createCordySettings({
    downloadAllFileTypes: "downloadAllFileTypes"
});

export function isDownloadAllActive() {
    return isCordySettingTrue("enableDownloadAllAttachments");
}

function uniqueFilenames(originals: string[]) {
    const used = new Set<string>();

    return originals.map(original => {
        const dot = original.lastIndexOf(".");
        const base = dot > 0 ? original.slice(0, dot) : original;
        const ext = dot > 0 ? original.slice(dot) : "";

        let name = original;
        for (let i = 1; used.has(name.toLowerCase()); i++) name = `${base}_${i}${ext}`;
        used.add(name.toLowerCase());
        return name;
    });
}

async function fetchAttachment(attachment: MessageAttachment) {
    const sources = [attachment.proxy_url];
    if (settings.store.downloadAllFileTypes) sources.push(attachment.url);
    if (!sources.some(Boolean)) throw new Error("Falta la URL del adjunto");

    let res: Response | undefined;
    for (const source of sources) {
        if (!source) continue;
        res = await fetch(source).catch(() => undefined);
        if (res?.ok) break;
    }
    if (!res?.ok) throw new Error(res ? `HTTP ${res.status}` : "Error de red");

    return new Uint8Array(await res.arrayBuffer());
}

async function downloadAll(message: { id: string; attachments: MessageAttachment[]; }) {
    const { id, attachments } = message;
    if (attachments.reduce((sum, attachment) => sum + attachment.size, 0) > MAX_ZIP_BYTES) {
        return showToast({
            text: "Estos adjuntos son demasiado grandes para comprimirlos en un ZIP. Descárgalos uno a uno.",
            variant: "critical"
        });
    }

    const names = uniqueFilenames(attachments.map(attachment => attachment.filename));
    const limit = pLimit(4);
    const results = await Promise.allSettled(attachments.map(attachment => limit(() => fetchAttachment(attachment))));

    const files: Record<string, Uint8Array> = {};
    results.forEach((result, i) => {
        if (result.status === "fulfilled") files[names[i]] = result.value;
        else logger.warn("No se pudo descargar un adjunto:", result.reason);
    });

    const saved = Object.keys(files);
    const failed = attachments.length - saved.length;
    if (!saved.length) {
        return showToast({ text: "No se pudo descargar ningún adjunto.", variant: "critical" });
    }

    saveFile(saved.length === 1
        ? new File([files[saved[0]] as BlobPart], saved[0])
        : new File([zipSync(files, { level: 0 }) as BlobPart], `adjuntos-${id}.zip`, { type: "application/zip" }));

    if (failed === 0) {
        showToast({
            text: `Guardado${saved.length === 1 ? "" : "s"} ${pluralise(saved.length, "adjunto", "adjuntos")}.`,
            variant: "success"
        });
    } else {
        showToast({
            text: `Se guardaron ${saved.length} de ${attachments.length} adjuntos. ${failed} fallaron.`,
            variant: "critical"
        });
    }
}

function renderDownloadAllButton(message: { id: string; attachments: MessageAttachment[]; }) {
    if (!isDownloadAllActive() || !message?.attachments?.length) return null;

    return {
        label: "Descargar todos los adjuntos",
        icon: CloudDownloadIcon,
        onClick: () => downloadAll(message)
    };
}

export const downloadAllAttachmentsModule: CordyModule = {
    id: "downloadAllAttachments",
    name: "DownloadAllAttachments",
    description: "Añade un botón al menú del mensaje para descargar todos sus adjuntos a la vez en un ZIP.",
    settingKey: "enableDownloadAllAttachments",
    conflicts: [
        {
            plugin: "DownloadAllAttachments",
            severity: "danger",
            reason: "El plugin individual DownloadAllAttachments añade el mismo botón de descarga en los mensajes.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addMessagePopoverButton(POPOVER_ID, renderDownloadAllButton as any, CloudDownloadIcon);
    },
    stop() {
        removeMessagePopoverButton(POPOVER_ID);
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableDownloadAllAttachments"
                description="Descargar todos los adjuntos: añade un botón al menú del mensaje que descarga sus archivos multimedia en un único ZIP (o uno a uno si solo hay uno)."
                authors="dhopcs y ShaunLWM (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "El botón se registra dinámicamente al activar el módulo, sin recargar Discord.",
                    "Cada adjunto se descarga a través del proxy de Discord; si activas «incluir archivos no multimedia», también se intenta la URL original como alternativa. Actívalo solo si confías en el remitente.",
                    "El tamaño total de los adjuntos debe ser inferior a 1 GB; los archivos que fallen se omiten y se avisa al final."
                ]}
            />
        );
    }
};
