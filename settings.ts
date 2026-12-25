/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { notifyModuleSettingsChange } from "./modules/settingsHooks";

export const settings = definePluginSettings({
    enableQuests: {
        type: OptionType.BOOLEAN,
        displayName: "Activar módulo Misiones",
        description: "Activa o desactiva el módulo de Discord Quests. Al desactivarlo se detiene cualquier misión en curso y se restauran las simulaciones locales.",
        default: true,
        onChange: () => notifyModuleSettingsChange()
    },
    enableDeviceIndicators: {
        type: OptionType.BOOLEAN,
        displayName: "Activar indicador de dispositivo en mensajes",
        description: "Muestra junto a cada mensaje qué plataforma está usando ahora mismo su autor (ordenador, móvil, navegador, consola o VR) según la presencia de Discord. No modifica otros plugins.",
        default: true,
        onChange: () => notifyModuleSettingsChange()
    },
    deviceIndicatorStyle: {
        type: OptionType.SELECT,
        displayName: "Estilo del indicador de dispositivo",
        description: "Cómo mostrar la plataforma del autor del mensaje.",
        options: [
            { label: "Solo icono", value: "icon", default: true },
            { label: "Solo texto", value: "text" },
            { label: "Icono y texto", value: "both" }
        ]
    },
    heartbeatInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de heartbeat (s)",
        description: "Segundos entre heartbeats directos para misiones de actividad, juego, transmisión, consola y logros. Recomendado: 20 (mínimo 10).",
        default: 20,
        min: 10,
        max: 60
    },
    desktopHeartbeatInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de heartbeat directo de escritorio (s)",
        description: "Segundos entre heartbeats directos para misiones de juego, transmisión, consola y logros. Discord suele usar unos 60 s; no se recomienda bajar de 20.",
        default: 55,
        min: 20,
        max: 120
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
    attemptOnAnyPlatform: {
        type: OptionType.BOOLEAN,
        displayName: "Intentar tareas de escritorio en cualquier plataforma",
        description: "Permite intentar misiones de juego, transmisión, consola y logros también en navegador, móvil o clientes alternativos usando heartbeats directos por API. Discord puede rechazar algunas peticiones según el cliente.",
        default: true
    },
    playMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para jugar en PC",
        description: "Cómo completar PLAY_ON_DESKTOP y PLAY_ON_DESKTOP_V2. El modo directo funciona con cualquier juego y plataforma; el simulado inyecta un proceso falso en el cliente.",
        options: [
            { label: "Automático (directo y, si falla, simulación local)", value: "auto", default: true },
            { label: "Solo heartbeat directo (cualquier plataforma)", value: "direct" },
            { label: "Solo simulación local (cliente de escritorio)", value: "spoof" }
        ]
    },
    streamMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para transmitir en PC",
        description: "Cómo completar STREAM_ON_DESKTOP. El modo automático intenta el heartbeat directo con una clave de voz y, si Discord lo rechaza, mantiene la simulación local para una transmisión real.",
        options: [
            { label: "Automático (directo y respaldo local)", value: "auto", default: true },
            { label: "Solo heartbeat directo (API)", value: "direct" },
            { label: "Solo simulación local (requiere Go Live real)", value: "spoof" }
        ]
    },
    consoleMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para consolas",
        description: "Cómo intentar PLAY_ON_XBOX y PLAY_ON_PLAYSTATION. Discord puede exigir una cuenta de consola vinculada aunque se use el heartbeat directo.",
        options: [
            { label: "Automático (directo y, si falla, seguimiento de consola)", value: "auto", default: true },
            { label: "Solo heartbeat directo (API)", value: "direct" },
            { label: "Solo seguimiento de consola de Discord", value: "console" }
        ]
    },
    achievementBypass: {
        type: OptionType.BOOLEAN,
        displayName: "Permitir bypass de logros por OAuth (riesgo alto)",
        description: "Autoriza temporalmente la aplicación de la misión con tu cuenta y envía el progreso al backend de la actividad (discordsays.com) para ACHIEVEMENT_IN_ACTIVITY. Es la parte más arriesgada para tu cuenta; desactivado por defecto.",
        default: false
    },
    achievementMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para logros",
        description: "Cómo completar ACHIEVEMENT_IN_ACTIVITY. El bypass por OAuth solo se usa si «Permitir bypass de logros por OAuth» está activado.",
        options: [
            { label: "Automático (heartbeat y, si se permite, OAuth)", value: "auto", default: true },
            { label: "Solo heartbeat", value: "heartbeat" },
            { label: "Solo OAuth (Discord Says)", value: "discordsays" }
        ]
    },
    playSessionTail: {
        type: OptionType.NUMBER,
        displayName: "Cola de sesión tras completar (min)",
        description: "Minutos que se mantiene el proceso simulado después de completar una misión de juego. Se elige un valor aleatorio entre el 40 % y el 100 % de este máximo. 0 lo desactiva.",
        default: 2,
        min: 0,
        max: 30
    },
    taskOrder: {
        type: OptionType.STRING,
        displayName: "Prioridad de tipos de tarea",
        description: "Lista separada por comas con el orden en que se eligen las tareas compatibles cuando una misión ofrece varias.",
        default: "PLAY_ON_DESKTOP,PLAY_ON_DESKTOP_V2,PLAY_ACTIVITY,WATCH_VIDEO,WATCH_VIDEO_ON_MOBILE,STREAM_ON_DESKTOP,ACHIEVEMENT_IN_ACTIVITY,PLAY_ON_XBOX,PLAY_ON_PLAYSTATION,ACHIEVEMENT_IN_GAME"
    },
    showUnsupported: {
        type: OptionType.BOOLEAN,
        displayName: "Mostrar misiones sin tareas ejecutables",
        description: "Muestra también misiones que no tienen ninguna tarea que Cordy pueda intentar.",
        default: true
    }
});
