/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en VoiceRejoin de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: omaw y keircn.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import type { VoiceState } from "@vencord/discord-types";
import { ChannelStore, FluxDispatcher, UserStore, VoiceStateStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const DATASTORE_KEY = "VCLastVoiceChannel";
const DATASTORE_SESSION_KEY = "VCLastVoiceChannelSession";
const logger = new Logger("Cordy.VoiceRejoin");

const settings = createCordySettings({
    rejoinDelay: "voiceRejoinDelay",
    rejoinTimeout: "voiceRejoinTimeout",
    preventReconnectIfCallEnded: "voiceRejoinPreventMode",
    applyOnlyToDms: "voiceRejoinApplyOnlyToDms"
});

let fluxAttached = false;
let rejoinTimer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;

function clearRejoinTimer() {
    if (rejoinTimer != null) {
        clearTimeout(rejoinTimer);
        rejoinTimer = null;
    }
}

function onVoiceStateUpdates({ voiceStates }: { voiceStates: VoiceState[]; }) {
    const currentUser = UserStore.getCurrentUser();
    if (!currentUser) return;

    const myUserId = currentUser.id;
    const myState = voiceStates.find(state => state.userId === myUserId);
    if (!myState) return;

    if (myState.channelId) {
        const saved = {
            guildId: myState.guildId ?? null,
            channelId: myState.channelId,
            timestamp: Date.now()
        };
        void Promise.all([
            DataStore.set(DATASTORE_KEY, saved),
            DataStore.set(DATASTORE_SESSION_KEY, true)
        ]).catch(err => logger.error("No se pudo guardar el último canal de voz", err));
    } else {
        void DataStore.set(DATASTORE_SESSION_KEY, false)
            .catch(err => logger.error("No se pudo guardar el estado de la sesión de voz", err));
    }
}

async function onConnectionOpen() {
    const currentGeneration = generation;
    const wasInVC = await DataStore.get(DATASTORE_SESSION_KEY);
    if (currentGeneration !== generation) return;
    if (wasInVC === false) {
        await DataStore.del(DATASTORE_KEY);
        return;
    }

    clearRejoinTimer();
    const delayMs = Number(settings.store.rejoinDelay ?? 2) * 1000;
    rejoinTimer = setTimeout(async () => {
        rejoinTimer = null;
        if (currentGeneration !== generation) return;
        try {
            const saved = await DataStore.get<{ guildId?: string | null; channelId?: string; timestamp?: number; }>(DATASTORE_KEY);
            if (currentGeneration !== generation) return;
            if (!saved?.channelId) return;

            let channel = ChannelStore.getChannel(saved.channelId);
            for (let i = 0; i < 20 && !channel; i++) {
                await new Promise(resolve => setTimeout(resolve, 250));
                if (currentGeneration !== generation) return;
                channel = ChannelStore.getChannel(saved.channelId);
            }

            if (!channel) {
                await DataStore.set(DATASTORE_SESSION_KEY, false);
                return;
            }

            const currentUser = UserStore.getCurrentUser();
            if (!currentUser) return;

            const isDM = channel.isDM() || channel.isGroupDM() || (channel.isMultiUserDM?.() ?? false);
            const myUserId = currentUser.id;
            const myVoiceState = VoiceStateStore.getVoiceStateForUser(myUserId);
            const preventionMode = settings.store.preventReconnectIfCallEnded;
            const timeoutMs = Number(settings.store.rejoinTimeout ?? 30) * 1000;

            if (saved.timestamp && Date.now() - saved.timestamp > timeoutMs) {
                await DataStore.set(DATASTORE_SESSION_KEY, false);
                return;
            }

            if (settings.store.applyOnlyToDms && !isDM) {
                await DataStore.set(DATASTORE_SESSION_KEY, false);
                return;
            }

            if (preventionMode !== "none") {
                const shouldPrevent =
                    preventionMode === "both" ||
                    (preventionMode === "dms" && isDM) ||
                    (preventionMode === "servers" && !isDM);

                if (shouldPrevent) {
                    const connectedUsers = VoiceStateStore.getVoiceStatesForChannel(saved.channelId) as Record<string, VoiceState>;
                    const othersInCall = Object.values(connectedUsers ?? {}).filter(state => state.userId !== myUserId);

                    if (othersInCall.length === 0) {
                        await DataStore.set(DATASTORE_SESSION_KEY, false);
                        return;
                    }
                }
            }

            if (myVoiceState?.channelId) {
                await DataStore.set(DATASTORE_SESSION_KEY, false);
                return;
            }

            if (currentGeneration !== generation) return;
            FluxDispatcher.dispatch({
                type: "VOICE_CHANNEL_SELECT",
                guildId: saved.guildId,
                channelId: saved.channelId
            });

            await DataStore.set(DATASTORE_SESSION_KEY, true);
        } catch (err) {
            logger.error("No se pudo reconectar al canal de voz", err);
        }
    }, delayMs);
}

export const voiceRejoinModule: CordyModule = {
    id: "voiceRejoin",
    name: "VoiceRejoin",
    description: "Vuelve a entrar automáticamente en la llamada o canal de voz anterior al reiniciar Discord.",
    settingKey: "enableVoiceRejoin",
    conflicts: [
        {
            plugin: "VoiceRejoin",
            severity: "danger",
            reason: "El plugin individual VoiceRejoin reconecta automáticamente al mismo canal de voz.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        generation++;
        if (!fluxAttached) {
            FluxDispatcher.subscribe("VOICE_STATE_UPDATES", onVoiceStateUpdates);
            FluxDispatcher.subscribe("CONNECTION_OPEN", onConnectionOpen);
            fluxAttached = true;
        }
    },
    stop() {
        generation++;
        clearRejoinTimer();
        if (fluxAttached) {
            FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", onVoiceStateUpdates);
            FluxDispatcher.unsubscribe("CONNECTION_OPEN", onConnectionOpen);
            fluxAttached = false;
        }
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableVoiceRejoin"
                description="Reconexión a voz: guarda el último canal de voz o llamada en el que estabas y vuelve a entrar al reiniciar Discord, respetando el retraso, la caducidad y las reglas para evitar llamadas terminadas."
                authors="omaw y keircn (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Los datos se guardan localmente en el almacén de Vencord y nunca salen de tu equipo.",
                    "Puedes limitar la reconexión a mensajes directos o impedir que se una a llamadas terminadas o canales vacíos según el tipo de conversación.",
                    "Al desactivar el módulo se cancelan los oyentes y cualquier reconexión pendiente."
                ]}
            />
        );
    }
};
