/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportToMarkdown de miwgel (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: MIT
 */

import { RestAPI } from "@webpack/common";

import { BATCH_SIZE, MAX_RETRIES } from "./constants";
import { debugLog } from "./debug";

export interface FetchProgress {
    fetched: number;
    done: boolean;
    error: string | null;
}

export type ProgressCallback = (progress: FetchProgress) => void;

export interface FetchOptions {
    channelId: string;
    batchDelay: number;
    onProgress: ProgressCallback;
    signal: AbortSignal;
    beforeId?: string;
    afterId?: string;
}

export async function fetchAllMessages(options: FetchOptions): Promise<any[]> {
    const { channelId, batchDelay, onProgress, signal } = options;
    const allMessages: any[] = [];
    let currentBeforeId: string | undefined = options.beforeId;
    let hasMore = true;

    await debugLog("INFO", `Inicio de descarga del canal ${channelId}, lote=${batchDelay}, beforeId=${options.beforeId ?? "ninguno"}, afterId=${options.afterId ?? "ninguno"}`);

    while (hasMore && !signal.aborted) {
        const batch = await fetchBatchWithRetry(channelId, currentBeforeId, signal);

        if (signal.aborted) {
            await debugLog("INFO", `Descarga cancelada tras ${allMessages.length} mensajes`);
            break;
        }

        if (!batch || batch.length === 0) {
            await debugLog("DEBUG", "Lote vacío recibido, descarga completada");
            hasMore = false;
            break;
        }

        if (options.afterId) {
            const afterBigInt = BigInt(options.afterId);
            const cutoffIndex = batch.findIndex((message: any) => BigInt(message.id) <= afterBigInt);
            if (cutoffIndex !== -1) {
                allMessages.push(...batch.slice(0, cutoffIndex));
                await debugLog("DEBUG", `Se alcanzó el límite afterId, lote recortado en el índice ${cutoffIndex}`);
                hasMore = false;
                break;
            }
        }

        const nextBeforeId = batch[batch.length - 1].id;
        if (currentBeforeId && BigInt(nextBeforeId) >= BigInt(currentBeforeId)) {
            throw new Error("Discord devolvió una página repetida. Intenta de nuevo la exportación.");
        }
        allMessages.push(...batch);
        currentBeforeId = nextBeforeId;

        if (batch.length < BATCH_SIZE) {
            hasMore = false;
        }

        await debugLog("DEBUG", `Lote recibido: ${batch.length} mensajes, total: ${allMessages.length}, beforeId: ${currentBeforeId}`);
        onProgress({ fetched: allMessages.length, done: false, error: null });

        if (hasMore) {
            await sleep(Math.max(200, Number.isFinite(batchDelay) ? batchDelay : 600), signal);
        }
    }

    signal.throwIfAborted();
    allMessages.reverse();

    await debugLog("INFO", `Descarga completada: ${allMessages.length} mensajes en total`);
    onProgress({ fetched: allMessages.length, done: true, error: null });
    return allMessages;
}

async function fetchBatchWithRetry(channelId: string, beforeId: string | undefined, signal: AbortSignal): Promise<any[]> {
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        if (signal.aborted) return [];

        try {
            const query: Record<string, any> = { limit: BATCH_SIZE };
            if (beforeId) query.before = beforeId;

            const response = await RestAPI.get({
                url: `/channels/${channelId}/messages`,
                query
            });

            if (!Array.isArray(response.body)) {
                throw new Error("Discord devolvió una respuesta de mensajes no válida.");
            }
            return response.body;
        } catch (error: any) {
            await debugLog("ERROR", `Error de descarga (intento ${attempt + 1}/${MAX_RETRIES})`, {
                status: error?.status,
                message: error?.message,
                body: error?.body
            });

            if (error?.status === 429) {
                if (attempt === MAX_RETRIES - 1) {
                    throw new Error("Discord sigue limitando las peticiones. Espera un poco e inténtalo de nuevo; la exportación está incompleta.");
                }
                const seconds = Number(error.body?.retry_after);
                const retryAfter = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 5000;
                await debugLog("WARN", `Límite de peticiones alcanzado, esperando ${retryAfter} ms`);
                await sleep(retryAfter, signal);
                continue;
            }

            if (error?.status === 403) {
                throw new Error("Faltan permisos para leer este canal.");
            }
            if (error?.status === 401) throw new Error("Tu sesión de Discord ha caducado. Vuelve a iniciar sesión.");
            if (error?.status === 404) throw new Error("Este canal no está disponible o no tiene historial de mensajes.");

            if (attempt === MAX_RETRIES - 1) {
                throw new Error(`No se pudieron descargar los mensajes tras ${MAX_RETRIES} intentos: ${error?.message ?? error}`);
            }

            await sleep(1000 * Math.pow(2, attempt), signal);
        }
    }

    throw new Error("No se pudo completar la descarga de mensajes.");
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) { reject(signal.reason); return; }
        const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
        const timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        signal.addEventListener("abort", onAbort, { once: true });
    });
}
