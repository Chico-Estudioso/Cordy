/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FakeDeafen de Nandak070 (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { useForceUpdater } from "@utils/react";
import { findByPropsLazy, findComponentByCodeLazy } from "@webpack";
import { ChannelStore, MediaEngineStore, SelectedChannelStore, useEffect } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue, useCordyModuleActive } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import Settings from "./settings";

const Button = findComponentByCodeLazy(".GREEN,positionKeyStemOverride:");
const GatewayConnectionStore = findByPropsLazy("getSocket");

// código de operación 4 = voiceStateUpdate
const VOICE_STATE_UPDATE = 4;

let enabled = false;
const listeners = new Set<() => void>();
// objetos cuyo send reemplazamos, asignados al send original
const hooked = new Map<any, (...args: any[]) => any>();

function isActive() {
    return isCordySettingTrue("enableFakeDeafen");
}

function hookedSend(this: any, op: number, data: any, ...args: any[]) {
    if (op === VOICE_STATE_UPDATE && enabled && isActive() && data) {
        // copiar en lugar de mutar; Discord puede reutilizar este objeto para su propio estado de voz local
        data = { ...data };
        if (Settings.store.fakeMute) data.self_mute = true;
        if (Settings.store.fakeDeafen) data.self_deaf = true;
    }
    const original = hooked.get(this) ?? hooked.get(Object.getPrototypeOf(this));
    return original!.apply(this, [op, data, ...args]);
}

// engancha send en quien sea su propietario (el prototipo de la clase o la instancia si send es una propiedad propia),
// así el enganche sobrevive a reconexiones y funciona aunque el socket no existiera al iniciar el plugin
function ensureHooked() {
    const socket = GatewayConnectionStore.getSocket?.();
    if (!socket) {
        console.error("[FakeDeafen] no se encontró el socket");
        return null;
    }

    const owner = Object.hasOwn(socket, "send") ? socket : Object.getPrototypeOf(socket);
    if (owner.send !== hookedSend) {
        hooked.set(owner, owner.send);
        owner.send = hookedSend;
    }
    return socket;
}

function unhookAll() {
    for (const [owner, original] of hooked) owner.send = original;
    hooked.clear();
}

function refreshVoiceState() {
    const socket = ensureHooked();
    const channelId = SelectedChannelStore.getVoiceChannelId();
    if (!socket || !channelId) return;

    try {
        // el send enganchado aplica el silencio/sordera simulados sobre el estado real
        socket.send(VOICE_STATE_UPDATE, {
            guild_id: ChannelStore.getChannel(channelId)?.guild_id ?? null,
            channel_id: channelId,
            self_mute: MediaEngineStore.isSelfMute(),
            self_deaf: MediaEngineStore.isSelfDeaf(),
            self_video: MediaEngineStore.isVideoEnabled(),
            flags: 0
        });
    } catch (error) {
        console.error("[FakeDeafen] no se pudo actualizar el estado de voz:", error);
    }
}

function FakeDeafenIcon() {
    const iconColor = enabled ? "#ed4245" : "currentColor";

    return (
        <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
            <rect x="6" y="8" width="20" height="4" rx="2" fill={iconColor} />
            <rect x="11" y="3" width="10" height="8" rx="3" fill={iconColor} />
            {enabled ? (
                <>
                    <line x1="7" y1="18" x2="13" y2="24" stroke={iconColor} strokeWidth="2" />
                    <line x1="13" y1="18" x2="7" y2="24" stroke={iconColor} strokeWidth="2" />
                    <line x1="19" y1="18" x2="25" y2="24" stroke={iconColor} strokeWidth="2" />
                    <line x1="25" y1="18" x2="19" y2="24" stroke={iconColor} strokeWidth="2" />
                    <path d="M14 23c1-1 3-1 4 0" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
                </>
            ) : (
                <>
                    <circle cx="10" cy="21" r="4" stroke={iconColor} strokeWidth="2" fill="none" />
                    <circle cx="22" cy="21" r="4" stroke={iconColor} strokeWidth="2" fill="none" />
                    <path d="M14 21c1 1 3 1 4 0" stroke={iconColor} strokeWidth="2" strokeLinecap="round" />
                </>
            )}
        </svg>
    );
}

function toggleEnabled() {
    if (!isActive()) return;
    enabled = !enabled;
    refreshVoiceState();
    listeners.forEach(l => l());
}

function handleKeyDown(event: KeyboardEvent) {
    if (!isActive()) return;
    if (Settings.store.enableKeybind && event.ctrlKey && event.shiftKey && event.code === "KeyQ") {
        event.preventDefault();
        toggleEnabled();
    }
}

function FakeDeafenButton(props: { nameplate?: any; }) {
    const active = useCordyModuleActive("enableFakeDeafen");
    const showButton = Settings.use(["showButton"]).showButton;
    const forceUpdate = useForceUpdater();
    useEffect(() => {
        listeners.add(forceUpdate);
        return () => void listeners.delete(forceUpdate);
    }, []);

    if (!active || !showButton) return null;

    return (
        <Button
            tooltipText={enabled ? "Desactivar sordera simulada" : "Activar sordera simulada"}
            icon={FakeDeafenIcon}
            role="switch"
            ariaChecked={enabled}
            redGlow={enabled}
            plated={props?.nameplate != null}
            onClick={toggleEnabled}
        />
    );
}

export const fakeDeafenButton = ErrorBoundary.wrap(FakeDeafenButton, { noop: true });

export const fakeDeafenPatches = [
    {
        find: "#{intl::USER_PROFILE_ACCOUNT_POPOUT_BUTTON_A11Y_LABEL}",
        replacement: {
            match: /children:\[(?=[^}]*accountContainerRef)/,
            replace: "children:[$self.fakeDeafenButton(arguments[0]),"
        }
    }
];

export function startFakeDeafen() {
    enabled = false;
    ensureHooked();
    window.addEventListener("keydown", handleKeyDown);
}

export function stopFakeDeafen() {
    if (enabled) {
        enabled = false;
        refreshVoiceState();
    }
    unhookAll();
    window.removeEventListener("keydown", handleKeyDown);
    listeners.forEach(l => l());
}

export const fakeDeafenModule: CordyModule = {
    id: "fakeDeafen",
    name: "FakeDeafen",
    description: "Aparenta estar sordo o silenciado ante los demás sin dejar de oír realmente, con botón en la cuenta y atajo opcional.",
    settingKey: "enableFakeDeafen",
    conflicts: [
        {
            plugin: "FakeDeafen",
            severity: "danger",
            reason: "El plugin individual FakeDeafen engancha el mismo envío de estado de voz y añade el mismo botón.",
            advice: "Mantén activo solo uno de los dos."
        },
        {
            plugin: "FakeMute",
            severity: "warning",
            reason: "FakeMute también simula estados de voz falsos y puede solaparse al cambiar silencio o sordera.",
            advice: "Si usas FakeDeafen, desactiva FakeMute o limita su alcance."
        }
    ],
    start() {
        startFakeDeafen();
    },
    stop() {
        stopFakeDeafen();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableFakeDeafen"
                description="Sordera y silencio simulados: los demás te ven sordo o silenciado, pero sigues oyendo y hablando con normalidad."
                authors="Nandak070"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "El botón se añade al panel de cuenta mediante un parche estático; si activas o desactivas el módulo con Discord abierto, recarga Discord para aplicar o retirar el parche.",
                    "Usa un estado de voz simulado; respeta las normas del servidor y no lo uses para eludir moderación o permisos.",
                    "Puedes configurar qué estados simular, mostrar el botón y el atajo Ctrl+Mayús+Q en Ajustes → Vencord → Plugins → Cordy."
                ]}
            />
        );
    }
};
