/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterActivities de Vendicated y colaboradores (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import { createCordySettings } from "../compartido/settingsAdapter";

export const settings = createCordySettings({
    memberList: "memberList",
    iconSize: "betterActivitiesIconSize",
    specialFirst: "specialFirst",
    renderGifs: "renderGifs",
    removeGameActivityStatus: "removeGameActivityStatus",
    userPopout: "userPopout",
    hideTooltip: "hideTooltip",
    allActivitiesStyle: "allActivitiesStyle"
});
