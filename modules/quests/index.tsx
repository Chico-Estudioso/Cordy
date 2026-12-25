/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { settings } from "../../settings";
import type { CordyModule } from "../types";
import QuestsPanel from "./components/QuestsPanel";
import { stopQuestsModule } from "./runtime";

const questPluginConflict = (plugin: string): { plugin: string; reason: string; severity: "warning"; advice: string; } => ({
    plugin,
    severity: "warning",
    reason: `«${plugin}» también puede inscribirse o enviar progreso a las mismas misiones al mismo tiempo, duplicando heartbeats y aumentando el riesgo de rechazo o sanción.`,
    advice: "Usa solo uno de los dos para misiones: desactiva este módulo o el otro plugin."
});

export const questsModule: CordyModule = {
    id: "quests",
    name: "Misiones",
    description: "Completa manualmente Discord Quests (incluidas las de Orbs) con estrategias configurables para juego, transmisión, consola, actividad y logros.",
    settingKey: "enableQuests",
    isEnabled: () => settings.store.enableQuests !== false,
    conflicts: [
        questPluginConflict("OrionQuests"),
        questPluginConflict("Questify"),
        questPluginConflict("KornolQuest"),
        questPluginConflict("DiscordQuestCompleter"),
        questPluginConflict("BypassQuests"),
        questPluginConflict("DiscordQuests"),
        questPluginConflict("QuestCompleter")
    ],
    stop: stopQuestsModule,
    render: () => <QuestsPanel />
};
