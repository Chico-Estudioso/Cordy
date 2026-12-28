/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ContentWarning de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: camila314.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { classNameFactory } from "@utils/css";
import { useState } from "@webpack/common";
import type { ReactNode } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const cl = classNameFactory("cordy-content-warning-");

const settings = createCordySettings({
    onClick: "contentWarningOnClick"
});

function getTriggerWords(): string[] {
    return String(settings.store.contentWarningWords ?? "")
        .split(",")
        .map(word => word.trim().toLowerCase())
        .filter(Boolean);
}

function TriggerContainer({ child }: { child: ReactNode; }) {
    const [visible, setVisible] = useState(false);
    const [hovered, setHovered] = useState(false);
    const onlyOnClick = Boolean(settings.store.onClick);

    if (visible) return <>{child}</>;

    return (
        <div
            className={cl("container", { enter: !onlyOnClick && hovered })}
            onClick={() => {
                if (onlyOnClick) setVisible(true);
            }}
            onMouseEnter={() => {
                if (!onlyOnClick) setHovered(true);
            }}
            onMouseLeave={() => {
                if (!onlyOnClick) setHovered(false);
            }}
        >
            {child}
        </div>
    );
}

export function modifyContentWarning(message: { content?: string; }, child: ReactNode) {
    if (!isCordySettingTrue("enableContentWarning") || !message?.content) return child;

    const words = getTriggerWords();
    if (!words.length) return child;

    const content = message.content.toLowerCase();
    if (!words.some(word => content.includes(word))) return child;

    return (
        <ErrorBoundary noop>
            <TriggerContainer child={child} />
        </ErrorBoundary>
    );
}

export const contentWarningPatches = [
    {
        find: ".VOICE_HANGOUT_INVITE?",
        replacement: {
            match: /(compact:\i}=\i.+?)(\(0,.+\}\)\]\}\))/,
            replace: "$1 $self.modifyContentWarning(arguments[0].message,$2)"
        }
    }
];

export const contentWarningModule: CordyModule = {
    id: "contentWarning",
    name: "ContentWarning",
    description: "Difumina los mensajes que contienen palabras o frases configuradas hasta que pasas el ratón por encima o haces clic.",
    settingKey: "enableContentWarning",
    conflicts: [
        {
            plugin: "ContentWarning",
            severity: "danger",
            reason: "El plugin individual ContentWarning difumina los mismos mensajes con su propia lista de palabras.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableContentWarning"
                description="Aviso de contenido: escribe una lista de palabras o frases separadas por comas en los ajustes de Cordy y los mensajes que las contengan aparecerán difuminados hasta revelarlos."
                authors="camila314 (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Las palabras se comparan sin distinguir mayúsculas ni minúsculas y bastan coincidencias parciales.",
                    "Puedes elegir si el contenido se revela solo al hacer clic en lugar de al pasar el ratón.",
                    "Los parches se aplican al cargar Cordy; el difuminado respeta el estado del módulo y la lista de palabras en tiempo real."
                ]}
            />
        );
    }
};
