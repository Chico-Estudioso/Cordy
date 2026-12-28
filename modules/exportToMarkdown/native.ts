/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

import { app, IpcMainInvokeEvent } from "electron";
import { appendFileSync, writeFileSync } from "fs";
import { join } from "path";

const logFile = () => join(app.getPath("userData"), "cordy-export-to-markdown-debug.log");

export function initLog(_: IpcMainInvokeEvent) {
    writeFileSync(logFile(), `[ExportToMarkdown] Registro de depuración iniciado en ${new Date().toISOString()}\n`);
    return logFile();
}

export function debugLog(_: IpcMainInvokeEvent, level: string, message: string, data?: string) {
    const timestamp = new Date().toISOString();
    let line = `[${timestamp}] [${level}] ${message}`;
    if (data) line += `\n  ${data}`;
    line += "\n";
    appendFileSync(logFile(), line);
}
