/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ChannelTabs de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type ActionPosition = "above" | "below" | "hidden";
export type ContextMenuMode = "top" | "bottom" | "hybrid";

export interface TabActionConfig {
    action: TabActionId;
    position: ActionPosition;
}

export const TAB_ACTIONS = [
    "pin",
    "close",
    "closeOthers",
    "closeLeft",
    "closeRight",
    "markRead",
    "markAllRead",
    "markOthersRead",
    "markLeftRead",
    "markRightRead",
] as const;

export type TabActionId = typeof TAB_ACTIONS[number];

export const ACTION_LABELS: Record<TabActionId, string> = {
    pin: "Fijar / Desfijar",
    close: "Cerrar",
    closeOthers: "Cerrar las demás",
    closeLeft: "Cerrar a la izquierda",
    closeRight: "Cerrar a la derecha",
    markRead: "Marcar como leída",
    markAllRead: "Marcar todas como leídas",
    markOthersRead: "Marcar las demás como leídas",
    markLeftRead: "Marcar las de la izquierda como leídas",
    markRightRead: "Marcar las de la derecha como leídas",
};

export const DEFAULT_ACTION_CONFIGS: TabActionConfig[] = [
    { action: "pin", position: "above" },
    { action: "close", position: "above" },
    { action: "closeOthers", position: "hidden" },
    { action: "closeLeft", position: "hidden" },
    { action: "closeRight", position: "hidden" },
    { action: "markRead", position: "hidden" },
    { action: "markAllRead", position: "hidden" },
    { action: "markOthersRead", position: "hidden" },
    { action: "markLeftRead", position: "hidden" },
    { action: "markRightRead", position: "hidden" },
];

export const HIDDEN_SUBMENU_ORDER: TabActionId[] = [
    "closeOthers",
    "closeLeft",
    "closeRight",
    "markRead",
    "markAllRead",
    "markOthersRead",
    "markLeftRead",
    "markRightRead",
];

export const HIDDEN_SUBMENU_SEPARATOR_AFTER = 2;

export const GROUP_ACTIONS = [
    "renameGroup", "changeColor", "markGroupRead",
    "closeGroup", "ungroupTabs", "closeOtherGroups",
] as const;
export type GroupActionId = typeof GROUP_ACTIONS[number];

export const GROUP_ACTION_LABELS: Record<GroupActionId, string> = {
    renameGroup: "Renombrar grupo",
    changeColor: "Cambiar color",
    markGroupRead: "Marcar grupo como leído",
    closeGroup: "Cerrar grupo",
    ungroupTabs: "Desagrupar pestañas",
    closeOtherGroups: "Cerrar otros grupos",
};

export function resolveActionPositions(
    mode: ContextMenuMode,
    configs: TabActionConfig[]
): { above: TabActionId[]; below: TabActionId[]; hidden: TabActionId[] } {
    if (mode === "top") {
        return {
            above: configs.map(c => c.action),
            below: [],
            hidden: [],
        };
    }

    if (mode === "bottom") {
        return {
            above: [],
            below: configs.map(c => c.action),
            hidden: [],
        };
    }

    // híbrido: dividir según la posición de cada configuración, oculto ordenado por HIDDEN_SUBMENU_ORDER
    const above: TabActionId[] = [];
    const below: TabActionId[] = [];
    const hiddenSet = new Set<TabActionId>();

    for (const config of configs) {
        if (config.position === "above") {
            above.push(config.action);
        } else if (config.position === "below") {
            below.push(config.action);
        } else {
            hiddenSet.add(config.action);
        }
    }

    const hidden = HIDDEN_SUBMENU_ORDER.filter(id => hiddenSet.has(id));

    return { above, below, hidden };
}
