/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

export const BATCH_SIZE = 100;
export const DEFAULT_BATCH_DELAY = 600;
export const MAX_RETRIES = 3;

export const SYSTEM_MESSAGE_TYPES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 15, 22]);

export const MESSAGE_TYPE_TEMPLATES: Record<number, (msg: any) => string> = {
    1: msg => `*${msg.author.username} añadió a ${msg.mentions?.[0]?.username ?? "alguien"} al grupo.*`,
    2: msg => `*${msg.author.username} eliminó a ${msg.mentions?.[0]?.username ?? "alguien"} del grupo.*`,
    3: msg => `*${msg.author.username} inició una llamada.*`,
    4: msg => `*${msg.author.username} cambió el nombre del canal a: **${msg.content}**.*`,
    5: msg => `*${msg.author.username} cambió el icono del canal.*`,
    6: msg => `*${msg.author.username} fijó un mensaje en este canal.*`,
    7: msg => `*${msg.author.username} se unió al servidor.*`,
    8: msg => `*${msg.author.username} ¡mejoró el servidor!*`,
    9: msg => `*${msg.author.username} ¡mejoró el servidor! El servidor alcanzó el **nivel 1**.*`,
    10: msg => `*${msg.author.username} ¡mejoró el servidor! El servidor alcanzó el **nivel 2**.*`,
    11: msg => `*${msg.author.username} ¡mejoró el servidor! El servidor alcanzó el **nivel 3**.*`,
    12: msg => `*${msg.author.username} añadió **${msg.content}** a este canal.*`,
    14: msg => "*Este servidor se eliminó de Descubrimiento de servidores.*",
    15: msg => "*Este servidor vuelve a ser elegible para Descubrimiento de servidores.*",
    22: msg => `*${msg.author.username} envió un recordatorio para visitar el servidor.*`
};
