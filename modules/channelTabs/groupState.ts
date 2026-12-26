/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ChannelTabs de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { Tab, LeafTab, GroupTab } from "./types";
import { isGroupTab, isLeafTab } from "./types";

// ---------------------------------------------------------------------------
// Tipos públicos
// ---------------------------------------------------------------------------

export interface TabState {
    tabs: Tab[];
    activeTabIndex: number;
    activeChildIndex: number | null;
}

export interface TabLocation {
    tabIndex: number;
    childIndex: number | null;
}

// ---------------------------------------------------------------------------
// Ayudantes
// ---------------------------------------------------------------------------

/** Devuelve una copia superficial del arreglo de pestañas con el elemento en `index` reemplazado. */
function replaceAt<T>(arr: T[], index: number, item: T): T[] {
    const next = [...arr];
    next[index] = item;
    return next;
}

/** Elimina el elemento en el índice y devuelve un arreglo nuevo. */
function removeAt<T>(arr: T[], index: number): T[] {
    const next = [...arr];
    next.splice(index, 1);
    return next;
}

/** Inserta el elemento en el índice y devuelve un arreglo nuevo. */
function insertAt<T>(arr: T[], index: number, item: T): T[] {
    const next = [...arr];
    next.splice(index, 0, item);
    return next;
}

/**
 * Orden estable: los elementos fijados van antes que los no fijados y se
 * conserva el orden relativo dentro de cada partición.
 */
function enforcePinnedOrder<T extends { pinned: boolean }>(arr: T[]): T[] {
    const pinned = arr.filter(t => t.pinned);
    const unpinned = arr.filter(t => !t.pinned);
    return [...pinned, ...unpinned];
}

/**
 * Resuelve el ID del elemento activo actual a partir de un TabState.
 * Si la pestaña activa es un grupo y hay un hijo activo, devuelve el ID del hijo.
 * En caso contrario, devuelve el ID de la pestaña de nivel superior.
 */
function resolveActiveId(state: TabState): string | null {
    const { tabs, activeTabIndex, activeChildIndex } = state;
    const activeTab = tabs[activeTabIndex];
    if (!activeTab) return null;
    if (isGroupTab(activeTab) && activeChildIndex !== null) {
        return activeTab.children[activeChildIndex]?.id ?? activeTab.id;
    }
    return activeTab.id;
}

/**
 * Reconstruye activeTabIndex / activeChildIndex en `newTabs` después de una mutación,
 * dado el ID del elemento que estaba activo antes de la mutación.
 * Si no se encuentra el elemento, limita activeTabIndex al rango válido.
 */
function relocateActive(
    newTabs: Tab[],
    activeItemId: string,
    fallbackTabIndex: number,
): Pick<TabState, "activeTabIndex" | "activeChildIndex"> {
    const loc = findTabLocation(newTabs, activeItemId);
    if (loc !== null) {
        return { activeTabIndex: loc.tabIndex, activeChildIndex: loc.childIndex };
    }
    return {
        activeTabIndex: Math.max(0, Math.min(fallbackTabIndex, newTabs.length - 1)),
        activeChildIndex: null,
    };
}

// ---------------------------------------------------------------------------
// findTabLocation
// ---------------------------------------------------------------------------

/**
 * Busca dónde está una pestaña con `tabId`.
 * - Si es una pestaña de nivel superior (hoja o grupo), devuelve `{ tabIndex, childIndex: null }`.
 * - Si es un hijo dentro de un grupo, devuelve `{ tabIndex: groupIndex, childIndex }`.
 * - Si no se encuentra, devuelve `null`.
 */
export function findTabLocation(tabs: Tab[], tabId: string): TabLocation | null {
    for (let i = 0; i < tabs.length; i++) {
        const tab = tabs[i];
        if (tab.id === tabId) {
            return { tabIndex: i, childIndex: null };
        }
        if (isGroupTab(tab)) {
            for (let j = 0; j < tab.children.length; j++) {
                if (tab.children[j].id === tabId) {
                    return { tabIndex: i, childIndex: j };
                }
            }
        }
    }
    return null;
}

// ---------------------------------------------------------------------------
// createGroup
// ---------------------------------------------------------------------------

/**
 * Crea un grupo nuevo a partir de los índices de pestañas sueltas indicados. Los índices
 * que apuntan a grupos existentes se ignoran en silencio (no hay anidamiento).
 *
 * El grupo se inserta en la posición del menor índice válido.
 * El estado activo se ajusta para seguir a la pestaña que estaba activa antes.
 */
export function createGroup(
    state: TabState,
    indices: number[],
    groupId: string,
    name: string,
    color?: string | null,
): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    // Filtrar solo índices de pestañas hoja (sin grupos)
    const leafIndices = indices
        .filter(i => i >= 0 && i < tabs.length && isLeafTab(tabs[i]))
        .sort((a, b) => a - b);

    if (leafIndices.length === 0) {
        // No hay nada que agrupar: devolver el estado tal cual
        return state;
    }

    // Recoger las pestañas hoja que pasarán a ser hijos
    const children = leafIndices.map(i => tabs[i] as LeafTab);

    // Construir el nuevo arreglo de pestañas: quitar las hojas agrupadas e insertar
    // el grupo en la posición donde estaba la primera hoja seleccionada.
    const insertPos = leafIndices[0];
    const leafIndexSet = new Set(leafIndices);

    const newGroup: GroupTab = {
        type: "group",
        id: groupId,
        name,
        color: color ?? null,
        pinned: false,
        collapsed: true,
        children,
    };

    const filteredTabs = tabs.filter((_, i) => !leafIndexSet.has(i));
    // Calcular la posición de inserción en el arreglo filtrado.
    // ¿Cuántos índices anteriores a insertPos NO están en leafIndexSet?
    const offset = tabs.slice(0, insertPos).filter((_, i) => !leafIndexSet.has(i)).length;
    const newTabs = insertAt(filteredTabs, offset, newGroup);

    // Ajustar el seguimiento del elemento activo ---------------------------------
    const activeTab = tabs[activeTabIndex];
    const activeId = activeTab?.id;

    // ¿Era la pestaña activa de nivel superior una de las hojas que se agruparon?
    const activeWasGrouped = leafIndexSet.has(activeTabIndex) && activeChildIndex === null;

    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null;

    if (activeWasGrouped) {
        // La pestaña activa está ahora dentro del grupo nuevo
        newActiveTabIndex = offset; // posición del grupo en newTabs
        const activeChildIdx = children.findIndex(ch => ch.id === activeId);
        newActiveChildIndex = activeChildIdx >= 0 ? activeChildIdx : 0;
    } else {
        // El activo no se agrupó: volver a buscarlo usando el ID del hijo si corresponde
        const activeItemId = resolveActiveId(state);
        const relocated = relocateActive(newTabs, activeItemId ?? "", activeTabIndex);
        newActiveTabIndex = relocated.activeTabIndex;
        newActiveChildIndex = relocated.activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// addToGroup
// ---------------------------------------------------------------------------

/**
 * Mueve una pestaña (por ID) a un grupo (por groupId). La pestaña puede estar suelta
 * o ya estar en otro grupo.
 *
 * No hace nada si:
 * - El grupo de destino no existe.
 * - La pestaña ya está en el grupo de destino.
 */
export function addToGroup(state: TabState, tabId: string, groupId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    // Encontrar el grupo de destino
    const groupTabIdx = tabs.findIndex(t => t.id === groupId && isGroupTab(t));
    if (groupTabIdx === -1) return state;

    const targetGroup = tabs[groupTabIdx] as GroupTab;

    // ¿Está la pestaña ya en este grupo?
    if (targetGroup.children.some(ch => ch.id === tabId)) return state;

    // Encontrar la pestaña que se va a mover
    const loc = findTabLocation(tabs, tabId);
    if (loc === null) return state;

    // Extraer la pestaña hoja
    let leafTab: LeafTab;
    let intermediateTabs: Tab[];

    if (loc.childIndex === null) {
        // Pestaña suelta
        const t = tabs[loc.tabIndex];
        if (!isLeafTab(t)) return state; // No se puede mover un grupo dentro de otro grupo
        leafTab = t;
        intermediateTabs = removeAt(tabs, loc.tabIndex);
    } else {
        // Hijo en otro grupo
        const srcGroup = tabs[loc.tabIndex] as GroupTab;
        leafTab = srcGroup.children[loc.childIndex];
        const newChildren = removeAt(srcGroup.children, loc.childIndex);
        const updatedSrcGroup: GroupTab = { ...srcGroup, children: newChildren };
        intermediateTabs = replaceAt(tabs, loc.tabIndex, updatedSrcGroup);
    }

    // Recalcular el índice del grupo de destino tras la posible extracción
    const newGroupIdx = intermediateTabs.findIndex(t => t.id === groupId);
    const currentTargetGroup = intermediateTabs[newGroupIdx] as GroupTab;
    const newChildren = [...currentTargetGroup.children, leafTab];
    const childIndex = newChildren.length - 1;
    const updatedGroup: GroupTab = { ...currentTargetGroup, children: newChildren };
    const newTabs = replaceAt(intermediateTabs, newGroupIdx, updatedGroup);

    // Ajustar el seguimiento del elemento activo
    const activeItemId = resolveActiveId(state);
    // ¿Es la pestaña que se mueve el elemento activo?
    const isActiveMoving = activeItemId === tabId;

    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null;

    if (isActiveMoving) {
        newActiveTabIndex = newGroupIdx;
        newActiveChildIndex = childIndex;
    } else {
        const result = relocateActive(newTabs, activeItemId ?? "", activeTabIndex);
        newActiveTabIndex = result.activeTabIndex;
        newActiveChildIndex = result.activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// removeFromGroup
// ---------------------------------------------------------------------------

/**
 * Quita un hijo (por ID) de su grupo y lo coloca como pestaña suelta
 * inmediatamente después del grupo en tabs[].
 *
 * Si el grupo se queda vacío:
 * - `"dissolve"` (predeterminado): quitar también el grupo.
 * - `"keep"`: dejar el grupo vacío en su lugar.
 */
export function removeFromGroup(
    state: TabState,
    tabId: string,
    emptyBehavior: "dissolve" | "keep" = "dissolve",
): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const loc = findTabLocation(tabs, tabId);
    if (loc === null || loc.childIndex === null) return state;

    const groupIdx = loc.tabIndex;
    const childIdx = loc.childIndex;
    const srcGroup = tabs[groupIdx] as GroupTab;
    const leaf = srcGroup.children[childIdx];

    const newGroupChildren = removeAt(srcGroup.children, childIdx);
    const groupBecomesEmpty = newGroupChildren.length === 0;

    let newTabs: Tab[];
    let looseTabPos: number;

    if (groupBecomesEmpty && emptyBehavior === "dissolve") {
        // Quitar el grupo e insertar la hoja en la posición del grupo
        newTabs = replaceAt(tabs, groupIdx, leaf);
        looseTabPos = groupIdx;
    } else {
        // Mantener el grupo (posiblemente vacío) e insertar la hoja después
        const updatedGroup: GroupTab = { ...srcGroup, children: newGroupChildren };
        const withUpdatedGroup = replaceAt(tabs, groupIdx, updatedGroup);
        newTabs = insertAt(withUpdatedGroup, groupIdx + 1, leaf);
        looseTabPos = groupIdx + 1;
    }

    // Ajustar el seguimiento del elemento activo
    const isActiveTabIndex = activeTabIndex === groupIdx;

    // Resolver el ID del elemento realmente activo
    const activeChildObj = (isActiveTabIndex && activeChildIndex !== null)
        ? srcGroup.children[activeChildIndex]
        : null;
    const isActiveMoving = isActiveTabIndex && activeChildIndex === childIdx;

    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null;

    if (isActiveMoving) {
        // El hijo activo está siendo expulsado: seguirlo hasta su nueva posición como hoja suelta
        newActiveTabIndex = looseTabPos;
        newActiveChildIndex = null;
    } else if (isActiveTabIndex && activeChildObj !== null) {
        // El activo es un hijo del mismo grupo: volver a buscarlo en newGroupChildren
        // El grupo está en el mismo tabIndex (salvo que se haya disuelto y convertido en una sola hoja)
        const groupInNewTabs = newTabs[groupIdx];
        if (groupInNewTabs && isGroupTab(groupInNewTabs)) {
            const newChildIdx = groupInNewTabs.children.findIndex(ch => ch.id === activeChildObj.id);
            newActiveTabIndex = groupIdx;
            newActiveChildIndex = newChildIdx >= 0 ? newChildIdx : 0;
        } else {
            // El grupo se disolvió y ahora es una sola hoja: el activo es esa hoja
            newActiveTabIndex = groupIdx;
            newActiveChildIndex = null;
        }
    } else {
        // El activo no estaba en este grupo: volver a buscarlo resolviendo el ID del hijo si hace falta
        const activeItemId = resolveActiveId(state);
        const relocated = relocateActive(newTabs, activeItemId ?? "", activeTabIndex);
        newActiveTabIndex = relocated.activeTabIndex;
        newActiveChildIndex = relocated.activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// dissolveGroup
// ---------------------------------------------------------------------------

/**
 * Vuelca todos los hijos de un grupo en la posición del grupo, eliminándolo.
 * El seguimiento activo sigue al hijo que estaba activo (o al primer hijo si
 * ningún hijo estaba activo).
 */
export function dissolveGroup(state: TabState, groupId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;

    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;

    const { children } = group;

    // Construir nuevas pestañas: quitar el grupo e insertar sus hijos en su posición
    const before = tabs.slice(0, groupIdx);
    const after = tabs.slice(groupIdx + 1);
    const newTabs = [...before, ...children, ...after];

    // Determinar el hijo que estaba activo (o usar el primero por defecto)
    const activeGroupWasActive = activeTabIndex === groupIdx;
    const resolvedChildIndex = activeGroupWasActive && activeChildIndex !== null
        ? activeChildIndex
        : 0;

    const targetChild = children[resolvedChildIndex];
    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null = null;

    if (activeGroupWasActive) {
        // El activo estaba en el grupo disuelto: seguirlo hasta la nueva posición del hijo
        if (targetChild) {
            newActiveTabIndex = groupIdx + resolvedChildIndex;
        } else {
            // El grupo estaba vacío: limitar al rango válido
            newActiveTabIndex = Math.min(activeTabIndex, newTabs.length - 1);
        }
    } else {
        // El activo estaba en otro sitio: volver a buscarlo resolviendo el ID del hijo si hace falta
        const activeItemId = resolveActiveId(state);
        const relocated = relocateActive(newTabs, activeItemId ?? "", activeTabIndex);
        newActiveTabIndex = relocated.activeTabIndex;
        newActiveChildIndex = relocated.activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// closeGroup
// ---------------------------------------------------------------------------

/**
 * Quita un grupo y todos sus hijos. Ajusta el índice activo en consecuencia.
 */
export function closeGroup(state: TabState, groupId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;

    const newTabs = removeAt(tabs, groupIdx);
    if (newTabs.length === 0) {
        return { tabs: newTabs, activeTabIndex: 0, activeChildIndex: null };
    }

    // ¿Estaba la pestaña activa dentro (o en) el grupo cerrado?
    const activeWasInClosedGroup = activeTabIndex === groupIdx;
    const activeWasAfterGroup = activeTabIndex > groupIdx;

    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null;

    if (activeWasInClosedGroup) {
        // El activo desapareció: limitar a la última pestaña
        newActiveTabIndex = Math.min(groupIdx, newTabs.length - 1);
        newActiveChildIndex = null;
    } else if (activeWasAfterGroup) {
        // El activo se desplazó una posición a la izquierda
        newActiveTabIndex = activeTabIndex - 1;
        newActiveChildIndex = activeChildIndex;
    } else {
        newActiveTabIndex = activeTabIndex;
        newActiveChildIndex = activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// moveToGroup
// ---------------------------------------------------------------------------

/**
 * Mueve una pestaña (por ID) a otro grupo (por targetGroupId).
 *
 * El origen puede ser una pestaña suelta o un hijo de otro grupo. Si el grupo
 * de origen se queda vacío, `emptyBehavior` controla si se disuelve.
 */
export function moveToGroup(
    state: TabState,
    tabId: string,
    targetGroupId: string,
    emptyBehavior: "dissolve" | "keep" = "dissolve",
): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const loc = findTabLocation(tabs, tabId);
    if (loc === null) return state;

    const targetGroupIdx = tabs.findIndex(t => t.id === targetGroupId && isGroupTab(t));
    if (targetGroupIdx === -1) return state;

    // Ya está en el grupo de destino: no hacer nada
    const targetGroup = tabs[targetGroupIdx] as GroupTab;
    if (targetGroup.children.some(ch => ch.id === tabId)) return state;

    // Guardar la información del elemento activo antes de la mutación.
    // La pestaña que se mueve puede ser suelta (activeId === tabId) o un hijo de un grupo
    // (activeTabIndex === loc.tabIndex && activeChildIndex === loc.childIndex).
    const activeId = (tabs[activeTabIndex] as Tab)?.id;
    const isActiveMoving =
        activeId === tabId || // pestaña activa suelta
        (loc.childIndex !== null &&
            activeTabIndex === loc.tabIndex &&
            activeChildIndex === loc.childIndex);

    // Paso 1: extraer la pestaña hoja de su posición actual
    let leafTab: LeafTab;
    let intermediateTabs: Tab[];

    if (loc.childIndex === null) {
        // Pestaña suelta
        const t = tabs[loc.tabIndex];
        if (!isLeafTab(t)) return state;
        leafTab = t;
        intermediateTabs = removeAt(tabs, loc.tabIndex);
    } else {
        // Hijo de un grupo
        const srcGroup = tabs[loc.tabIndex] as GroupTab;
        leafTab = srcGroup.children[loc.childIndex];
        const newChildren = removeAt(srcGroup.children, loc.childIndex);
        const groupBecomesEmpty = newChildren.length === 0;

        if (groupBecomesEmpty && emptyBehavior === "dissolve") {
            intermediateTabs = removeAt(tabs, loc.tabIndex);
        } else {
            const updatedSrc: GroupTab = { ...srcGroup, children: newChildren };
            intermediateTabs = replaceAt(tabs, loc.tabIndex, updatedSrc);
        }
    }

    // Paso 2: añadir la hoja al grupo de destino
    const newTargetIdx = intermediateTabs.findIndex(t => t.id === targetGroupId);
    if (newTargetIdx === -1) {
        // El grupo de destino se disolvió (normalmente no debería ocurrir porque destino != origen,
        // pero lo comprobamos igualmente)
        return state;
    }
    const currentTarget = intermediateTabs[newTargetIdx] as GroupTab;
    const newChildren = [...currentTarget.children, leafTab];
    const leafChildIndex = newChildren.length - 1;
    const updatedTarget: GroupTab = { ...currentTarget, children: newChildren };
    const newTabs = replaceAt(intermediateTabs, newTargetIdx, updatedTarget);

    // Paso 3: ajustar el seguimiento del elemento activo
    let newActiveTabIndex: number;
    let newActiveChildIndex: number | null;

    if (isActiveMoving) {
        newActiveTabIndex = newTargetIdx;
        newActiveChildIndex = leafChildIndex;
    } else {
        const activeItemId = resolveActiveId(state);
        const relocated = relocateActive(newTabs, activeItemId ?? "", activeTabIndex);
        newActiveTabIndex = relocated.activeTabIndex;
        newActiveChildIndex = relocated.activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: newActiveTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// pinGroup
// ---------------------------------------------------------------------------

/**
 * Alterna la marca `pinned` de un grupo y aplica después el orden con los fijados
 * primero en el arreglo de pestañas de nivel superior.
 */
export function pinGroup(state: TabState, groupId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;

    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;

    const toggled: GroupTab = { ...group, pinned: !group.pinned };
    const updatedTabs = replaceAt(tabs, groupIdx, toggled);
    const orderedTabs = enforcePinnedOrder(updatedTabs);

    // Volver a buscar el elemento activo tras reordenar, usando el ID del hijo si hace falta
    const activeItemId = resolveActiveId(state);
    const relocated = relocateActive(orderedTabs, activeItemId ?? "", activeTabIndex);

    return {
        tabs: orderedTabs,
        activeTabIndex: relocated.activeTabIndex,
        activeChildIndex: relocated.activeChildIndex,
    };
}

// ---------------------------------------------------------------------------
// moveWithinGroup
// ---------------------------------------------------------------------------

/**
 * Reordena los hijos dentro de un grupo. Mueve el hijo del índice `from` al índice
 * `to`. No hace nada si los índices están fuera de rango o son iguales.
 */
export function moveWithinGroup(
    state: TabState,
    groupId: string,
    from: number,
    to: number,
): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;

    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;

    const children = group.children;
    if (from === to) return state;
    if (from < 0 || from >= children.length || to < 0 || to >= children.length) return state;

    // Realizar el movimiento
    const newChildren = [...children];
    const [moved] = newChildren.splice(from, 1);
    newChildren.splice(to, 0, moved);

    const updatedGroup: GroupTab = { ...group, children: newChildren };
    const newTabs = replaceAt(tabs, groupIdx, updatedGroup);

    // Ajustar activeChildIndex si el grupo activo es este
    let newActiveChildIndex = activeChildIndex;
    if (activeTabIndex === groupIdx && activeChildIndex !== null) {
        const activeChild = children[activeChildIndex];
        const newIdx = newChildren.findIndex(ch => ch.id === activeChild.id);
        newActiveChildIndex = newIdx >= 0 ? newIdx : activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: activeTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}

// ---------------------------------------------------------------------------
// renameGroupInState
// ---------------------------------------------------------------------------

/**
 * Establece el nombre de una pestaña de grupo. Devuelve un TabState nuevo con el
 * nombre del grupo reemplazado; no hace nada si no se encuentra groupId o no es un grupo.
 */
export function renameGroupInState(state: TabState, groupId: string, name: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;
    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;
    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;
    const updated: GroupTab = { ...group, name };
    return { tabs: replaceAt(tabs, groupIdx, updated), activeTabIndex, activeChildIndex };
}

// ---------------------------------------------------------------------------
// setGroupColorInState
// ---------------------------------------------------------------------------

/**
 * Establece (o borra) el color de una pestaña de grupo. Pasar `null` para quitar el color.
 */
export function setGroupColorInState(state: TabState, groupId: string, color: string | null): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;
    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;
    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;
    const updated: GroupTab = { ...group, color };
    return { tabs: replaceAt(tabs, groupIdx, updated), activeTabIndex, activeChildIndex };
}

// ---------------------------------------------------------------------------
// toggleCollapsedInState
// ---------------------------------------------------------------------------

/**
 * Alterna la marca collapsed de una pestaña de grupo.
 */
export function toggleCollapsedInState(state: TabState, groupId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;
    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;
    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;
    const updated: GroupTab = { ...group, collapsed: !group.collapsed };
    return { tabs: replaceAt(tabs, groupIdx, updated), activeTabIndex, activeChildIndex };
}

// ---------------------------------------------------------------------------
// pinChildInGroup
// ---------------------------------------------------------------------------

export function pinChildInGroup(state: TabState, groupId: string, childId: string): TabState {
    const { tabs, activeTabIndex, activeChildIndex } = state;

    const groupIdx = tabs.findIndex(t => t.id === groupId);
    if (groupIdx === -1) return state;

    const group = tabs[groupIdx];
    if (!isGroupTab(group)) return state;

    const childIdx = group.children.findIndex(ch => ch.id === childId);
    if (childIdx === -1) return state;

    // Alternar fijado
    const toggled: LeafTab = { ...group.children[childIdx], pinned: !group.children[childIdx].pinned };
    const updatedChildren = replaceAt(group.children, childIdx, toggled);
    const orderedChildren = enforcePinnedOrder(updatedChildren);
    const updatedGroup: GroupTab = { ...group, children: orderedChildren };
    const newTabs = replaceAt(tabs, groupIdx, updatedGroup);

    // Volver a buscar el hijo activo dentro de este grupo tras reordenar
    let newActiveChildIndex = activeChildIndex;
    if (activeTabIndex === groupIdx && activeChildIndex !== null) {
        const prevActiveChild = group.children[activeChildIndex];
        const newIdx = orderedChildren.findIndex(ch => ch.id === prevActiveChild.id);
        newActiveChildIndex = newIdx >= 0 ? newIdx : activeChildIndex;
    }

    return {
        tabs: newTabs,
        activeTabIndex: activeTabIndex,
        activeChildIndex: newActiveChildIndex,
    };
}
