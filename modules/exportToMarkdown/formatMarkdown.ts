/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

import { MESSAGE_TYPE_TEMPLATES, SYSTEM_MESSAGE_TYPES } from "./constants";

export interface ExportSettings {
    includeEmbeds: boolean;
    includeReactions: boolean;
    includeAttachments: boolean;
    includeEditHistory: boolean;
    includePinIndicator: boolean;
    includeSystemMessages: boolean;
}

export interface DateRange {
    from: string | null;
    to: string | null;
}

export function buildMarkdownDocument(
    channel: any,
    guild: any | null,
    messages: any[],
    settings: ExportSettings,
    dateRange?: DateRange
): string {
    const parts: string[] = [];

    parts.push(formatChannelHeader(channel, guild, messages.length, dateRange));
    parts.push("---\n");

    const messageIndex = new Map(messages.map(message => [message.id, message]));
    for (const message of messages) {
        const formatted = formatMessage(message, messageIndex, settings);
        if (formatted) {
            parts.push(formatted);
            parts.push("\n---\n");
        }
    }

    return parts.join("\n");
}

export function formatChannelHeader(channel: any, guild: any | null, messageCount: number, dateRange?: DateRange): string {
    const lines: string[] = [];
    const exportDate = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

    if (channel.type === 1) {
        const recipient = channel.recipients?.[0];
        lines.push(`# MD con ${recipient?.username ?? "Usuario desconocido"}`);
    } else if (channel.type === 3) {
        const names = channel.name || channel.recipients?.map((recipient: any) => recipient.globalName || recipient.username).join(", ") || "Desconocido";
        lines.push(`# Grupo de MD: ${names}`);
    } else {
        lines.push(`# #${channel.name}`);
    }

    lines.push("");

    const meta: string[] = [];
    if (guild) meta.push(`**Servidor:** ${guild.name}`);
    if (channel.topic) meta.push(`**Tema:** ${channel.topic}`);
    meta.push(`**Exportado:** ${exportDate}`);
    meta.push(`**Mensajes:** ${messageCount.toLocaleString("es-ES")}`);

    if (dateRange && (dateRange.from || dateRange.to)) {
        const from = dateRange.from ?? "inicio";
        const to = dateRange.to ?? "presente";
        meta.push(`**Intervalo:** ${from} a ${to}`);
    }

    lines.push(meta.join("  |  "));
    lines.push("");

    return lines.join("\n");
}

export function formatMessage(msg: any, allMessages: any[] | Map<string, any>, settings: ExportSettings): string | null {
    if (SYSTEM_MESSAGE_TYPES.has(msg.type)) {
        if (!settings.includeSystemMessages) return null;
        return formatSystemMessage(msg);
    }

    const parts: string[] = [];

    const timestamp = formatTimestamp(msg.timestamp);
    const pinIndicator = settings.includePinIndicator && msg.pinned ? " \ud83d\udccc" : "";
    const editedIndicator = (msg.edited_timestamp ?? msg.editedTimestamp) ? " (editado)" : "";
    const displayName = msg.author.global_name || msg.author.globalName || msg.author.username;
    parts.push(`### ${displayName} — ${timestamp}${editedIndicator}${pinIndicator}`);
    parts.push("");

    const reference = msg.message_reference ?? msg.messageReference;
    if (msg.type === 19 && reference) {
        const referenceId = reference.message_id ?? reference.messageId;
        const referencedMsg = msg.referenced_message ?? (allMessages instanceof Map
            ? allMessages.get(referenceId)
            : allMessages.find((message: any) => message.id === referenceId));
        if (referencedMsg) {
            const refName = referencedMsg.author.global_name || referencedMsg.author.globalName || referencedMsg.author.username;
            const refContent = (referencedMsg.content ?? "").length > 200
                ? referencedMsg.content.slice(0, 200) + "..."
                : referencedMsg.content ?? "";
            parts.push(`> **Respondiendo a ${refName}:**`);
            for (const line of refContent.split("\n")) {
                parts.push(`> ${line}`);
            }
            parts.push("");
        } else {
            parts.push("> **Respondiendo a** un mensaje eliminado o no disponible");
            parts.push("");
        }
    }

    if (msg.content) {
        parts.push(msg.content);
        parts.push("");
    }

    if (settings.includeEmbeds && msg.embeds?.length) {
        for (const embed of msg.embeds) {
            parts.push(formatEmbed(embed));
            parts.push("");
        }
    }

    if (settings.includeAttachments && msg.attachments?.length) {
        parts.push(formatAttachments(msg.attachments));
        parts.push("");
    }

    if (settings.includeReactions && msg.reactions?.length) {
        parts.push(formatReactions(msg.reactions));
        parts.push("");
    }

    if (settings.includeEditHistory && msg.editHistory?.length) {
        parts.push(formatEditHistory(msg.editHistory));
        parts.push("");
    }

    return parts.join("\n");
}

export function formatEmbed(embed: any): string {
    const lines: string[] = [];

    const title = embed.title ? `**Embed: ${embed.title}**` : "**Embed**";
    lines.push(`> ${title}`);

    if (embed.description) {
        for (const line of embed.description.split("\n")) {
            lines.push(`> ${line}`);
        }
    }

    if (embed.fields?.length) {
        lines.push(">");
        for (const field of embed.fields) {
            lines.push(`> **${field.name}:** ${field.value}`);
        }
    }

    if (embed.image?.url) {
        lines.push(`> *Imagen:* [${embed.image.url.split("/").pop() ?? "imagen"}](${embed.image.url})`);
    }

    if (embed.thumbnail?.url) {
        lines.push(`> *Miniatura:* [${embed.thumbnail.url.split("/").pop() ?? "miniatura"}](${embed.thumbnail.url})`);
    }

    if (embed.url) {
        lines.push(`> *URL:* ${embed.url}`);
    }

    return lines.join("\n");
}

export function formatAttachments(attachments: any[]): string {
    const lines: string[] = ["**Adjuntos:**"];
    for (const attachment of attachments) {
        const size = formatFileSize(attachment.size);
        const type = attachment.content_type ? `, ${attachment.content_type}` : "";
        lines.push(`- [${attachment.filename}](${attachment.url}) (${size}${type})`);
    }
    return lines.join("\n");
}

export function formatReactions(reactions: any[]): string {
    const parts = reactions.map(reaction => {
        const emoji = reaction.emoji.id ? `:${reaction.emoji.name}:` : reaction.emoji.name;
        return `${emoji} (${reaction.count})`;
    });
    return `**Reacciones:** ${parts.join(" | ")}`;
}

export function formatEditHistory(editHistory: any[]): string {
    const lines: string[] = [];
    lines.push("<details>");
    lines.push(`<summary>Historial de ediciones (${editHistory.length} edici${editHistory.length === 1 ? "ón" : "ones"})</summary>`);
    lines.push("");

    for (const edit of editHistory) {
        const timestamp = formatTimestamp(edit.timestamp);
        lines.push(`**${timestamp}:** ${edit.content}`);
        lines.push("");
    }

    lines.push("</details>");
    return lines.join("\n");
}

export function formatSystemMessage(msg: any): string {
    const template = MESSAGE_TYPE_TEMPLATES[msg.type];
    if (template) return template(msg);
    return `*Mensaje del sistema (tipo ${msg.type})*`;
}

export function formatTimestamp(isoString: string): string {
    const date = new Date(isoString);
    return date.toLocaleString("es-ES", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
    });
}

export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
