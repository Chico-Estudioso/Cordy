/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en VoiceChatUtilities de Nandak070 y dutake (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import { addContextMenuPatch, NavContextMenuPatchCallback, removeContextMenuPatch } from "@api/ContextMenu";
import type { Channel } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { GuildChannelStore, Menu, RestAPI, UserStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const settings = createCordySettings({
    waitAfter: "waitAfter",
    waitSeconds: "waitSeconds"
});

const VoiceStateStore = findStoreLazy("VoiceStateStore") as {
    getVoiceStatesForChannel: (channelId: string) => Record<string, { userId: string; }>;
};

async function runSequential<T>(promises: Promise<T>[]): Promise<T[]> {
    const results: T[] = [];

    for (let i = 0; i < promises.length; i++) {
        const promise = promises[i];
        const result = await promise;
        results.push(result);

        if (i % settings.store.waitAfter === 0) {
            await new Promise(resolve => setTimeout(resolve, settings.store.waitSeconds * 1000));
        }
    }

    return results;
}

function sendPatch(channel: Channel, body: Record<string, any>, bypass = false) {
    if (!isCordySettingTrue("enableVoiceChatUtilities")) return;
    const usersVoice = VoiceStateStore.getVoiceStatesForChannel(channel.id);
    const myId = UserStore.getCurrentUser().id;

    const promises: Promise<any>[] = [];
    Object.keys(usersVoice).forEach(key => {
        const userVoice = usersVoice[key];

        if (bypass || userVoice.userId !== myId) {
            promises.push(RestAPI.patch({
                url: `/guilds/${channel.guild_id}/members/${userVoice.userId}`,
                body: body
            }));
        }
    });

    runSequential(promises).catch(error => {
        console.error("VoiceChatUtilities: no se pudieron aplicar las acciones", error);
    });
}

interface VoiceChannelContextProps {
    channel: Channel;
}

const VoiceChannelContext: NavContextMenuPatchCallback = (children, { channel }: VoiceChannelContextProps) => {
    if (!isCordySettingTrue("enableVoiceChatUtilities")) return;
    // solo para canales de voz y de escenario
    if (!channel || (channel.type !== 2 && channel.type !== 13)) return;
    const userCount = Object.keys(VoiceStateStore.getVoiceStatesForChannel(channel.id)).length;
    if (userCount === 0) return;

    const guildChannels: { VOCAL: { channel: Channel, comparator: number; }[]; } = GuildChannelStore.getChannels(channel.guild_id);
    const voiceChannels = (guildChannels.VOCAL ?? []).map(({ channel }) => channel).filter(({ id }) => id !== channel.id);

    children.splice(
        -1,
        0,
        <Menu.MenuItem
            label="Herramientas de voz"
            key="voice-tools"
            id="voice-tools"
        >
            <Menu.MenuItem
                key="voice-tools-disconnect-all"
                id="voice-tools-disconnect-all"
                label="Desconectar a todos"
                action={() => sendPatch(channel, {
                    channel_id: null,
                })}
            />

            <Menu.MenuItem
                key="voice-tools-mute-all"
                id="voice-tools-mute-all"
                label="Silenciar a todos"
                action={() => sendPatch(channel, {
                    mute: true,
                })}
            />

            <Menu.MenuItem
                key="voice-tools-unmute-all"
                id="voice-tools-unmute-all"
                label="Quitar silencio a todos"
                action={() => sendPatch(channel, {
                    mute: false,
                })}
            />

            <Menu.MenuItem
                key="voice-tools-deafen-all"
                id="voice-tools-deafen-all"
                label="Ensordecer a todos"
                action={() => sendPatch(channel, {
                    deaf: true,
                })}
            />

            <Menu.MenuItem
                key="voice-tools-undeafen-all"
                id="voice-tools-undeafen-all"
                label="Quitar sordera a todos"
                action={() => sendPatch(channel, {
                    deaf: false,
                })}
            />

            <Menu.MenuItem
                label="Mover a todos"
                key="voice-tools-move-all"
                id="voice-tools-move-all"
            >
                {voiceChannels.map(voiceChannel => (
                    <Menu.MenuItem
                        key={voiceChannel.id}
                        id={voiceChannel.id}
                        label={voiceChannel.name}
                        action={() => sendPatch(channel, {
                            channel_id: voiceChannel.id,
                        }, true)}
                    />
                ))}
            </Menu.MenuItem>
        </Menu.MenuItem>
    );
};

export function startVoiceChatUtilities() {
    addContextMenuPatch("channel-context", VoiceChannelContext);
}

export function stopVoiceChatUtilities() {
    removeContextMenuPatch("channel-context", VoiceChannelContext);
}

export { VoiceChannelContext };

export const voiceChatUtilitiesModule: CordyModule = {
    id: "voiceChatUtilities",
    name: "VoiceChatUtilities",
    description: "Añade acciones masivas al menú contextual de canales de voz: silenciar, ensordecer, mover o desconectar a todos sus miembros.",
    settingKey: "enableVoiceChatUtilities",
    conflicts: [
        {
            plugin: "VoiceChatUtilities",
            severity: "danger",
            reason: "El plugin individual VoiceChatUtilities añade las mismas acciones masivas al menú contextual y puede duplicar el submenú.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        startVoiceChatUtilities();
    },
    stop() {
        stopVoiceChatUtilities();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableVoiceChatUtilities"
                description="Herramientas de voz para moderadores o administradores: actúa sobre todos los miembros de un canal de voz desde su menú contextual."
                authors="Nandak070 y dutake"
                license="GPL-3.0-or-later"
                notes={[
                    "Respeta las normas de Discord y de cada servidor: mover, silenciar o desconectar a terceros requiere permisos y puede conllevar sanciones si se abusa.",
                    "Las acciones se envían de una en una con pausas para respetar los límites de velocidad; puedes ajustar cuántas acciones hacer por pausa y los segundos de espera.",
                    "El módulo se activa desactivado por defecto y solo añade el submenú cuando está activado."
                ]}
            />
        );
    }
};
