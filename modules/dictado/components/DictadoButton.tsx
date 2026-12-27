/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: botón de micrófono en la barra del chat.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChatBarButton, type ChatBarButtonFactory } from "@api/ChatButtons";
import { React } from "@webpack/common";

import { DictadoMicIcon, DictadoSpinnerIcon, DictadoStopIcon } from "../icons";
import { getDictadoSnapshot, subscribeDictado, toggleDictado, type DictadoPhase } from "../runtime";

function getTooltip(phase: DictadoPhase): string {
    switch (phase) {
        case "starting":
            return "Preparando el micrófono… pulsa para cancelar";
        case "recording":
            return "Detener grabación y transcribir (Dictado por voz)";
        case "transcribing":
            return "Transcribiendo dictado…";
        default:
            return "Dictar por voz";
    }
}

export const DictadoButton: ChatBarButtonFactory = ({ isAnyChat }) => {
    const { phase } = React.useSyncExternalStore(subscribeDictado, getDictadoSnapshot);

    if (!isAnyChat) return null;

    const isBusy = phase === "transcribing";
    const isStarting = phase === "starting";
    const isRecording = phase === "recording";

    return (
        <ChatBarButton
            tooltip={getTooltip(phase)}
            buttonProps={{
                "aria-pressed": isRecording,
                "aria-busy": isBusy || isStarting
            }}
            onClick={event => {
                event.preventDefault();
                if (isBusy) return;
                void toggleDictado();
            }}
        >
            {isRecording
                ? <DictadoStopIcon className="cordy-dictado-icon cordy-dictado-icon--recording" />
                : isBusy || isStarting
                    ? <DictadoSpinnerIcon className="cordy-dictado-icon cordy-dictado-icon--spin" />
                    : <DictadoMicIcon className="cordy-dictado-icon" />}
        </ChatBarButton>
    );
};
