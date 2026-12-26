/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en AntiRickroll de Nandak070 (MIT).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import { addMessageAccessory, removeMessageAccessory } from "@api/MessageAccessories";
import ErrorBoundary from "@components/ErrorBoundary";
import { Text } from "@components/Text";
import type { Message } from "@vencord/discord-types";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import { knownHosts } from "./knownHosts";
import { knownVideoIds } from "./knownVideoIDs";

const settings = createCordySettings({
    customLinks: "customLinks",
    customVideoIds: "customVideoIds"
});

const ACCESSORY_ID = "cordy-anti-rickroll";

function customRules() {
    return {
        links: (settings.store.customLinks ?? "").split(",").map(s => s.trim()).filter(Boolean),
        videoIds: (settings.store.customVideoIds ?? "").split(",").map(s => s.trim()).filter(Boolean)
    };
}

function isPotentialRickroll(url: string): boolean {
    try {
        const parsedUrl = new URL(url);
        const hostname = parsedUrl.hostname.replace("www.", "");
        const { links, videoIds } = customRules();

        if (links.some(link => parsedUrl.href.includes(link))) return true;

        if (hostname === "youtube.com" || hostname === "youtu.be") {
            let videoID = "";
            if (hostname === "youtube.com") {
                videoID = parsedUrl.searchParams.get("v") || parsedUrl.searchParams.get("V") || "";
            } else {
                videoID = parsedUrl.pathname.slice(1);
            }
            if ([...knownVideoIds, ...videoIds].includes(videoID)) return true;
        }

        if (knownHosts.includes(hostname)) return true;
    } catch {
        // URL no válida: se ignora.
    }
    return false;
}

function extractUrls(content: string): string[] {
    const urls: string[] = [];
    const markdownLinkRegex = /\[.*?\]\((<)?(https?:\/\/[^\s>]+)(>)?\)/g;
    const urlRegex = /https?:\/\/[^\s<]+/g;
    const maskedUrlRegex = /<(https?:\/\/[^\s>]+)>/g;

    let match: RegExpExecArray | null;
    while ((match = markdownLinkRegex.exec(content)) !== null) urls.push(match[2]);
    while ((match = urlRegex.exec(content)) !== null) urls.push(match[0]);
    while ((match = maskedUrlRegex.exec(content)) !== null) urls.push(match[1]);
    return urls;
}

function isCustomRickroll(url: string): boolean {
    try {
        const parsedUrl = new URL(url);
        const { links, videoIds } = customRules();
        if (links.some(link => parsedUrl.href.includes(link))) return true;

        const hostname = parsedUrl.hostname.replace("www.", "");
        if (hostname === "youtube.com" || hostname === "youtu.be") {
            const videoID = hostname === "youtube.com"
                ? (parsedUrl.searchParams.get("v") || "")
                : parsedUrl.pathname.slice(1);
            if (videoIds.includes(videoID)) return true;
        }
    } catch {
        // URL no válida: se ignora.
    }
    return false;
}

function RickrollWarningAccessory({ message }: { message: Message; }) {
    if (!isCordySettingTrue("enableAntiRickroll")) return null;
    const urls = extractUrls(message.content ?? "");
    if (urls.length === 0) return null;

    for (const url of urls) {
        const isCustom = isCustomRickroll(url);
        if (isPotentialRickroll(url) || isCustom) {
            return (
                <ErrorBoundary>
                    <RickrollWarning isCustom={isCustom} />
                </ErrorBoundary>
            );
        }
    }

    return null;
}

function RickrollWarning({ isCustom }: { isCustom: boolean; }) {
    return (
        <div>
            <Text size="xs" weight="semibold" defaultColor={false} style={{ color: "var(--text-danger)" }}>
                ⚠️ Este enlace {isCustom
                    ? "coincide con uno de tus filtros de Rickroll."
                    : "es un Rickroll conocido."}
            </Text>
        </div>
    );
}

export function startAntiRickroll() {
    addMessageAccessory(
        ACCESSORY_ID,
        (props: Record<string, any>) => <RickrollWarningAccessory message={props.message as Message} />,
        4
    );
}

export function stopAntiRickroll() {
    removeMessageAccessory(ACCESSORY_ID);
}

export const antiRickrollModule: CordyModule = {
    id: "antiRickroll",
    name: "AntiRickroll",
    description: "Muestra un aviso en los mensajes que contienen enlaces de Rickroll conocidos, enmascarados o añadidos por ti.",
    settingKey: "enableAntiRickroll",
    conflicts: [
        {
            plugin: "AntiRickroll",
            severity: "danger",
            reason: "El plugin individual AntiRickroll añade el mismo accesorio de aviso a los mensajes.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        startAntiRickroll();
    },
    stop() {
        stopAntiRickroll();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableAntiRickroll"
                description="Aviso de Rickroll: analiza los enlaces de cada mensaje y muestra una advertencia visible si coincide con algún Rickroll conocido o personalizado."
                authors="Nandak070 (lista de hosts y vídeos: proyecto original y colaboradores)"
                license="MIT (con componentes GPL-3.0-or-later de sus fuentes)"
                notes={[
                    "Los avisos son solo informativos: el módulo no bloquea, oculta ni modifica los mensajes ni los enlaces.",
                    "Puedes añadir enlaces y vídeos de YouTube personalizados separados por comas en los ajustes de Cordy.",
                    "El módulo se activa desactivado por defecto."
                ]}
            />
        );
    }
};
