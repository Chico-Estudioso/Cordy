/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { AuthenticationStore, PresenceStore, UserStore, useStateFromStores } from "@webpack/common";
import { findStoreLazy } from "@webpack";

import { settings } from "../../../settings";

interface SessionInfo {
    status: string;
    active?: boolean;
    clientInfo?: {
        os?: string;
        client?: string;
    };
}

interface SessionsStoreLike {
    getSessions(): Record<string, SessionInfo>;
}

let sessionsStore: SessionsStoreLike | null | undefined;

function getSessionsStore(): SessionsStoreLike | null {
    if (sessionsStore !== undefined) return sessionsStore;
    try {
        sessionsStore = findStoreLazy("SessionsStore") as SessionsStoreLike;
    } catch {
        sessionsStore = null;
    }
    return sessionsStore;
}

const PLATFORM_LABELS: Record<string, { short: string; long: string; path: string; }> = {
    desktop: {
        short: "PC",
        long: "Ordenador (app de escritorio)",
        path: "M4 2.5c-1.103 0-2 .897-2 2v11c0 1.104.897 2 2 2h7v2H7v2h10v-2h-4v-2h7c1.103 0 2-.896 2-2v-11c0-1.103-.897-2-2-2H4Zm16 2v9H4v-9h16Z"
    },
    web: {
        short: "Web",
        long: "Navegador web",
        path: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93Zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39Z"
    },
    mobile: {
        short: "Móvil",
        long: "Móvil",
        path: "M7 1.5C5.34 1.5 4 2.84 4 4.5v15A3 3 0 0 0 7 22.5h10a3 3 0 0 0 3-3v-15a3 3 0 0 0-3-3H7Zm0 2h10c.56 0 1 .44 1 1v12H6v-12c0-.56.44-1 1-1Zm4 14.25a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm-4-2.25h10v1H7v-1Z"
    },
    embedded: {
        short: "Consola",
        long: "Consola o juego integrado",
        path: "M3.06 20.4q-1.53 0-2.37-1.065T.06 16.74l1.26-9q.27-1.8 1.605-2.97T6.06 3.6h11.88q1.8 0 3.135 1.17t1.605 2.97l1.26 9q.21 1.53-.63 2.595T20.94 20.4q-.63 0-1.17-.225T18.78 19.5l-2.7-2.7H7.92l-2.7 2.7q-.45.45-.99.675t-1.17.225Zm14.94-7.2q.51 0 .855-.345T19.2 12q0-.51-.345-.855T18 10.8q-.51 0-.855.345T16.8 12q0 .51.345.855T18 13.2Zm-2.4-3.6q.51 0 .855-.345T16.8 8.4q0-.51-.345-.855T15.6 7.2q-.51 0-.855.345T14.4 8.4q0 .51.345.855T15.6 9.6ZM6.9 13.2h1.8v-2.1h2.1v-1.8h-2.1v-2.1h-1.8v2.1h-2.1v1.8h2.1v2.1Z"
    },
    vr: {
        short: "VR",
        long: "Realidad virtual",
        path: "M8.46 8.64a1 1 0 0 1 1 1c0 .44-.3.8-.72.92l-.11.07c-.08.06-.2.19-.2.41a.99.99 0 0 1-.98.86h-.06a1 1 0 0 1-.94-1.05l.02-.32c.05-1.06.92-1.9 1.99-1.9ZM15.55 5a5.5 5.5 0 0 1 5.15 3.67h.3a2 2 0 0 1 2 2v3.18a2 2 0 0 1-2 1.99h-.2A4.54 4.54 0 0 1 16.55 19a4.45 4.45 0 0 1-3.6-1.83 1.2 1.2 0 0 0-1.9 0 4.44 4.44 0 0 1-3.9 1.82 4.54 4.54 0 0 1-3.94-3.15H3a2 2 0 0 1-2-2v-3.18c0-1.1.9-1.99 2-1.99h.3A5.5 5.5 0 0 1 8.46 5h7.09Z"
    }
};

function getPlatformInfo(platform: string) {
    return PLATFORM_LABELS[platform] ?? {
        short: platform,
        long: platform,
        path: PLATFORM_LABELS.desktop.path
    };
}

function getOwnStatusMap(userId: string): Record<string, string> {
    try {
        const store = getSessionsStore();
        const sessions = store?.getSessions?.();
        if (sessions && typeof sessions === "object") {
            const result: Record<string, string> = {};
            for (const session of Object.values(sessions)) {
                const client = session?.clientInfo?.client;
                if (!client || client === "unknown") continue;
                const current = result[client];
                const status = session.status ?? "offline";
                if (!current || status === "online") result[client] = status;
            }
            if (Object.keys(result).length > 0) return result;
        }
    } catch { }

    try {
        return PresenceStore.getClientStatus(userId) ?? {};
    } catch {
        return {};
    }
}

function DeviceIcon({ platform, label }: { platform: string; label: string; }) {
    const info = getPlatformInfo(platform);
    return (
        <svg
            width={14}
            height={14}
            viewBox="0 0 24 24"
            fill="currentColor"
            role="img"
            aria-label={label}
            style={{ display: "block", flex: "0 0 auto" }}
        >
            <title>{label}</title>
            <path d={info.path} />
        </svg>
    );
}

function DeviceBadges({ statusMap }: { statusMap: Record<string, string>; }) {
    const currentSettings = settings.use(["deviceIndicatorStyle"]);
    const style = typeof currentSettings.deviceIndicatorStyle === "string"
        ? currentSettings.deviceIndicatorStyle
        : "icon";

    const platforms = Object.keys(statusMap).filter(platform => platform && platform !== "offline");
    if (platforms.length === 0) return null;

    return (
        <span
            className="cordy-device-indicator"
            style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                marginLeft: 6,
                color: "var(--text-muted)",
                fontSize: 11,
                lineHeight: 1,
                verticalAlign: "middle"
            }}
        >
            {platforms.map(platform => {
                const info = getPlatformInfo(platform);
                const text = style === "text" || style === "both" ? info.short : null;
                return (
                    <span
                        key={platform}
                        title={`Dispositivo actual: ${info.long}`}
                        aria-label={`Dispositivo actual: ${info.long}`}
                        style={{ display: "inline-flex", alignItems: "center", gap: 2 }}
                    >
                        {style !== "text" && <DeviceIcon platform={platform} label={info.long} />}
                        {text && <span>{text}</span>}
                    </span>
                );
            })}
        </span>
    );
}

function SelfDeviceBadges({ userId }: { userId: string; }) {
    const statusMap = useStateFromStores(
        [PresenceStore],
        () => getOwnStatusMap(userId),
        [userId],
        (left, right) => JSON.stringify(left) === JSON.stringify(right)
    ) as Record<string, string>;
    return <DeviceBadges statusMap={statusMap} />;
}

function OtherDeviceBadges({ userId }: { userId: string; }) {
    const statusMap = useStateFromStores(
        [PresenceStore],
        () => PresenceStore.getClientStatus(userId) ?? {},
        [userId],
        (left, right) => JSON.stringify(left) === JSON.stringify(right)
    ) as Record<string, string>;
    return <DeviceBadges statusMap={statusMap} />;
}

export default function DeviceIndicator({ userId }: { userId?: string; }) {
    if (!userId) return null;

    let user: any;
    try {
        user = UserStore.getUser(userId);
    } catch {
        return null;
    }
    if (!user || user.bot) return null;

    let ownId: string | null = null;
    try {
        ownId = AuthenticationStore.getId();
    } catch { }

    if (ownId && userId === ownId) return <SelfDeviceBadges userId={userId} />;
    return <OtherDeviceBadges userId={userId} />;
}
