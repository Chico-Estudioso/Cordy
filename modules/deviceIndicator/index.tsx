/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addMessageDecoration, removeMessageDecoration } from "@api/MessageDecorations";

import { CordyIcon } from "../../components/icons";
import { settings } from "../../settings";
import type { CordyModule } from "../types";
import DeviceIndicator from "./components/DeviceIndicator";

const DECORATION_ID = "cordy-device-indicator";

function DeviceIndicatorPanel() {
    return (
        <div className="cordy-module-content">
            <div className="cordy-info-block">
                <div className="cordy-info-heading">
                    <CordyIcon name="info" size={15} />
                    <span>Compatibilidad</span>
                </div>
                <p className="cordy-muted">
                    Cordy añade su propio adorno de mensaje con un identificador único y no modifica el plugin oficial
                    PlatformIndicators. Si tienes los dos activos y ves iconos duplicados en mensajes, desactiva uno de los dos.
                </p>
            </div>
        </div>
    );
}

export const deviceIndicatorModule: CordyModule = {
    id: "device-indicator",
    name: "Dispositivo",
    description: "Muestra en cada mensaje la plataforma actual del autor (ordenador, móvil, web, consola o VR), con estilo de icono, texto o ambos.",
    settingKey: "enableDeviceIndicators",
    isEnabled: () => settings.store.enableDeviceIndicators !== false,
    conflicts: [
        {
            plugin: "PlatformIndicators",
            severity: "info",
            reason: "PlatformIndicators también puede añadir iconos de plataforma en los mensajes si su opción «messages» está activa; es posible que veas indicadores duplicados.",
            advice: "Si aparecen duplicados, desactiva el indicador de uno de los dos plugins."
        }
    ],
    start() {
        addMessageDecoration(DECORATION_ID, props => (
            <DeviceIndicator userId={props.message?.author?.id} />
        ));
    },
    stop() {
        removeMessageDecoration(DECORATION_ID);
    },
    render: () => <DeviceIndicatorPanel />
};
