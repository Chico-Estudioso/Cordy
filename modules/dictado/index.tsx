/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: botón de voz a texto en la barra del chat.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import { addChatBarButton, removeChatBarButton } from "@api/ChatButtons";

import type { CordyModule } from "../types";
import { DictadoButton } from "./components/DictadoButton";
import DictadoPanel from "./components/DictadoPanel";
import { DictadoMicIcon } from "./icons";
import { startDictadoRuntime, stopDictadoRuntime } from "./runtime";

const BUTTON_ID = "cordy-dictado";

export function startDictado(): void {
    startDictadoRuntime();
    addChatBarButton(BUTTON_ID, DictadoButton, DictadoMicIcon);
}

export function stopDictado(): void {
    removeChatBarButton(BUTTON_ID);
    stopDictadoRuntime();
}

export const dictadoModule: CordyModule = {
    id: "dictado",
    name: "Dictado por voz",
    description: "Añade un botón de micrófono a la barra del chat para grabar voz, transcribirla con Whisper o GPT-4o Transcribe (OpenAI, Groq o un servidor compatible) e insertarla o enviarla en el chat.",
    settingKey: "enableDictado",
    start() {
        startDictado();
    },
    stop() {
        stopDictado();
    },
    render: () => <DictadoPanel />
};
