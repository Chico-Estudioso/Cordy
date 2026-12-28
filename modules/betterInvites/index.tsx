/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterInvites de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: iamme y thororen.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import ErrorBoundary from "@components/ErrorBoundary";
import { InfoIcon } from "@components/Icons";
import { openUserProfile } from "@utils/discord";
import { classes } from "@utils/misc";
import type { Guild } from "@vencord/discord-types";
import { findByPropsLazy, findCssClassesLazy } from "@webpack";
import { Parser, Tooltip, UserStore } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const AvatarStyles = findCssClassesLazy("avatar", "zalgo", "clickable");
const GuildManager = findByPropsLazy("joinGuild");

interface InviteUser {
    id: string;
    avatar: string;
    global_name?: string;
    username: string;
}

function isActive() {
    return isCordySettingTrue("enableBetterInvites");
}

function lurk(id: string) {
    GuildManager.joinGuild(id, { lurker: true })
        .then(() => GuildManager.transitionToGuildSync(id))
        .catch(() => { });
}

export const betterInvitesPatches = [
    {
        find: "#{intl::xdCLeM::raw}",
        replacement: [
            {
                match: /profile:\i,disableGuildNameClick:!\i/,
                replace: "$&,invite:arguments[0].invite"
            }
        ]
    },
    {
        find: "isBannerVisible:!1})},",
        replacement: [
            {
                match: /children:(\i)\.name\}\)\}\)\}\)/,
                replace: "onClick:$self.betterInvitesLurkable($1),$&"
            },
            {
                match: /(profile:\i\}\))/,
                replace: "$1,$self.betterInvitesRenderTip({expires_at:arguments[0]?.invite?.expires_at})"
            },
            {
                match: /(?<=\]\}\),)(?=.{0,15}onlineCount:\i\.onlineCount)/,
                replace: "$self.betterInvitesRenderHeader({inviter:arguments[0]?.invite?.inviter,guildName:arguments[0]?.profile?.name}),"
            }
        ]
    }
];

export const betterInvitesRenderTip = ErrorBoundary.wrap(({ expires_at }: { expires_at?: string; }) => {
    if (!isActive() || !expires_at) return null;

    const unix = Math.round(new Date(expires_at).getTime() / 1000);
    const timestamp = <>{Parser.parse(`<t:${unix}:R>`)}</>;
    const tooltipText = <>Esta invitación {expires_at ? <>caduca {timestamp}</> : <>no caduca</>}</>;

    return (
        <Tooltip text={tooltipText}>
            {({ onMouseEnter, onMouseLeave }) => (
                <div
                    className="vc-bi-tooltip"
                    onMouseEnter={onMouseEnter}
                    onMouseLeave={onMouseLeave}
                >
                    <InfoIcon className="vc-bi-tooltip-icon" />
                </div>
            )}
        </Tooltip>
    );
}, { noop: true });

export const betterInvitesRenderHeader = ErrorBoundary.wrap(({ inviter, guildName }: { inviter?: InviteUser; guildName?: string; }) => {
    if (!isActive() || !inviter) return null;

    const userId = UserStore.getCurrentUser()?.id;
    const isSelf = userId === inviter.id;

    return (
        <div className="vc-bi-header-inner">
            <img
                alt=""
                className={classes(AvatarStyles.avatar, AvatarStyles.clickable) + " vc-bi-inviter-avatar"}
                onClick={() => openUserProfile(inviter.id)}
                src={inviter.avatar
                    ? `https://cdn.discordapp.com/avatars/${inviter.id}/${inviter.avatar}.webp?size=80`
                    : "/assets/1f0bfc0865d324c2587920a7d80c609b.png?size=128"}
            />
            <div className="vc-bi-header-text">
                {isSelf
                    ? `Enviaste una invitación para unirte a ${guildName ?? "este servidor"}`
                    : `${inviter.global_name || inviter.username} te invitó a ${guildName ?? "este servidor"}`}
            </div>
        </div>
    );
}, { noop: true });

export function betterInvitesLurkable(guild?: Guild): (() => void) | null {
    if (!isActive() || !guild) return null;
    const features = guild.features as unknown as { has?: (feature: string) => boolean; includes?: (feature: string) => boolean; };
    const discoverable = typeof features.has === "function"
        ? features.has("DISCOVERABLE")
        : typeof features.includes === "function" && features.includes("DISCOVERABLE");
    return discoverable ? () => lurk(guild.id) : null;
}

export const betterInvitesModule: CordyModule = {
    id: "betterInvites",
    name: "BetterInvites",
    description: "Muestra la caducidad y quién envió una invitación, permite abrir su perfil y explorar servidores descubribles antes de unirte.",
    settingKey: "enableBetterInvites",
    conflicts: [
        {
            plugin: "BetterInvites",
            severity: "danger",
            reason: "El plugin individual BetterInvites añade la misma información y acciones a las invitaciones.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    render() {
        return (
            <ModulePanel
                settingKey="enableBetterInvites"
                description="Invitaciones mejoradas: muestra cuándo caduca una invitación, el avatar y nombre de quien invita y permite entrar como observador en servidores descubribles."
                authors="iamme y thororen (Equicord)"
                license="GPL-3.0-or-later"
                notes={[
                    "Los parches se aplican al cargar Cordy, pero las funciones comprueban el estado del módulo en tiempo real.",
                    "Explorar un servidor como observador solo funciona si el servidor es descubrible; si Discord cambia el formato de las invitaciones, el parche puede necesitar ajustes."
                ]}
            />
        );
    }
};
