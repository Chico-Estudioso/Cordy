/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ZipPreview de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: justjxke.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import { classes } from "@utils/misc";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { cl, SafeZipPreviewInline } from "./components";
import { clearZipPreviewCache, getAttachmentFileName, isZipFile, ZipPreviewAttachmentProps } from "./utils";

export const zipPreviewPatches = [
    {
        find: "#{intl::IMG_ALT_ATTACHMENT_FILE_TYPE}",
        replacement: {
            match: /(?<=renderAdjacentContent:\i}=(\i);.{0,120}className:)(\i\.\i)(,children:\[)/,
            replace: "$self.zipPreviewFileClassName($2)$3$self.renderZipPreview($1),"
        }
    }
];

export function zipPreviewFileClassName(className: string) {
    if (!isCordySettingTrue("enableZipPreview")) return className;
    return classes(className, cl("file"));
}

export function renderZipPreview(props: ZipPreviewAttachmentProps) {
    if (!isCordySettingTrue("enableZipPreview")) return null;
    if (!isZipFile(getAttachmentFileName(props))) return null;
    return <SafeZipPreviewInline {...props} />;
}

export const zipPreviewModule: CordyModule = {
    id: "zipPreview",
    name: "ZipPreview",
    description: "Muestra una vista previa del contenido de los archivos ZIP adjuntos dentro del propio mensaje.",
    settingKey: "enableZipPreview",
    conflicts: [
        {
            plugin: "ZipPreview",
            severity: "danger",
            reason: "El plugin individual ZipPreview añade la misma vista previa a los archivos ZIP.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    stop() {
        clearZipPreviewCache();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableZipPreview"
                description="Vista previa de ZIP: añade un desplegable bajo el archivo adjunto para explorar carpetas, leer archivos de texto y ver imágenes sin descargarlos ni descomprimirlos manualmente."
                authors="justjxke (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "En la app de escritorio la descarga del ZIP se realiza desde el proceso principal tras pedirte confirmación con un diálogo del sistema; en navegador o si el helper nativo no está disponible se intenta descargar directamente desde el renderer.",
                    "Se admiten archivos ZIP de hasta 50 MB, se muestran como máximo 1000 entradas y las entradas de más de 10 MB o de tipos no admitidos aparecen sin vista previa.",
                    "Los archivos descargados desde la vista previa usan el diálogo de guardado del navegador o de la app, y la caché en memoria se limpia al desactivar el módulo."
                ]}
            />
        );
    }
};
