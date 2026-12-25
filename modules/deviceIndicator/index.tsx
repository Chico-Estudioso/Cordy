/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addMessageDecoration, removeMessageDecoration } from "@api/MessageDecorations";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";

import { settings } from "../../settings";
import type { CordyModule } from "../types";
import DeviceIndicator from "./components/DeviceIndicator";

const DECORATION_ID = "cordy-device-indicator";

function DeviceIndicatorPanel() {
    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h3">Indicador de dispositivo</Heading>
                <Paragraph>
                    Muestra junto a cada mensaje la plataforma que su autor está usando en ese momento según la presencia de Discord
                    (ordenador, navegador, móvil, consola o VR). La información es la presencia actual del usuario, no un dato histórico
                    guardado en cada mensaje: si cambia de dispositivo, el indicador cambia.
                </Paragraph>
            </Flex>

            <Card variant="info">
                <Flex flexDirection="column" gap="0.3em">
                    <Heading tag="h4">Configuración</Heading>
                    <Text size="sm">
                        Estado del módulo: {settings.store.enableDeviceIndicators !== false ? "activado" : "desactivado"}.
                    </Text>
                    <Text size="sm">
                        Estilo actual: {settings.store.deviceIndicatorStyle === "text"
                            ? "solo texto"
                            : settings.store.deviceIndicatorStyle === "both"
                                ? "icono y texto"
                                : "solo icono"}.
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Puedes cambiar el estilo y activar o desactivar este módulo en Ajustes → Vencord → Plugins → Cordy.
                    </Text>
                    <Flex gap="0.5em" flexWrap="wrap">
                        <Button
                            size="small"
                            variant={settings.store.enableDeviceIndicators !== false ? "dangerSecondary" : "primary"}
                            onClick={() => {
                                settings.store.enableDeviceIndicators = settings.store.enableDeviceIndicators === false;
                            }}
                        >
                            {settings.store.enableDeviceIndicators !== false ? "Desactivar indicador" : "Activar indicador"}
                        </Button>
                    </Flex>
                </Flex>
            </Card>

            <Card variant="warning">
                <Flex flexDirection="column" gap="0.25em">
                    <Heading tag="h4">Compatibilidad</Heading>
                    <Paragraph>
                        Cordy añade su propio adorno de mensaje con un identificador único y no modifica el plugin oficial
                        PlatformIndicators. Si tienes los dos activos y ves iconos duplicados en mensajes, desactiva uno de los dos.
                    </Paragraph>
                </Flex>
            </Card>
        </Flex>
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
