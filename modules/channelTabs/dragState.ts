/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ChannelTabs de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * Estado de arrastre compartido para la barra de pestañas.
 *
 * `DataTransfer.getData()` es deliberadamente ilegible durante `dragover` (solo
 * se expone `types`), por lo que las decisiones al pasar el puntero —"¿es un grupo
 * que se está reordenando o una pestaña que se está absorbiendo?"— no pueden
 * tomarse solo a partir del evento. Reflejamos el payload aquí en `dragstart` y
 * lo leemos durante `dragover`.
 */

import { useEffect, useState } from "@webpack/common";

export type DragKind = "tab" | "group" | "child";

export interface DragPayload {
    kind: DragKind;
    /** ID de la pestaña que se está arrastrando. */
    id: string;
    /** Índice dentro de su contenedor (índice de nivel superior o índice hijo para "child"). */
    index: number;
    /** ID del grupo propietario; solo se establece para `kind: "child"`. */
    sourceGroupId?: string;
}

let current: DragPayload | null = null;
const listeners = new Set<() => void>();

function emit() {
    for (const fn of listeners) fn();
}

export function getDrag(): DragPayload | null {
    return current;
}

export function setDrag(payload: DragPayload) {
    current = payload;
    document.body.classList.add("vc-channelTabs-dragging");
    document.body.classList.add(`vc-channelTabs-dragging-${payload.kind}`);
    emit();
}

export function clearDrag() {
    if (!current) return;
    document.body.classList.remove("vc-channelTabs-dragging");
    document.body.classList.remove(`vc-channelTabs-dragging-${current.kind}`);
    current = null;
    emit();
}

export function subscribeDrag(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/** Vuelve a renderizar a quien lo llama cada vez que empieza o termina un arrastre. */
export function useDrag(): DragPayload | null {
    const [payload, setPayload] = useState<DragPayload | null>(current);
    useEffect(() => subscribeDrag(() => setPayload(current)), []);
    return payload;
}

/** Verdadero cuando el usuario no ha desactivado las animaciones mediante _libAnimationKit. */
export function animationsOn(): boolean {
    return !document.body.classList.contains("vc-anim-off");
}

// ─── Imagen de arrastre personalizada ─────────────────────────────────────

/**
 * Sustituye la captura predeterminada del navegador por un clon inclinado y con sombra
 * del elemento de origen. Chromium rasteriza la imagen de arrastre de forma síncrona al
 * final del manejador `dragstart`, así que el clon solo necesita vivir un fotograma.
 */
export function setDragGhost(e: React.DragEvent, source: HTMLElement) {
    if (!animationsOn()) return;
    try {
        const rect = source.getBoundingClientRect();
        const clone = source.cloneNode(true) as HTMLElement;
        clone.classList.add("vc-channelTabs-dragGhost");
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        const host = document.createElement("div");
        host.className = "vc-channelTabs-dragGhostHost";
        host.appendChild(clone);
        document.body.appendChild(host);
        e.dataTransfer.setDragImage(clone, e.clientX - rect.left, e.clientY - rect.top);
        requestAnimationFrame(() => host.remove());
    } catch {
        // setDragImage no es compatible o el clon falló: mantener el fantasma predeterminado
    }
}
