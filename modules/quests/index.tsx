/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { CordyModule } from "../types";
import QuestsPanel from "./components/QuestsPanel";
import { stopQuestsModule } from "./runtime";

export const questsModule: CordyModule = {
    id: "quests",
    name: "Misiones",
    description: "Completa manualmente Discord Quests (incluidas las de Orbs) sin jugar al juego ni tener la plataforma, con controles por misión.",
    stop: stopQuestsModule,
    render: () => <QuestsPanel />
};
