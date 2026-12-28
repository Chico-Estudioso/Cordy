/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MediaPlaybackSpeed de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: D3SOX.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { classNameFactory } from "@utils/css";
import { makeRange } from "@utils/types";
import { ContextMenuApi, FluxDispatcher, Menu, Tooltip, useEffect } from "@webpack/common";
import type { RefObject } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import SpeedIcon from "./components/SpeedIcon";

const cl = classNameFactory("vc-media-playback-speed-");

const min = 0.25;
const max = 3.5;
const speeds = makeRange(min, max, 0.25);

const settings = createCordySettings({
    defaultVoiceMessageSpeed: "mediaDefaultVoiceMessageSpeed",
    defaultVideoSpeed: "mediaDefaultVideoSpeed",
    defaultAudioSpeed: "mediaDefaultAudioSpeed"
});

type MediaRef = RefObject<HTMLMediaElement> | undefined;

export const mediaPlaybackSpeedPatches = [
    {
        find: "\"--:--\"",
        predicate: () => isCordySettingTrue("enableMediaPlaybackSpeed"),
        replacement: {
            match: /\(0,\i\.jsxs?\)\(.{0,50}\.\i,onClick:\(\).+?\}\)\}\)(?<=playbackCacheKey:\i\}=\i,(\i).+?)/,
            replace: "$self.renderMediaPlaybackSpeed({mediaRef:$1})"
        }
    },
    {
        find: "renderControls(){",
        predicate: () => isCordySettingTrue("enableMediaPlaybackSpeed"),
        replacement: {
            match: /onToggleMuted:this.toggleMuted,/,
            replace: "$&mediaRef:this.mediaRef,"
        }
    },
    {
        find: "AUDIO:\"AUDIO\"",
        predicate: () => isCordySettingTrue("enableMediaPlaybackSpeed"),
        replacement: {
            match: /sliderWrapperClassName:\i.\i\}\)\}\),/,
            replace: "$&$self.renderMediaPlaybackSpeed({mediaRef:this?.props?.mediaRef}),"
        }
    }
];

export const renderMediaPlaybackSpeed = ErrorBoundary.wrap(({ mediaRef }: { mediaRef: MediaRef; }) => {
    const changeSpeed = (speed: number) => {
        const media = mediaRef?.current;
        if (media) media.playbackRate = speed;
    };

    useEffect(() => {
        const media = mediaRef?.current;
        if (!media) return;
        if (media.tagName === "AUDIO") {
            const isVoiceMessage = media.className.includes("audioElement");
            if (isVoiceMessage) {
                media.addEventListener("play", () => changeSpeed(settings.store.defaultVoiceMessageSpeed), { once: true });
            } else {
                changeSpeed(settings.store.defaultAudioSpeed);
            }
        } else if (media.tagName === "VIDEO") {
            changeSpeed(settings.store.defaultVideoSpeed);
        }
    }, [mediaRef]);

    return (
        <Tooltip text="Velocidad de reproducción">
            {tooltipProps => (
                <button
                    {...tooltipProps}
                    className={cl("icon")}
                    onClick={e => {
                        ContextMenuApi.openContextMenu(e, () => (
                            <Menu.Menu
                                navId="cordy-playback-speed"
                                onClose={() => FluxDispatcher.dispatch({ type: "CONTEXT_MENU_CLOSE" })}
                                aria-label="Control de velocidad de reproducción"
                            >
                                <Menu.MenuGroup label="Velocidad de reproducción">
                                    {speeds.map(speed => (
                                        <Menu.MenuItem
                                            key={speed}
                                            id={"speed-" + speed}
                                            label={`${speed}x`}
                                            action={() => changeSpeed(speed)}
                                        />
                                    ))}
                                </Menu.MenuGroup>
                            </Menu.Menu>
                        ));
                    }}
                >
                    <SpeedIcon />
                </button>
            )}
        </Tooltip>
    );
});

export const mediaPlaybackSpeedModule: CordyModule = {
    id: "mediaPlaybackSpeed",
    name: "MediaPlaybackSpeed",
    description: "Permite cambiar la velocidad de reproducción de mensajes de voz, audios y vídeos, y fija una velocidad inicial.",
    settingKey: "enableMediaPlaybackSpeed",
    conflicts: [
        {
            plugin: "MediaPlaybackSpeed",
            severity: "danger",
            reason: "El plugin individual MediaPlaybackSpeed reemplaza los mismos controles de reproducción.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableMediaPlaybackSpeed"
                description="Velocidad de reproducción: añade un botón con velocidades de 0,25× a 3,5× y velocidad inicial configurable para cada tipo de contenido."
                authors="D3SOX (Equicord)"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "Usa parches estáticos sobre los controles de audio y vídeo de Discord: si activas o desactivas el módulo con Discord abierto, recarga Discord.",
                    "Las velocidades iniciales de mensajes de voz, vídeos y audios se configuran por separado en los ajustes de Cordy."
                ]}
            />
        );
    }
};
