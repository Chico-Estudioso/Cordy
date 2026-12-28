/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

interface ExportMarkdownNative {
    initLog(): Promise<string>;
    debugLog(level: string, message: string, data?: string): Promise<void>;
}

const native = (globalThis as any).VencordNative?.pluginHelpers?.Cordy as Partial<ExportMarkdownNative> | undefined;

let enabled = false;
let initialization: Promise<unknown> | undefined;

export function setDebugEnabled(value: boolean) {
    enabled = value;
}

export async function debugLog(level: "INFO" | "WARN" | "ERROR" | "DEBUG", message: string, data?: any) {
    if (!enabled) return;
    try {
        if (!native || typeof native.initLog !== "function" || typeof native.debugLog !== "function") {
            throw new Error("El registro nativo de depuración no está disponible.");
        }
        initialization ??= native.initLog();
        await initialization;
        const dataStr = data !== undefined ? JSON.stringify(data, null, 2) : undefined;
        await native.debugLog(level, message, dataStr);
    } catch {
        console.log(`[Cordy.ExportToMarkdown] [${level}] ${message}`, data ?? "");
    }
}
