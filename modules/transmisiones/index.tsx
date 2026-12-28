/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en WebScreenShareFixes de Vendicated y colaboradores (GPL-3.0-or-later)
 * y en la mejora de calidad de transmisión de FakeNitro (GPL-3.0-or-later).
 * Autores originales: Kaitlyn y ThaUnknown (WebScreenShareFixes); Arjix, D3SOX,
 * Ven, fawn, captain, Nuckyz, AutumnVN y sadan (FakeNitro).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { MediaEngineConnection } from "@vencord/discord-types";
import { Logger } from "@utils/Logger";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const logger = new Logger("Cordy.Transmisiones");

// Los parches WebRTC de bitrate, códecs y audio solo existen en el cliente web
// y en Vesktop; en Discord de escritorio se aplican las mejoras de calidad.
const soportaAjustesWebrtc = IS_WEB || IS_VESKTOP;

interface SdpRtp {
    payload: number;
    codec: string;
}

interface SdpFmtp {
    payload: number;
    config: string;
}

// High (profile_idc 100) es el perfil 4:2:0 de 8 bits más alto.
const MAX_H264_PROFILE_IDC = 100;

let perfilesH264Hardware: string[] = [];
let tieneAv1Hardware = false;
let generacionDeteccion = 0;

function moduloActivo(): boolean {
    return isCordySettingTrue("enableTransmisiones");
}

function quitarLimiteActivo(): boolean {
    return moduloActivo() && soportaAjustesWebrtc && isCordySettingTrue("transmisionesQuitarLimite");
}

function calidadNitroActiva(): boolean {
    return moduloActivo() && isCordySettingTrue("transmisionesCalidadNitro");
}

function addFmtpParameters(sdp: string, codecPattern: RegExp, parameters: Record<string, string>) {
    const lines = sdp.split(/\r?\n/);
    const payloads = new Set(lines.flatMap(line => {
        const rtpmap = line.match(/^a=rtpmap:(\d+) ([^/]+)\//);
        return rtpmap && codecPattern.test(rtpmap[2]) ? [rtpmap[1]] : [];
    }));

    return lines.map(line => {
        const fmtp = line.match(/^a=fmtp:(\d+) (.*)$/);
        if (!fmtp || !payloads.has(fmtp[1])) return line;

        const config = fmtp[2].split(";").filter(Boolean);
        const keys = new Set(config.map(entry => entry.split("=")[0]));
        for (const [key, value] of Object.entries(parameters)) {
            if (!keys.has(key)) config.push(`${key}=${value}`);
        }
        return `a=fmtp:${fmtp[1]} ${config.join(";")}`;
    }).join("\r\n");
}

function getH264Profile(config = "") {
    return config.match(/profile-level-id=([0-9a-f]{4})/i)?.[1].toLowerCase();
}

async function isPowerEfficientEncoder(contentType: string) {
    const { powerEfficient } = await navigator.mediaCapabilities.encodingInfo({
        type: "webrtc",
        video: { contentType, width: 1920, height: 1080, bitrate: 6e6, framerate: 30 }
    });

    return powerEfficient;
}

async function detectarCodificadores(): Promise<void> {
    const generacion = ++generacionDeteccion;

    try {
        const perfiles = new Set<string>();
        const codecs = RTCRtpSender.getCapabilities?.("video")?.codecs ?? [];
        await Promise.all(codecs.map(async ({ mimeType, sdpFmtpLine }) => {
            // Los navegadores solo registran sus codificadores por hardware en modo de paquetización 1.
            if (mimeType !== "video/H264" || !sdpFmtpLine?.includes("packetization-mode=1")) return;
            const perfil = getH264Profile(sdpFmtpLine);
            if (!perfil || parseInt(perfil.slice(0, 2), 16) > MAX_H264_PROFILE_IDC) return;
            if (await isPowerEfficientEncoder(`video/H264;${sdpFmtpLine}`)) perfiles.add(perfil);
        }));

        if (generacion !== generacionDeteccion) return;
        perfilesH264Hardware = [...perfiles].sort((a, b) => parseInt(b.slice(0, 2), 16) - parseInt(a.slice(0, 2), 16));
    } catch (error) {
        logger.error("No se pudieron detectar los perfiles H264 por hardware", error);
    }

    try {
        const tieneAv1 = await isPowerEfficientEncoder("video/AV1");
        if (generacion !== generacionDeteccion) return;
        tieneAv1Hardware = tieneAv1;
    } catch (error) {
        logger.error("No se pudo detectar un codificador AV1 por hardware", error);
    }
}

export function transmisionesFindPreferredCodec(rtp: SdpRtp[], fmtp: SdpFmtp[], codec: string) {
    const fallback = rtp.find(entry => entry.codec === codec);
    if (codec !== "H264") return fallback;

    for (const perfil of [...perfilesH264Hardware, "42e0"]) {
        const match = rtp.find(entry => {
            const config = fmtp.find(item => item.payload === entry.payload)?.config;
            return entry.codec === "H264"
                && getH264Profile(config) === perfil
                && config?.includes("packetization-mode=1");
        });
        if (match) return match;
    }

    return fallback;
}

export function transmisionesFixAnswer(conn: MediaEngineConnection, peerConnection: RTCPeerConnection, answer: RTCSessionDescription) {
    const offerSdp = peerConnection.localDescription?.sdp ?? "";
    // Discord siempre responde con H264 Constrained Baseline, pero el navegador
    // codifica con el perfil que ofreció para ese payload.
    const offerProfiles = new Map<string, string>();
    for (const match of offerSdp.matchAll(/^a=fmtp:(\d+) .*profile-level-id=([0-9a-f]{6})/gim)) {
        offerProfiles.set(match[1], match[2]);
    }

    let sdp = answer.sdp.replace(/^(a=fmtp:(\d+) .*profile-level-id=)[0-9a-f]{6}/gim, (line, prefix: string, payload: string) => {
        const offerProfile = offerProfiles.get(payload);
        return offerProfile ? prefix + offerProfile : line;
    });
    if (conn.context === "stream") {
        sdp = addFmtpParameters(sdp, /^opus$/i, { "stereo": "1", "sprop-stereo": "1" });
        // En kbps. Sin esto, el navegador empieza a 300 kbps y los primeros segundos se ven borrosos.
        sdp = addFmtpParameters(sdp, /^(H264|VP8|AV1)$/i, { "x-google-start-bitrate": "2500" });
    }
    return new RTCSessionDescription({ type: answer.type, sdp });
}

export function transmisionesGetStreamAudioBitrate(conn: MediaEngineConnection, bitrate: number) {
    return conn.context === "stream" ? Math.max(128000, bitrate) : bitrate;
}

export function transmisionesGetVideoCodecs(discordCodecs: string[] | null | undefined) {
    const codecs = [...(discordCodecs ?? [])];
    const av1Position = tieneAv1Hardware ? 0 : codecs.indexOf("H264") + 1;
    codecs.splice(av1Position, 0, "AV1");

    return codecs;
}

export const transmisionesPatches = [
    // WebScreenShareFixes: parches WebRTC en navegador y Vesktop.
    ...(soportaAjustesWebrtc ? [
        {
            find: "x-google-max-bitrate",
            predicate: quitarLimiteActivo,
            replacement: [
                {
                    match: /`x-google-max-bitrate=\$\{\i\}`/,
                    replace: "\"x-google-max-bitrate=80000\""
                },
                {
                    // Prefiere el payload H264 que el navegador puede codificar por hardware.
                    match: /let (\i)=(\i)\.find\(\i=>\i\.codec===(\i)\);if\(null==\1\)return null;(?=let \i=(\i)\.find\(\i=>RegExp\(`\^apt=)/,
                    replace: "let $1=$self.transmisionesFindPreferredCodec($2,$4,$3);if(null==$1)return null;"
                },
                {
                    // Ajusta la respuesta al perfil H264 ofrecido y añade audio estéreo y bitrate inicial a las transmisiones.
                    match: /(setRemoteAnswer\(\i,\i,\i,\i\)\{let (\i)=this\.pc.{0,120}?\.setRemoteDescription\()(\i)\)/,
                    replace: "$1$self.transmisionesFixAnswer(this,$2,$3))"
                },
                {
                    match: /(addTransceiver\("audio",\{direction:"recvonly",sendEncodings:\[\{maxBitrate:)(.{0,60}?)\}\]/,
                    replace: "$1$self.transmisionesGetStreamAudioBitrate(this,$2)}]"
                },
                {
                    match: /(parameter:\i\.AUDIO_BITRATE,value:)(.{0,60}?)\}\]/,
                    replace: "$1$self.transmisionesGetStreamAudioBitrate(this,$2)}]"
                },
                {
                    // Códecs de vídeo ofrecidos al servidor de voz, en orden de preferencia.
                    match: /(?<=case"video":)\[[^\]]{0,40}?\]/,
                    replace: "$self.transmisionesGetVideoCodecs($&)",
                    predicate: () => moduloActivo() && isCordySettingTrue("transmisionesAv1")
                }
            ]
        },
        {
            // Generador de miniaturas de transmisiones.
            find: "ApplicationStreamPreviewUploadManager",
            predicate: quitarLimiteActivo,
            replacement: [
                {
                    // Silencia la copia de la transmisión para evitar picos de audio y fugas de srcObject.
                    match: /(\i)\.srcObject=(\i),\1\.play\(\)(?=.{0,50}?\.getContext\("2d"\))/,
                    replace: "$1.muted=true,$&"
                },
                {
                    match: /removeAttribute\("srcObject"\)(?<=(\i)\..+?)/,
                    replace: "pause(),$1.srcObject=null"
                }
            ]
        }
    ] : []),
    // FakeNitro: desbloquea las opciones de calidad Nitro y elimina requisitos de mejora.
    {
        find: "canUseCustomStickersEverywhere:",
        predicate: calidadNitroActiva,
        replacement: [
            {
                match: /canUseHighVideoUploadQuality:/,
                replace: "$&()=>true,_$&"
            },
            {
                match: /canStreamQuality:/,
                replace: "$&()=>true,_$&"
            }
        ]
    },
    {
        find: "#{intl::STREAM_FPS_OPTION}",
        predicate: calidadNitroActiva,
        replacement: {
            match: /guildPremiumTier:\i\.\i\.TIER_\d,?/g,
            replace: ""
        }
    }
];

export const transmisionesModule: CordyModule = {
    id: "transmisiones",
    name: "Transmisiones",
    description: "Quita el límite de bitrate en navegador y Vesktop, desbloquea la calidad Nitro de transmisión y elimina los requisitos de mejora para emitir en alta calidad.",
    settingKey: "enableTransmisiones",
    conflicts: [
        {
            plugin: "WebScreenShareFixes",
            severity: "warning",
            reason: "WebScreenShareFixes aplica los mismos parches WebRTC de bitrate, códecs, audio y miniaturas en navegador y Vesktop.",
            advice: "Mantén activo solo uno de los dos; si usas el plugin integrado, puedes dejar Transmisiones solo para la calidad Nitro."
        },
        {
            plugin: "FakeNitro",
            severity: "warning",
            reason: "FakeNitro también puede desbloquear la calidad Nitro de transmisión y eliminar los requisitos de mejora si su opción de calidad de transmisión está activa.",
            advice: "Mantén la mejora de transmisión en uno de los dos; si usas FakeNitro para emojis o pegatinas, desactiva su opción de calidad de transmisión."
        }
    ],
    start() {
        if (!quitarLimiteActivo()) return;
        void detectarCodificadores();
    },
    stop() {
        generacionDeteccion++;
        perfilesH264Hardware = [];
        tieneAv1Hardware = false;
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableTransmisiones"
                description="Transmisiones sin límites: quita el tope de 2500 kbps del cliente web y Vesktop, mejora el audio estéreo y el arranque de la imagen, prefiere H264 por hardware, evita picos de audio en las vistas previas y desbloquea las opciones de calidad reservadas a Nitro y a mejoras del servidor."
                authors="Kaitlyn y ThaUnknown (WebScreenShareFixes); Arjix, D3SOX, Ven, fawn, captain, Nuckyz, AutumnVN y sadan (FakeNitro)"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "Usa parches estáticos sobre Discord: al activar, desactivar o cambiar sus opciones con Discord abierto, recarga Discord para aplicar o retirar los cambios.",
                    soportaAjustesWebrtc
                        ? "El límite de bitrate y los ajustes WebRTC (audio estéreo, H264 por hardware y AV1 opcional) se aplican en Vencord Web y Vesktop."
                        : "En Discord de escritorio se desbloquean las opciones de calidad Nitro y se eliminan los requisitos de mejora; el límite de 2500 kbps y los ajustes WebRTC solo existen en Vencord Web y Vesktop.",
                    "El códec AV1 solo se ofrece cuando el equipo lo codifica por hardware; si se activa en otros equipos puede provocar transmisiones que se quedan cargando.",
                    "No cambia el límite de subida de archivos de Discord; esta mejora afecta solo a las transmisiones de voz y pantalla."
                ]}
            />
        );
    }
};
