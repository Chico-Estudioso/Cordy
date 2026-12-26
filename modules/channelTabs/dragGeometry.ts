/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ChannelTabs de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

/**
 * Cálculos de posición del puntero → ranura de soltado para arrastrar y soltar pestañas.
 *
 * Deliberadamente sin dependencias (solo DOM, sin importaciones de Discord/webpack) para que
 * la lógica de hover pueda probarse unitariamente fuera del renderizador.
 */

/** Fracción del ancho de un chip de grupo, por cada lado, que reordena en lugar de absorber. */
export const CHIP_EDGE_ZONE = 0.3;

/** Distancia desde el borde de la barra a partir de la cual se activa el desplazamiento automático. */
export const AUTOSCROLL_MARGIN = 48;
export const AUTOSCROLL_SPEED = 14;

/** Elementos de nivel superior de la barra en orden visual. Los chips de grupo están envueltos,
 *  por lo que tanto el envoltorio como las pestañas normales llevan `data-vc-tab-index`. */
export function topLevelItems(bar: HTMLElement): HTMLElement[] {
    return Array.from(bar.querySelectorAll<HTMLElement>(":scope > [data-vc-tab-index]"));
}

/**
 * Ranura de inserción (0..count) más cercana a `clientX`: el índice que ocuparía la
 * pestaña arrastrada, es decir, antes del primer elemento cuyo punto medio horizontal
 * el puntero aún no ha superado.
 */
export function computeInsertIndex(bar: HTMLElement, clientX: number, count: number): number {
    for (const el of topLevelItems(bar)) {
        const idx = Number(el.dataset.vcTabIndex);
        if (Number.isNaN(idx)) continue;
        const rect = el.getBoundingClientRect();
        if (clientX < rect.left + rect.width / 2) return idx;
    }
    return count;
}

/**
 * ID de grupo bajo el puntero, pero solo dentro de la franja central de "absorción" del chip.
 * La zona exterior {@link CHIP_EDGE_ZONE} de cada lado sigue siendo un objetivo de reordenación
 * para que un chip nunca se convierta en un destino de soltado sin salida.
 */
export function absorbTargetAt(target: HTMLElement, clientX: number): string | null {
    const chip = target.closest<HTMLElement>(".vc-channelTabs-group-chip");
    if (!chip) return null;
    const rect = chip.getBoundingClientRect();
    if (rect.width === 0) return null;
    const rel = (clientX - rect.left) / rect.width;
    if (rel < CHIP_EDGE_ZONE || rel > 1 - CHIP_EDGE_ZONE) return null;
    return chip.dataset.vcGroupId ?? null;
}

/** Equivalente vertical de {@link computeInsertIndex} para el menú desplegable del grupo. */
export function computeChildSlot(list: HTMLElement, clientY: number, count: number): number {
    const items = Array.from(list.querySelectorAll<HTMLElement>("[data-vc-child-index]"));
    for (const el of items) {
        const idx = Number(el.dataset.vcChildIndex);
        if (Number.isNaN(idx)) continue;
        const rect = el.getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) return idx;
    }
    return count;
}

/**
 * Convierte una ranura de inserción en el índice posterior a la extracción que esperan
 * `moveTab` / `moveWithinGroup` (extraen el elemento antes de volver a insertarlo).
 * Devuelve null cuando el movimiento no produce cambios.
 */
export function slotToMoveTarget(slot: number, from: number, count: number): number | null {
    const target = Math.min(slot > from ? slot - 1 : slot, count - 1);
    return target === from ? null : target;
}

/** Dirección de desplazamiento automático para un puntero cerca de los bordes de la barra (0 = sin desplazamiento). */
export function autoScrollDirection(bar: HTMLElement, clientX: number): -1 | 0 | 1 {
    if (bar.scrollWidth <= bar.clientWidth) return 0;
    const rect = bar.getBoundingClientRect();
    if (clientX < rect.left + AUTOSCROLL_MARGIN) return -1;
    if (clientX > rect.right - AUTOSCROLL_MARGIN) return 1;
    return 0;
}
