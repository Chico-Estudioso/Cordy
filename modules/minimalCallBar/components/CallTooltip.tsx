/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MinimalCallBar de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { openUserProfile } from "@utils/discord";
import { React, UserStore } from "@webpack/common";

import { settings } from "../index";
import { getSortedVoiceStates } from "../voiceParticipants";
import { openVoiceUserContextMenu } from "./UserContextMenu";

function formatDuration(ms: number): string {
    const s = Math.floor(ms / 1000) % 60;
    const m = Math.floor(ms / 60000) % 60;
    const h = Math.floor(ms / 3600000);
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
}

export interface CallTooltipProps {
    channelId: string;
    channelName: string;
    callStartedAt: number;
    position: "above" | "below";
    anchorRect: DOMRect;
    /** Se llama mientras un menú contextual abierto desde la información sobre herramientas está visible, para que la barra lo mantenga a la vista. */
    onMenuOpenChange?: (open: boolean) => void;
    /** Cierra la información sobre herramientas (p. ej., tras abrir un modal de perfil encima). */
    onDismiss?: () => void;
}

export function CallTooltip({ channelId, channelName, callStartedAt, position, anchorRect, onMenuOpenChange, onDismiss }: CallTooltipProps) {
    const [now, setNow] = React.useState(Date.now());

    React.useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, []);

    const participants = getSortedVoiceStates(channelId);

    const style: React.CSSProperties = {
        position: "fixed",
        left: anchorRect.left,
        zIndex: 1001,
    };
    if (position === "above") {
        style.bottom = window.innerHeight - anchorRect.top + 4;
    } else {
        style.top = anchorRect.bottom + 4;
    }

    return (
        <div
            className={`vc-minimalCallBar-tooltip vc-minimalCallBar-tooltip-${position}`}
            style={style}
            onClick={e => e.stopPropagation()}
        >
            {settings.store.tooltipChannel && (
                <div className="vc-minimalCallBar-tooltipHeader">{channelName}</div>
            )}
            {settings.store.tooltipDuration && (
                <div className="vc-minimalCallBar-tooltipDuration">
                    {formatDuration(now - callStartedAt)}
                </div>
            )}
            {settings.store.tooltipUsers && participants.map(vs => {
                let user: any;
                try { user = UserStore.getUser(vs.userId); } catch { return null; }
                if (!user) return null;

                let statusText = "";
                if (vs.selfStream) statusText = "Compartiendo pantalla";
                else if (vs.selfVideo) statusText = "Vídeo";
                else if (vs.selfDeaf || vs.deaf) statusText = "Ensordecido";
                else if (vs.selfMute || vs.mute) statusText = "Silenciado";

                return (
                    <div
                        key={vs.userId}
                        className="vc-minimalCallBar-tooltipUser"
                        onClick={() => { onDismiss?.(); openUserProfile(vs.userId); }}
                        onContextMenu={e => {
                            onMenuOpenChange?.(true);
                            openVoiceUserContextMenu(e, vs.userId, () => onMenuOpenChange?.(false));
                        }}
                        title="Clic para ver el perfil — clic derecho para volumen y silencio"
                    >
                        <img
                            className="vc-minimalCallBar-tooltipUserAvatar"
                            src={user.getAvatarURL(undefined, 32)}
                            alt=""
                        />
                        <span className="vc-minimalCallBar-tooltipUserName">
                            {user.globalName ?? user.username}
                        </span>
                        {statusText && (
                            <span className="vc-minimalCallBar-tooltipUserStatus">{statusText}</span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
