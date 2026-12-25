/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { isPluginEnabled } from "@api/PluginManager";
import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";
import { useEffect, useState } from "@webpack/common";
import type { ReactNode } from "react";

import { settings } from "../../../settings";
import {
    getExpiresAt,
    getQuestsStore,
    getAllQuests,
    getQuestTitle,
    getApplicationName,
    getRewardSummary,
    isClaimed,
    isCompleted,
    isEnrolled,
    isQuestActive
} from "../quests";
import {
    claimQuest,
    getActiveJobInfo,
    getNotice,
    startQuest,
    stopActiveQuest,
    subscribeRuntime,
    type ActiveJobInfo,
    type QuestNotice
} from "../runtime";
import { buildQuestPlan, type QuestPlan, type TaskInfo } from "../tasks";
import type { Quest } from "../types";

function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds)) return "0 s";

    const total = Math.max(0, Math.round(seconds));
    if (total < 60) return `${total} s`;

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    if (hours > 0) return `${hours} h ${minutes} min`;
    if (secs > 0) return `${minutes} min ${secs} s`;
    return `${minutes} min`;
}

function formatTaskProgress(task: TaskInfo): string {
    if (task.name.startsWith("ACHIEVEMENT_")) {
        return `${Math.floor(task.progress)} / ${task.target}`;
    }
    return `${formatDuration(task.progress)} / ${formatDuration(task.target)}`;
}

function formatDate(timestamp: number | null): string {
    if (timestamp === null) return "sin fecha";
    return new Date(timestamp).toLocaleString("es-ES", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function ProgressBar({ value, max }: { value: number; max: number; }) {
    const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

    return (
        <div
            style={{
                height: 6,
                borderRadius: 3,
                overflow: "hidden",
                background: "var(--background-modifier-accent)"
            }}
        >
            <div
                style={{
                    height: "100%",
                    width: `${percent}%`,
                    background: "var(--brand-500, #5865f2)",
                    transition: "width 0.3s ease"
                }}
            />
        </div>
    );
}

function getStatusInfo(quest: Quest): { label: string; color: string; } {
    if (isClaimed(quest)) {
        return { label: "Reclamada", color: "var(--text-muted)" };
    }
    if (isCompleted(quest)) {
        return { label: "Completada · recompensa pendiente", color: "var(--text-positive, #23a55a)" };
    }
    if (isEnrolled(quest)) {
        return { label: "En curso", color: "var(--brand-360, #4e82f5)" };
    }
    return { label: "Sin inscribir", color: "var(--text-muted)" };
}

function noticeColor(kind: QuestNotice["kind"]): string {
    if (kind === "error") return "var(--text-danger)";
    if (kind === "success") return "var(--text-positive, #23a55a)";
    return "var(--text-muted)";
}

function formatProgressForTask(taskName: string, value: number, target?: number): string {
    if (taskName.startsWith("ACHIEVEMENT_")) {
        return target === undefined ? `${Math.floor(value)}` : `${Math.floor(value)} / ${target}`;
    }
    return target === undefined ? formatDuration(value) : `${formatDuration(value)} / ${formatDuration(target)}`;
}

function ActiveJobCard({ info }: { info: ActiveJobInfo; }) {
    return (
        <Card variant="info">
            <Flex flexDirection="column" gap="0.5em">
                <Flex justifyContent="space-between" alignItems="flex-start" gap="1em">
                    <Flex flexDirection="column" gap="0.2em">
                        <Heading tag="h4">Misión en curso: {info.questTitle}</Heading>
                        <Text size="sm" style={{ color: "var(--text-muted)" }}>
                            {info.taskLabel} · {info.statusText}
                        </Text>
                    </Flex>
                    <Button variant="dangerSecondary" size="small" onClick={stopActiveQuest}>
                        Detener
                    </Button>
                </Flex>
                <ProgressBar value={info.progress} max={info.target} />
                <Text size="xs" style={{ color: "var(--text-muted)" }}>
                    Progreso: {formatProgressForTask(info.taskName, info.progress, info.target)}
                </Text>
            </Flex>
        </Card>
    );
}

function QuestCard({ quest, plan, active }: { quest: Quest; plan: QuestPlan; active: ActiveJobInfo | null; }) {
    const notice = getNotice(quest.id);
    const activeForQuest = active?.questId === quest.id;
    const completed = isCompleted(quest) || plan.satisfied;
    const claimed = isClaimed(quest);
    const status = getStatusInfo(quest);
    const reward = getRewardSummary(quest);
    const expiresAt = getExpiresAt(quest);
    const displayTask = plan.runnableTasks[0] ?? plan.tasks.find(task => !task.completed) ?? plan.tasks[0];
    const progress = activeForQuest && active ? active.progress : displayTask?.progress ?? 0;
    const target = activeForQuest && active ? active.target : displayTask?.target ?? 1;
    const busyOther = active !== null && !activeForQuest;

    let action: ReactNode = null;
    if (!claimed) {
        if (completed) {
            action = (
                <Button
                    variant="primary"
                    size="small"
                    disabled={active !== null}
                    onClick={() => { void claimQuest(quest.id); }}
                >
                    Reclamar recompensa
                </Button>
            );
        } else if (activeForQuest) {
            action = (
                <Button variant="dangerSecondary" size="small" onClick={stopActiveQuest}>
                    Detener misión
                </Button>
            );
        } else {
            action = (
                <Button
                    variant="primary"
                    size="small"
                    disabled={busyOther || plan.runnableTasks.length === 0}
                    onClick={() => startQuest(quest.id)}
                >
                    {plan.runnableTasks.length === 0 ? "No compatible" : "Completar misión"}
                </Button>
            );
        }
    }

    return (
        <Card variant={notice?.kind === "error" ? "danger" : "normal"}>
            <Flex flexDirection="column" gap="0.55em">
                <Flex justifyContent="space-between" alignItems="flex-start" gap="1em">
                    <Flex flexDirection="column" gap="0.15em" style={{ minWidth: 0 }}>
                        <Heading tag="h4">{getQuestTitle(quest)}</Heading>
                        <Text size="sm" style={{ color: "var(--text-muted)" }}>
                            {getApplicationName(quest)}
                        </Text>
                    </Flex>
                    <Flex gap="0.4em" alignItems="center" flexWrap="wrap" justifyContent="flex-end">
                        {reward && (
                            <Text size="sm" weight="semibold" style={{ color: "var(--text-positive, #23a55a)" }}>
                                {reward}
                            </Text>
                        )}
                        <Text size="xs" weight="semibold" style={{ color: status.color }}>
                            {status.label}
                        </Text>
                    </Flex>
                </Flex>

                <Flex flexDirection="column" gap="0.25em">
                    {plan.tasks.map(task => (
                        <div key={task.name}>
                            <Text
                                size="xs"
                                style={{
                                    color: task.completed
                                        ? "var(--text-positive, #23a55a)"
                                        : task.supported
                                            ? "var(--text-normal)"
                                            : "var(--text-muted)"
                                }}
                            >
                                {task.completed ? "✓ " : "• "}
                                {task.label} — {formatTaskProgress(task)}
                                {!task.supported ? " (no compatible)" : ""}
                            </Text>
                            {task.note && (
                                <Text size="xxs" style={{ color: "var(--text-muted)", paddingLeft: 12 }}>
                                    {task.note}
                                </Text>
                            )}
                        </div>
                    ))}
                </Flex>

                {displayTask && (
                    <ProgressBar value={progress} max={target} />
                )}

                <Flex justifyContent="space-between" alignItems="center" gap="0.75em" flexWrap="wrap">
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        {displayTask ? formatTaskProgress(displayTask) : "Sin progreso"}
                        {" · "}Expira: {formatDate(expiresAt)}
                    </Text>
                    <Flex gap="0.5em" alignItems="center">
                        {action}
                    </Flex>
                </Flex>

                {!completed && plan.blockedReason && (
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        {plan.blockedReason}
                    </Text>
                )}

                {notice && (
                    <Text size="xs" style={{ color: noticeColor(notice.kind) }}>
                        {notice.text}
                    </Text>
                )}
            </Flex>
        </Card>
    );
}

export default function QuestsPanel() {
    const [, setVersion] = useState(0);
    const bump = () => setVersion(version => version + 1);

    useEffect(() => subscribeRuntime(bump), []);

    const active = getActiveJobInfo();
    useEffect(() => {
        if (!active) return;
        const timer = setInterval(bump, 1000);
        return () => clearInterval(timer);
    }, [active?.questId]);

    if (!isPluginEnabled("Cordy")) {
        return (
            <Card variant="warning">
                <Flex flexDirection="column" gap="0.25em">
                    <Heading tag="h4">Cordy está desactivado</Heading>
                    <Paragraph>
                        Activa el plugin Cordy en la lista de plugins de Vencord para usar el módulo de Misiones.
                    </Paragraph>
                </Flex>
            </Card>
        );
    }

    if (settings.store.enableQuests === false) {
        return (
            <Card variant="warning">
                <Flex flexDirection="column" gap="0.5em">
                    <Heading tag="h4">Módulo Misiones desactivado</Heading>
                    <Paragraph>
                        El módulo de Misiones está desactivado en los ajustes de Cordy. No se ejecuta ninguna tarea en segundo plano.
                    </Paragraph>
                    <Flex>
                        <Button
                            size="small"
                            variant="primary"
                            onClick={() => {
                                settings.store.enableQuests = true;
                            }}
                        >
                            Activar módulo Misiones
                        </Button>
                    </Flex>
                </Flex>
            </Card>
        );
    }

    const storeAvailable = getQuestsStore() !== null;
    const showUnsupported = settings.store.showUnsupported;

    const rows = getAllQuests()
        .filter(quest => quest.preview !== true)
        .map(quest => ({ quest, plan: buildQuestPlan(quest) }))
        .filter(({ quest, plan }) => {
            if (isClaimed(quest)) return false;

            const completed = isCompleted(quest) || plan.satisfied;
            const activeQuest = isQuestActive(quest);

            if (!completed && !activeQuest) return false;
            if (!completed && !showUnsupported && plan.runnableTasks.length === 0) return false;
            return true;
        })
        .sort((left, right) => {
            const activeId = getActiveJobInfo()?.questId;
            const priority = (quest: Quest) => {
                if (quest.id === activeId) return 0;
                if (isCompleted(quest)) return 1;
                if (isEnrolled(quest)) return 2;
                return 3;
            };

            const diff = priority(left.quest) - priority(right.quest);
            if (diff !== 0) return diff;

            return (getExpiresAt(left.quest) ?? Number.MAX_SAFE_INTEGER)
                - (getExpiresAt(right.quest) ?? Number.MAX_SAFE_INTEGER);
        });

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h3">Misiones de Discord</Heading>
                <Paragraph>
                    Lista de Discord Quests disponibles en tu cuenta. Nada se ejecuta automáticamente: elige una misión y pulsa
                    «Completar misión» para inscribirte y aplicar la estrategia configurada (heartbeat directo, simulación local,
                    seguimiento de consola o bypass OAuth). Después reclama la recompensa manualmente.
                </Paragraph>
            </Flex>

            <Card variant="warning">
                <Flex flexDirection="column" gap="0.25em">
                    <Heading tag="h4">Aviso</Heading>
                    <Paragraph>
                        Automatizar misiones puede infringir los términos de servicio de Discord y conllevar riesgos para tu cuenta.
                        Úsalo solo en tu propia cuenta y bajo tu responsabilidad. El heartbeat directo intenta funcionar en cualquier
                        plataforma y juego, pero Discord puede seguir exigiendo una cuenta de consola vinculada, un Go Live real con
                        espectador o un logro conseguido dentro del juego. El bypass OAuth de logros acepta el riesgo más alto y está
                        desactivado por defecto.
                    </Paragraph>
                </Flex>
            </Card>

            {active && <ActiveJobCard info={active} />}

            {!storeAvailable && (
                <Card variant="danger">
                    <Flex flexDirection="column" gap="0.25em">
                        <Heading tag="h4">No se pudo leer la tienda de misiones</Heading>
                        <Paragraph>
                            Discord no ha expuesto QuestStore todavía. Abre la página de Misiones de Discord, espera a que cargue y vuelve a
                            pulsar «Actualizar lista».
                        </Paragraph>
                    </Flex>
                </Card>
            )}

            {storeAvailable && rows.length === 0 && (
                <Paragraph style={{ color: "var(--text-muted)" }}>
                    No hay misiones activas o pendientes de reclamar ahora mismo.
                </Paragraph>
            )}

            {rows.map(({ quest, plan }) => (
                <QuestCard key={quest.id} quest={quest} plan={plan} active={active} />
            ))}

            <Flex justifyContent="flex-end">
                <Button size="small" variant="secondary" onClick={bump}>
                    Actualizar lista
                </Button>
            </Flex>
        </Flex>
    );
}
