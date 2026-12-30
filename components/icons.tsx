/*
 * Cordy, una suite de add-ons para Vencord
 * Iconos vectoriales propios del panel de Cordy.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { ReactNode, SVGProps } from "react";

export type CordyIconName =
    | "quests"
    | "device"
    | "palette"
    | "mic"
    | "headphones"
    | "voiceChat"
    | "activity"
    | "follow"
    | "bell"
    | "tabs"
    | "keyboard"
    | "callBar"
    | "block"
    | "sidebar"
    | "volume"
    | "music"
    | "poll"
    | "unread"
    | "gauge"
    | "replyPing"
    | "findReply"
    | "invite"
    | "tooltip"
    | "fileExport"
    | "download"
    | "split"
    | "switcher"
    | "rejoin"
    | "phoneOff"
    | "eyeOff"
    | "archive"
    | "globe"
    | "target"
    | "markdown"
    | "broadcast"
    | "search"
    | "chevronLeft"
    | "chevronRight"
    | "chevronDown"
    | "close"
    | "alert"
    | "info"
    | "sliders"
    | "sparkles"
    | "shield"
    | "check";

const ICONS: Record<CordyIconName, () => ReactNode> = {
    quests: () => (
        <>
            <path d="M8 21h8" />
            <path d="M12 17v4" />
            <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
            <path d="M7 6H4a3 3 0 0 0 3 4" />
            <path d="M17 6h3a3 3 0 0 1-3 4" />
        </>
    ),
    device: () => (
        <>
            <rect x="3" y="4" width="13" height="10" rx="2" />
            <path d="M7 18h5" />
            <path d="M9.5 14v4" />
            <rect x="17" y="10" width="4" height="9" rx="1.2" />
            <path d="M18.5 16.5h1" />
        </>
    ),
    palette: () => (
        <>
            <path d="M12 3a9 9 0 1 0 0 18h1.4a2 2 0 0 0 1.5-3.3 1.8 1.8 0 0 1 1.4-3h1.7A2 2 0 0 0 20 12.7 9 9 0 0 0 12 3Z" />
            <circle cx="8" cy="10" r="1" fill="currentColor" stroke="none" />
            <circle cx="11" cy="7" r="1" fill="currentColor" stroke="none" />
            <circle cx="15" cy="8.5" r="1" fill="currentColor" stroke="none" />
            <circle cx="7.5" cy="14" r="1" fill="currentColor" stroke="none" />
        </>
    ),
    mic: () => (
        <>
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0" />
            <path d="M12 18v3" />
            <path d="M8 21h8" />
        </>
    ),
    headphones: () => (
        <>
            <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
            <rect x="3" y="13" width="4" height="6" rx="1.6" />
            <rect x="17" y="13" width="4" height="6" rx="1.6" />
            <path d="M7 19c1 1.2 2.8 2 5 2s4-.8 5-2" />
        </>
    ),
    voiceChat: () => (
        <>
            <circle cx="9" cy="8" r="3.4" />
            <path d="M2.8 20a6.2 6.2 0 0 1 12.4 0" />
            <path d="M16 5.2a3.4 3.4 0 0 1 0 5.6" />
            <path d="M18.5 19.5a5 5 0 0 0-2.2-3.6" />
        </>
    ),
    activity: () => <path d="M22 12h-4l-3 8.5L9 3.5 6 12H2" />,
    follow: () => (
        <>
            <path d="M12 21s6.5-5.4 6.5-11a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" />
            <circle cx="12" cy="10" r="2.3" />
        </>
    ),
    bell: () => (
        <>
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8.5-3 8.5h18S18 15 18 8Z" />
            <path d="M13.8 20a2 2 0 0 1-3.6 0" />
        </>
    ),
    tabs: () => (
        <>
            <rect x="3" y="5" width="18" height="14" rx="2.2" />
            <path d="M3 9h18" />
            <path d="M9 5v4" />
        </>
    ),
    keyboard: () => (
        <>
            <rect x="2.5" y="6" width="19" height="12" rx="2.4" />
            <path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M8 14h8" />
        </>
    ),
    callBar: () => (
        <>
            <rect x="3" y="15" width="18" height="5" rx="2.5" />
            <path d="M7 17.5h.01M11 17.5h2M17 17.5h.01" />
            <path d="M8 12a5 5 0 0 1 8 0" />
        </>
    ),
    block: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="m5.7 5.7 12.6 12.6" />
        </>
    ),
    sidebar: () => (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2.2" />
            <path d="M9 4v16" />
        </>
    ),
    volume: () => (
        <>
            <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 6a9 9 0 0 1 0 12" />
        </>
    ),
    music: () => (
        <>
            <path d="M9 18V5l11-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="17" cy="16" r="3" />
        </>
    ),
    poll: () => (
        <>
            <path d="M4 20V11" />
            <path d="M10 20V5" />
            <path d="M16 20v-7" />
            <path d="M22 20H2" />
        </>
    ),
    unread: () => (
        <>
            <path d="M21 12.5a8.5 8.5 0 0 1-12.2 7.5L4 21l1-4.3A8.5 8.5 0 1 1 21 12.5Z" />
            <path d="M9 12h6" />
            <path d="M9 9h4" />
        </>
    ),
    gauge: () => (
        <>
            <path d="M4.2 18a8.5 8.5 0 1 1 15.6 0" />
            <path d="m12 14 4-4" />
            <circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none" />
        </>
    ),
    replyPing: () => (
        <>
            <path d="m9 14-5-5 5-5" />
            <path d="M4 9h10a5 5 0 0 1 5 5v4" />
            <circle cx="19" cy="5" r="2.2" />
        </>
    ),
    findReply: () => (
        <>
            <path d="m9 13-4-4 4-4" />
            <path d="M5 9h7.5a5 5 0 0 1 4.8 6.4" />
            <circle cx="16" cy="16" r="3.2" />
            <path d="m18.4 18.4 2.6 2.6" />
        </>
    ),
    invite: () => (
        <>
            <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z" />
            <path d="M14 6v2M14 11v2M14 16v2" />
        </>
    ),
    tooltip: () => (
        <>
            <path d="M21 12a8 8 0 0 1-8 8H6l-3 2V10a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8v2Z" />
            <path d="M8.5 10h7M8.5 13.5h4.5" />
        </>
    ),
    fileExport: () => (
        <>
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8" />
            <path d="M14 3v5h5" />
            <path d="M14 21h7" />
            <path d="m18 15 3 3-3 3" />
            <path d="M8 12h5M8 16h3" />
        </>
    ),
    download: () => (
        <>
            <path d="M12 3v11" />
            <path d="m7.5 10 4.5 4.5 4.5-4.5" />
            <path d="M4 17.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5" />
        </>
    ),
    split: () => (
        <>
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M3 16v3a2 2 0 0 0 2 2h3" />
            <path d="M16 3h3a2 2 0 0 1 2 2v3" />
            <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            <path d="M8 12h8" />
        </>
    ),
    switcher: () => (
        <>
            <path d="m8 3-4 4 4 4" />
            <path d="M4 7h16" />
            <path d="m16 21 4-4-4-4" />
            <path d="M20 17H4" />
        </>
    ),
    rejoin: () => (
        <>
            <path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.7" />
            <path d="M20 3.5v5.2h-5.2" />
            <path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.3" />
            <path d="M4 20.5v-5.2h5.2" />
        </>
    ),
    phoneOff: () => (
        <>
            <path d="M10.7 13.3a11 11 0 0 0 5.2 4.5l2.1-2.1 3 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2h3l2 3-2.4 1.6" />
            <path d="m2 2 20 20" />
        </>
    ),
    eyeOff: () => (
        <>
            <path d="m3 3 18 18" />
            <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
            <path d="M9.9 4.4A10.4 10.4 0 0 1 12 4c6 0 10 8 10 8a18.4 18.4 0 0 1-3.2 4.4" />
            <path d="M6.2 6.2A18 18 0 0 0 2 12s4 8 10 8a9.8 9.8 0 0 0 4.2-.9" />
        </>
    ),
    archive: () => (
        <>
            <rect x="3" y="4" width="18" height="5" rx="1.5" />
            <path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" />
            <path d="M10 13h4" />
        </>
    ),
    globe: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18" />
            <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z" />
        </>
    ),
    target: () => (
        <>
            <circle cx="12" cy="12" r="8.5" />
            <circle cx="12" cy="12" r="4.5" />
            <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
        </>
    ),
    markdown: () => (
        <>
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
            <path d="M14 3v6h6" />
            <path d="M8 17v-5l2 2 2-2v5" />
            <path d="M16 13v4" />
            <path d="m14.5 15.5 1.5 1.5 1.5-1.5" />
        </>
    ),
    search: () => (
        <>
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 4.5 4.5" />
        </>
    ),
    chevronLeft: () => <path d="m14.5 6-6 6 6 6" />,
    chevronRight: () => <path d="m9.5 6 6 6-6 6" />,
    chevronDown: () => <path d="m6 9.5 6 6 6-6" />,
    close: () => (
        <>
            <path d="m6 6 12 12" />
            <path d="m18 6-12 12" />
        </>
    ),
    alert: () => (
        <>
            <path d="M10.3 4.2 2.7 17.4A2 2 0 0 0 4.4 20h15.2a2 2 0 0 0 1.7-2.6L13.7 4.2a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4" />
            <circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none" />
        </>
    ),
    info: () => (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5" />
            <circle cx="12" cy="7.7" r="1" fill="currentColor" stroke="none" />
        </>
    ),
    sliders: () => (
        <>
            <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
            <circle cx="15" cy="6" r="2" />
            <circle cx="9" cy="12" r="2" />
            <circle cx="17" cy="18" r="2" />
        </>
    ),
    sparkles: () => (
        <>
            <path d="M12 3.5 13.6 8l4.4 1.6-4.4 1.6L12 15.7l-1.6-4.5L6 9.6 10.4 8 12 3.5Z" />
            <path d="M19 14.5 19.7 17l2.3.8-2.3.8-.7 2.4-.7-2.4-2.3-.8 2.3-.8.7-2.5Z" />
            <path d="M5 2.5 5.5 4l1.5.5-1.5.5L5 6.5 4.5 5 3 4.5 4.5 4 5 2.5Z" />
        </>
    ),
    broadcast: () => (
        <>
            <rect x="3" y="4" width="18" height="13" rx="2" />
            <path d="M8 21h8" />
            <path d="M12 17v4" />
            <path d="M12 13V8" />
            <path d="m9.5 10.5 2.5-2.5 2.5 2.5" />
        </>
    ),
    shield: () => (
        <>
            <path d="M12 3 4.5 6v5.3c0 4.5 3.1 8.3 7.5 9.7 4.4-1.4 7.5-5.2 7.5-9.7V6L12 3Z" />
            <path d="m9 12 2.1 2.1L15.2 10" />
        </>
    ),
    check: () => <path d="m5 12.5 4.5 4.5L19 7.5" />
};

export interface CordyIconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
    name: CordyIconName;
    size?: number;
}

export function CordyIcon({ name, size = 20, className, ...props }: CordyIconProps) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className ? `cordy-svg ${className}` : "cordy-svg"}
            {...props}
        >
            {ICONS[name]()}
        </svg>
    );
}

export function CordyLogo({ size = 48 }: { size?: number; }) {
    return (
        <div className="cordy-logo" style={{ width: size, height: size }} aria-hidden="true">
            <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none">
                <path
                    d="M12 20.4S4 15.5 4 9.6A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8 2.8c0 5.9-8 10.8-8 10.8Z"
                    fill="currentColor"
                />
                <path
                    d="M18.7 3.2 19.5 5.7l2.5.8-2.5.8-.8 2.5-.8-2.5-2.5-.8 2.5-.8.8-2.5Z"
                    fill="currentColor"
                    opacity="0.85"
                />
            </svg>
        </div>
    );
}
