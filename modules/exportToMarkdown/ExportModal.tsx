/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

import { Button } from "@components/Button";
import { Text } from "@components/Text";
import type { ModalAction, RenderModalProps } from "@vencord/discord-types";
import { MessageStore, Modal, openModal, React, TextInput } from "@webpack/common";

import { DatePreset, dateToInputValue, getDateBoundaries, getPresetDateRange } from "./dateUtils";
import { debugLog } from "./debug";
import { fetchAllMessages, FetchProgress } from "./fetchMessages";
import { buildMarkdownDocument, ExportSettings } from "./formatMarkdown";

export interface PluginSettingsStore {
    batchDelay: number;
    includeEmbeds: boolean;
    includeReactions: boolean;
    includeAttachments: boolean;
    includeEditHistory: boolean;
    includePinIndicator: boolean;
    includeSystemMessages: boolean;
}

type ExportStatus = "config" | "fetching" | "formatting" | "done" | "error" | "cancelled";

const PRESET_LABELS: { key: DatePreset; label: string; }[] = [
    { key: "today", label: "Hoy" },
    { key: "this_week", label: "Esta semana" },
    { key: "this_month", label: "Este mes" },
    { key: "this_year", label: "Este año" },
    { key: "all", label: "Todo" }
];

function ExportModal({ channel, guild, settingsStore, rootProps }: {
    channel: any;
    guild: any | null;
    settingsStore: PluginSettingsStore;
    rootProps: RenderModalProps;
}) {
    const [status, setStatus] = React.useState<ExportStatus>("config");
    const [activePreset, setActivePreset] = React.useState<DatePreset | null>("all");
    const [fromDate, setFromDate] = React.useState("");
    const [toDate, setToDate] = React.useState("");
    const [progress, setProgress] = React.useState<FetchProgress>({ fetched: 0, done: false, error: null });
    const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
    const [markdownBlob, setMarkdownBlob] = React.useState<Blob | null>(null);
    const abortRef = React.useRef(new AbortController());
    React.useEffect(() => () => abortRef.current.abort(), []);

    const handleClose = () => {
        abortRef.current.abort();
        rootProps.onClose();
    };

    const handlePresetClick = (preset: DatePreset) => {
        setActivePreset(preset);
        const { from, to } = getPresetDateRange(preset);
        setFromDate(dateToInputValue(from));
        setToDate(dateToInputValue(to));
    };

    const handleFromChange = (value: string) => {
        setFromDate(value);
        setActivePreset(null);
    };

    const handleToChange = (value: string) => {
        setToDate(value);
        setActivePreset(null);
    };

    const startExport = async () => {
        let boundaries: ReturnType<typeof getDateBoundaries>;
        try {
            boundaries = getDateBoundaries(fromDate, toDate);
        } catch (err: any) {
            setErrorMessage(err.message);
            return;
        }
        const { beforeId, afterId } = boundaries;
        setErrorMessage(null);
        setStatus("fetching");
        abortRef.current = new AbortController();
        const controller = abortRef.current;

        await debugLog("INFO", "Exportación iniciada", {
            channelId: channel.id,
            channelName: channel.name,
            channelType: channel.type,
            guildName: guild?.name,
            fromDate: fromDate || "ninguna",
            toDate: toDate || "ninguna",
            afterId: afterId ?? "ninguno",
            beforeId: beforeId ?? "ninguno"
        });

        try {
            const messages = await fetchAllMessages({
                channelId: channel.id,
                batchDelay: settingsStore.batchDelay,
                onProgress: p => setProgress(p),
                signal: controller.signal,
                beforeId,
                afterId
            });

            if (controller.signal.aborted) {
                setStatus("cancelled");
                return;
            }

            setStatus("formatting");
            await debugLog("INFO", `Formateando ${messages.length} mensajes`);
            if (controller.signal.aborted) return;

            const exportSettings: ExportSettings = {
                includeEmbeds: settingsStore.includeEmbeds,
                includeReactions: settingsStore.includeReactions,
                includeAttachments: settingsStore.includeAttachments,
                includeEditHistory: settingsStore.includeEditHistory,
                includePinIndicator: settingsStore.includePinIndicator,
                includeSystemMessages: settingsStore.includeSystemMessages
            };

            const dateRange = { from: fromDate || null, to: toDate || null };
            const exportMessages = settingsStore.includeEditHistory ? messages.map(message => ({
                ...message,
                editHistory: (MessageStore.getMessage(channel.id, message.id) as { editHistory?: any[]; } | undefined)?.editHistory
            })) : messages;
            const markdown = buildMarkdownDocument(channel, guild, exportMessages, exportSettings, dateRange);
            const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });

            await debugLog("INFO", `Exportación terminada, tamaño Markdown: ${markdown.length} caracteres`);
            if (controller.signal.aborted) return;
            setMarkdownBlob(blob);
            setStatus("done");
        } catch (err: any) {
            if (controller.signal.aborted) return;
            await debugLog("ERROR", "Exportación fallida", { message: err?.message, stack: err?.stack });
            setErrorMessage(err?.message ?? "Ocurrió un error desconocido.");
            setStatus("error");
        }
    };

    const handleDownload = () => {
        if (!markdownBlob) return;
        const channelName = (channel.name || `dm-${channel.id}`).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_");
        let dateSuffix: string;
        if (fromDate && toDate) {
            dateSuffix = `${fromDate}_a_${toDate}`;
        } else if (fromDate) {
            dateSuffix = `desde_${fromDate}`;
        } else if (toDate) {
            dateSuffix = `hasta_${toDate}`;
        } else {
            dateSuffix = `todo_${new Date().toISOString().slice(0, 10)}`;
        }
        const filename = `${channelName}-exportacion-${dateSuffix}.md`;

        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(markdownBlob);
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        setTimeout(() => {
            URL.revokeObjectURL(anchor.href);
            document.body.removeChild(anchor);
        }, 100);

        rootProps.onClose();
    };

    const handleCopy = async () => {
        if (!markdownBlob) return;
        try {
            const text = await markdownBlob.text();
            await navigator.clipboard.writeText(text);
            handleClose();
        } catch {
            setErrorMessage("No se pudo copiar al portapapeles. Prueba a descargar el archivo.");
        }
    };

    const handleCancel = () => {
        abortRef.current.abort();
        setStatus("cancelled");
    };

    const channelLabel = channel.name ? `#${channel.name}` : "MD";

    const actions: ModalAction[] = [];
    if (status === "config") {
        actions.push({ text: "Iniciar exportación", variant: "primary" as const, onClick: () => void startExport() });
    }
    if (status === "fetching") {
        actions.push({ text: "Cancelar", variant: "critical-primary" as const, onClick: handleCancel });
    }
    if (status === "done" || status === "error" || status === "cancelled") {
        actions.push({ text: "Cerrar", variant: "secondary" as const, onClick: handleClose });
    }
    if (status === "done") {
        actions.push({ text: "Copiar al portapapeles", variant: "secondary" as const, onClick: () => void handleCopy() });
        actions.push({ text: "Descargar", variant: "primary" as const, onClick: handleDownload });
    }

    return (
        <Modal
            {...rootProps}
            onClose={handleClose}
            size="sm"
            title="Exportar a Markdown"
            actions={actions}
        >
            <div style={{ padding: "16px" }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>
                    Canal: {channelLabel}
                </div>

                {errorMessage && status !== "error" && (
                    <Text size="sm" style={{ color: "var(--text-danger)", marginBottom: 8 }} role="alert">
                        {errorMessage}
                    </Text>
                )}

                {status === "config" && (
                    <>
                        <div style={{ fontWeight: 600, marginBottom: 8 }}>
                            Intervalo de fechas
                        </div>

                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
                            {PRESET_LABELS.map(({ key, label }) => (
                                <Button
                                    key={key}
                                    size="small"
                                    variant={activePreset === key ? "primary" : "secondary"}
                                    onClick={() => handlePresetClick(key)}
                                >
                                    {label}
                                </Button>
                            ))}
                        </div>

                        <div style={{ display: "flex", gap: 12, marginBottom: 8 }}>
                            <section style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, marginBottom: 4 }}>Desde</div>
                                <TextInput
                                    type="date"
                                    min="2015-01-01"
                                    value={fromDate}
                                    onChange={handleFromChange}
                                    style={{ colorScheme: document.documentElement.classList.contains("theme-dark") ? "dark" : "light" }}
                                />
                            </section>
                            <section style={{ flex: 1 }}>
                                <div style={{ fontWeight: 600, marginBottom: 4 }}>Hasta</div>
                                <TextInput
                                    type="date"
                                    min="2015-01-01"
                                    value={toDate}
                                    onChange={handleToChange}
                                    style={{ colorScheme: document.documentElement.classList.contains("theme-dark") ? "dark" : "light" }}
                                />
                            </section>
                        </div>
                    </>
                )}

                {status !== "config" && (
                    <>
                        <Text size="sm" style={{ marginBottom: 12 }}>
                            {status === "fetching" && `Descargando mensajes... ${progress.fetched.toLocaleString("es-ES")} obtenidos`}
                            {status === "formatting" && `Formateando ${progress.fetched.toLocaleString("es-ES")} mensajes...`}
                            {status === "done" && `¡Exportación completada! ${progress.fetched.toLocaleString("es-ES")} mensajes.`}
                            {status === "error" && `Error: ${errorMessage}`}
                            {status === "cancelled" && `Exportación cancelada. ${progress.fetched.toLocaleString("es-ES")} mensajes obtenidos.`}
                        </Text>

                        {(status === "fetching" || status === "formatting") && (
                            <div style={{
                                width: "100%",
                                height: 6,
                                backgroundColor: "var(--background-modifier-accent)",
                                borderRadius: 3,
                                overflow: "hidden"
                            }}>
                                <div style={{
                                    width: "100%",
                                    height: "100%",
                                    backgroundColor: "var(--brand-500)",
                                    borderRadius: 3,
                                    opacity: status === "fetching" ? 0.7 : 1
                                }} />
                            </div>
                        )}
                    </>
                )}
            </div>
        </Modal>
    );
}

export function openExportModal(channel: any, guild: any | null, settingsStore: PluginSettingsStore) {
    openModal(props => (
        <ExportModal channel={channel} guild={guild} settingsStore={settingsStore} rootProps={props} />
    ));
}
