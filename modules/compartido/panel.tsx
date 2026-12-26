/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";
import type { ReactNode } from "react";

import { settings } from "../../settings";

interface ModulePanelProps {
    settingKey: string;
    description: string;
    authors: string;
    license: string;
    notes?: string[];
    requiresRestart?: boolean;
    children?: ReactNode;
}

/**
 * Panel común para las add-ons comunitarias. Muestra el estado, permite
 * activar o desactivar el módulo y deja visible la atribución original.
 */
export function ModulePanel({ settingKey, description, authors, license, notes, requiresRestart, children }: ModulePanelProps) {
    const store = settings.use([settingKey as never]) as Record<string, unknown>;
    const enabled = store[settingKey] === true;

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h3">{enabled ? "Módulo activado" : "Módulo desactivado"}</Heading>
                <Paragraph>{description}</Paragraph>
            </Flex>

            <Card variant={enabled ? "info" : "warning"}>
                <Flex flexDirection="column" gap="0.4em">
                    <Text size="sm">
                        Estado actual: <strong>{enabled ? "activado" : "desactivado"}</strong>.
                    </Text>
                    {requiresRestart && (
                        <Text size="xs" style={{ color: "var(--text-muted)" }}>
                            Esta add-on usa parches de componentes de Discord. Si la activas o desactivas con Discord abierto,
                            puede hacer falta recargar Discord para que todos sus cambios se apliquen o desaparezcan.
                        </Text>
                    )}
                    <Flex gap="0.5em" flexWrap="wrap">
                        <Button
                            size="small"
                            variant={enabled ? "dangerSecondary" : "primary"}
                            onClick={() => {
                                (settings.store as Record<string, unknown>)[settingKey] = !enabled;
                            }}
                        >
                            {enabled ? "Desactivar módulo" : "Activar módulo"}
                        </Button>
                    </Flex>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Las opciones detalladas de esta add-on están en Ajustes → Vencord → Plugins → Cordy.
                    </Text>
                </Flex>
            </Card>

            {notes && notes.length > 0 && (
                <Card variant="info">
                    <Flex flexDirection="column" gap="0.3em">
                        <Heading tag="h4">Notas y compatibilidad</Heading>
                        {notes.map(note => (
                            <Text key={note} size="xs" style={{ color: "var(--text-muted)" }}>
                                {note}
                            </Text>
                        ))}
                    </Flex>
                </Card>
            )}

            {children}

            <Card variant="info">
                <Flex flexDirection="column" gap="0.2em">
                    <Heading tag="h4">Créditos</Heading>
                    <Text size="xs">Autores originales: {authors}.</Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Licencia original: {license}. Integración y adaptación para Cordy: Chico-Estudioso y colaboradores.
                    </Text>
                </Flex>
            </Card>
        </Flex>
    );
}
