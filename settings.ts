/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

export const settings = definePluginSettings({
    heartbeatInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de heartbeat (s)",
        description: "Segundos entre heartbeats para misiones de actividad. Discord suma como máximo 2 minutos por heartbeat. Recomendado: 20 (mínimo 10).",
        default: 20,
        min: 10,
        max: 60
    },
    videoInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de progreso de vídeo (s)",
        description: "Cada cuántos segundos se envía el progreso de las misiones de vídeo. Discord recomienda intervalos de 10 a 15 segundos. Recomendado: 10.",
        default: 10,
        min: 5,
        max: 60
    },
    jitter: {
        type: OptionType.BOOLEAN,
        displayName: "Añadir aleatoriedad (jitter)",
        description: "Añade ±20 % aleatorio a las esperas entre peticiones para que el patrón sea menos regular. Recomendado: activado.",
        default: true
    },
    actionDelay: {
        type: OptionType.NUMBER,
        displayName: "Pausa tras inscribirse (s)",
        description: "Espera en segundos después de inscribirse en una misión antes de empezar a enviar progreso. Recomendado: 3.",
        default: 3,
        min: 0,
        max: 30
    },
    showUnsupported: {
        type: OptionType.BOOLEAN,
        displayName: "Mostrar misiones no compatibles",
        description: "Muestra también misiones cuyas tareas no se pueden completar desde la app de escritorio (logros, tipos desconocidos, etc.).",
        default: true
    }
});
