/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Divider } from "@components/Divider";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";
import { useState } from "@webpack/common";

import { getActiveConflicts, modules, type ActiveConflict } from "../modules";
import { settings } from "../settings";

function conflictColor(severity: ActiveConflict["severity"]): string {
    if (severity === "danger") return "var(--text-danger)";
    if (severity === "warning") return "var(--text-warning, #f0b232)";
    return "var(--text-muted)";
}

function conflictLabel(severity: ActiveConflict["severity"]): string {
    if (severity === "danger") return "Conflicto";
    if (severity === "warning") return "Advertencia";
    return "Aviso";
}

function disableModule(moduleId: string): void {
    const module = modules.find(entry => entry.id === moduleId);
    if (!module?.settingKey) return;
    (settings.store as Record<string, unknown>)[module.settingKey] = false;
}

function ConflictCard({ conflict }: { conflict: ActiveConflict; }) {
    return (
        <Card variant={conflict.severity === "danger" ? "danger" : conflict.severity === "warning" ? "warning" : "info"}>
            <Flex flexDirection="column" gap="0.25em">
                <Text size="sm" weight="semibold" style={{ color: conflictColor(conflict.severity) }}>
                    {conflictLabel(conflict.severity)} · módulo {conflict.moduleName} ↔ plugin {conflict.plugin}
                </Text>
                <Text size="xs">{conflict.reason}</Text>
                {conflict.advice && (
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        {conflict.advice}
                    </Text>
                )}
                <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                    <Text size="xxs" style={{ color: "var(--text-muted)" }}>
                        {conflict.moduleEnabled ? "El módulo de Cordy está activado." : "El módulo de Cordy está desactivado; el aviso no se aplica."}
                    </Text>
                    {conflict.moduleEnabled && modules.find(entry => entry.id === conflict.moduleId)?.settingKey && (
                        <Button size="small" variant="secondary" onClick={() => disableModule(conflict.moduleId)}>
                            Desactivar módulo
                        </Button>
                    )}
                </Flex>
            </Flex>
        </Card>
    );
}

export default function CordyPanel() {
    settings.use(["enableQuests", "enableDeviceIndicators", "deviceIndicatorStyle"]);
    const [activeId, setActiveId] = useState(modules[0]?.id ?? "");
    const activeModule = modules.find(module => module.id === activeId) ?? modules[0];
    const conflicts = getActiveConflicts();
    const actionableConflicts = conflicts.filter(conflict => conflict.moduleEnabled && conflict.severity !== "info");

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h2">Cordy</Heading>
                <Paragraph>
                    Suite modular de add-ons para Vencord. Cada módulo añade una utilidad independiente, se muestra en una pestaña propia
                    y se puede activar o desactivar por separado sin tocar otros plugins.
                </Paragraph>
            </Flex>

            {modules.length > 0 && (
                <Flex gap="0.4em" flexWrap="wrap">
                    {modules.map(module => (
                        <Button
                            key={module.id}
                            size="small"
                            variant={module.id === activeModule?.id ? "primary" : "secondary"}
                            onClick={() => setActiveId(module.id)}
                        >
                            {module.name}
                        </Button>
                    ))}
                </Flex>
            )}

            {activeModule && (
                <Paragraph style={{ color: "var(--text-muted)" }}>
                    {activeModule.description}
                </Paragraph>
            )}

            {conflicts.length > 0 && (
                <Flex flexDirection="column" gap="0.4em">
                    <Flex justifyContent="space-between" alignItems="flex-end" gap="0.75em" flexWrap="wrap">
                        <Heading tag="h4">Compatibilidad con otros plugins</Heading>
                        {actionableConflicts.length > 0 && (
                            <Button
                                size="small"
                                variant="secondary"
                                onClick={() => {
                                    for (const conflict of actionableConflicts) disableModule(conflict.moduleId);
                                }}
                            >
                                Aplicar configuración de menos conflictos
                            </Button>
                        )}
                    </Flex>
                    <Paragraph style={{ color: "var(--text-muted)" }}>
                        Cordy solo añade sus propios adornos y peticiones; no modifica ni desactiva otros plugins. Estos avisos aparecen
                        cuando hay otro plugin activo que puede hacer lo mismo o solaparse.
                    </Paragraph>
                    {conflicts.map((conflict, index) => (
                        <ConflictCard key={`${conflict.moduleId}-${conflict.plugin}-${index}`} conflict={conflict} />
                    ))}
                </Flex>
            )}

            <Divider />

            {activeModule
                ? activeModule.render()
                : <Paragraph>No hay módulos registrados todavía.</Paragraph>}
        </Flex>
    );
}
