/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MinimalCallBar de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { findStoreLazy } from "@webpack";

/** El subconjunto de un estado de voz de Discord que la barra realmente renderiza. */
export interface CallVoiceState {
    userId: string;
    selfMute: boolean;
    selfDeaf: boolean;
    mute: boolean;
    deaf: boolean;
    selfVideo: boolean;
    selfStream: boolean;
}

/**
 * Vista ordenada propia de Discord de los estados de voz de un canal: la fuente exacta
 * a partir de la cual se renderiza la lista nativa de miembros del canal de voz. Las
 * entradas llevan una clave `comparator` precalculada a partir del nombre visible del
 * miembro, de modo que el orden coincide con el cliente para apodos, emoji y otros
 * nombres no ASCII sin que tengamos que reimplementar la intercalación.
 *
 * Los canales de servidor viven bajo el id de su servidor; las llamadas privadas y de
 * grupo viven bajo un depósito "@me", que es lo que selecciona pasar `undefined` como
 * id de servidor.
 */
const SortedVoiceStateStore = findStoreLazy("SortedVoiceStateStore") as {
    getVoiceStatesForChannelAlt: (channelId: string, guildId?: string | null) => Array<{ voiceState: CallVoiceState; }>;
} | undefined;

/** Alternativa sin ordenar, usada cuando el almacén ordenado no tiene nada para el canal. */
const VoiceStateStore = findStoreLazy("VoiceStateStore") as {
    getVoiceStatesForChannel: (channelId: string) => Record<string, CallVoiceState>;
} | undefined;

const ChannelStore = findStoreLazy("ChannelStore") as {
    getChannel: (channelId: string) => { getGuildId?: () => string | null; guild_id?: string | null; } | null;
} | undefined;

/**
 * Elige entre las fuentes ordenada y sin ordenar.
 *
 * El almacén ordenado es la fuente autoritativa siempre que tenga entradas. Un
 * resultado vacío no prueba que el canal esté vacío: también ocurre si el almacén
 * ordenado no está disponible o aún no ha indexado este canal, así que se recurre a
 * la alternativa en lugar de renderizar una pila vacía.
 *
 * Es pura y se exporta para las pruebas.
 */
export function pickVoiceStates(
    sorted: Array<{ voiceState: CallVoiceState; }> | null | undefined,
    raw: Record<string, CallVoiceState> | null | undefined
): CallVoiceState[] {
    if (Array.isArray(sorted) && sorted.length > 0) {
        return sorted.map(entry => entry.voiceState).filter(Boolean);
    }
    return Object.values(raw ?? {});
}

/**
 * Estados de voz de una llamada, ordenados como Discord ordena la lista nativa de miembros.
 *
 * El id de servidor se resuelve desde el canal cuando quien llama aún no lo conoce;
 * las llamadas privadas y de grupo se resuelven como `undefined`, que es el depósito "@me".
 */
export function getSortedVoiceStates(channelId: string, guildId?: string | null): CallVoiceState[] {
    let resolvedGuildId = guildId ?? undefined;
    if (resolvedGuildId == null) {
        try {
            const channel = ChannelStore?.getChannel?.(channelId);
            resolvedGuildId = (channel?.getGuildId?.() ?? channel?.guild_id) ?? undefined;
        } catch { /* almacén no listo */ }
    }

    let sorted: Array<{ voiceState: CallVoiceState; }> | undefined;
    try {
        sorted = SortedVoiceStateStore?.getVoiceStatesForChannelAlt?.(channelId, resolvedGuildId);
    } catch { /* almacén no listo */ }

    let raw: Record<string, CallVoiceState> | undefined;
    try {
        raw = VoiceStateStore?.getVoiceStatesForChannel?.(channelId);
    } catch { /* almacén no listo */ }

    return pickVoiceStates(sorted, raw);
}
