/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Divider } from "@components/Divider";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { useState } from "@webpack/common";

import { modules } from "../modules";

export default function CordyPanel() {
    const [activeId, setActiveId] = useState(modules[0]?.id ?? "");
    const activeModule = modules.find(module => module.id === activeId) ?? modules[0];

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h2">Cordy</Heading>
                <Paragraph>
                    Suite modular de add-ons para Vencord. Cada módulo añade una utilidad independiente y se muestra en una pestaña propia.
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

            <Divider />

            {activeModule
                ? activeModule.render()
                : <Paragraph>No hay módulos registrados todavía.</Paragraph>}
        </Flex>
    );
}
