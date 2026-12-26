export interface VoiceStateLike {
    userId?: unknown;
    user_id?: unknown;
}

export type VoiceStateCollection = Record<string, VoiceStateLike> | VoiceStateLike[] | null | undefined;

export type VoiceTabPresence = "idle" | "connected" | "occupied" | "calling";

/**
 * Normaliza el mapa de estados de voz del canal de Discord en IDs de usuario estables
 * y sin duplicados. La clave del objeto sirve de respaldo mientras los almacenes cargan
 * formatos de estado antiguos.
 */
export function getVoiceParticipantIds(voiceStates: VoiceStateCollection): string[] {
    const entries: Array<[string | undefined, VoiceStateLike]> = Array.isArray(voiceStates)
        ? voiceStates.map(voiceState => [undefined, voiceState])
        : Object.entries(voiceStates ?? {});
    const userIds = new Set<string>();

    for (const [fallbackId, voiceState] of entries) {
        const userId = voiceState?.userId ?? voiceState?.user_id ?? fallbackId;
        if (typeof userId === "string" && userId) userIds.add(userId);
    }

    return [...userIds];
}

/**
 * Distingue la llamada a la que se ha unido el usuario actual de un canal de voz
 * simplemente ocupado por otras personas. CallStore sigue siendo el último respaldo
 * para llamadas de MD que están sonando o iniciándose y cuya lista de estados de voz
 * aún no se ha cargado.
 */
export function getVoiceTabPresence(
    participantUserIds: string[],
    currentUserId: string | null | undefined,
    isCallActive: boolean
): VoiceTabPresence {
    if (currentUserId && participantUserIds.includes(currentUserId)) return "connected";
    if (participantUserIds.length > 0) return "occupied";
    if (isCallActive) return "calling";
    return "idle";
}
