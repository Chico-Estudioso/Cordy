/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en FollowUser de Nandak070 (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import { addContextMenuPatch, NavContextMenuPatchCallback, removeContextMenuPatch } from "@api/ContextMenu";
import ErrorBoundary from "@components/ErrorBoundary";
import { classes } from "@utils/misc";
import type { Channel, User } from "@vencord/discord-types";
import { findByPropsLazy, findComponentByCodeLazy, findStoreLazy } from "@webpack";
import {
    ChannelStore,
    FluxDispatcher,
    Menu,
    PermissionsBits,
    PermissionStore,
    SelectedChannelStore,
    showToast,
    useEffect,
    UserStore,
    useState
} from "@webpack/common";
import { type PropsWithChildren, type SVGProps } from "react";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue, useCordyModuleActive } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_TOP:", '"aria-haspopup":');

interface BaseIconProps extends IconProps {
    viewBox: string;
}

interface IconProps extends SVGProps<SVGSVGElement> {
    className?: string;
    height?: string | number;
    width?: string | number;
}

function Icon({
    height = 24,
    width = 24,
    className,
    children,
    viewBox,
    ...svgProps
}: PropsWithChildren<BaseIconProps>) {
    return (
        <svg
            className={classes(className, "vc-icon")}
            role="img"
            width={width}
            height={height}
            viewBox={viewBox}
            {...svgProps}
        >
            {children}
        </svg>
    );
}

function FollowIcon(props: IconProps) {
    return (
        <Icon
            {...props}
            className={classes(props.className, "vc-follow-icon")}
            viewBox="0 -960 960 960"
        >
            <path
                fill="currentColor"
                d="m480-120-58-52q-101-91-167-157T150-447.5Q111-500 95.5-544T80-634q0-94 63-157t157-63q52 0 99 22t81 62q34-40 81-62t99-22q94 0 157 63t63 157q0 46-15.5 90T810-447.5Q771-395 705-329T538-172l-58 52Zm0-108q96-86 158-147.5t98-107q36-45.5 50-81t14-70.5q0-60-40-100t-100-40q-47 0-87 26.5T518-680h-76q-15-41-55-67.5T300-774q-60 0-100 40t-40 100q0 35 14 70.5t50 81q36 45.5 98 107T480-228Zm0-273Z"
            />
        </Icon>
    );
}

function UnfollowIcon(props: IconProps) {
    return (
        <Icon
            {...props}
            className={classes(props.className, "vc-unfollow-icon")}
            viewBox="0 -960 960 960"
        >
            <path
                fill="currentColor"
                d="m480-120-58-52q-101-91-167-157T150-447.5Q111-500 95.5-544T80-634q0-94 63-157t157-63q52 0 99 22t81 62q34-40 81-62t99-22q94 0 157 63t63 157q0 46-15.5 90T810-447.5Q771-395 705-329T538-172l-58 52Z"
            />
        </Icon>
    );
}

interface VoiceState {
    userId: string;
    channelId?: string;
    oldChannelId?: string;
    deaf: boolean;
    mute: boolean;
    selfDeaf: boolean;
    selfMute: boolean;
    selfStream: boolean;
    selfVideo: boolean;
    sessionId: string;
    suppress: boolean;
    requestToSpeakTimestamp: string | null;
}

export const settings = createCordySettings({
    executeOnFollow: "executeOnFollow",
    onlyManualTrigger: "onlyManualTrigger",
    followLeave: "followLeave",
    autoMoveBack: "autoMoveBack",
    followUserId: "followUserId",
    channelFull: "channelFull"
});

const ChannelActions: {
    disconnect: () => void;
    selectVoiceChannel: (channelId: string) => void;
} = findByPropsLazy("disconnect", "selectVoiceChannel");

const VoiceStateStore: VoiceStateStore = findStoreLazy("VoiceStateStore");
const CONNECT = 1n << 20n;

interface VoiceStateStore {
    getAllVoiceStates(): VoiceStateEntry;
    getVoiceStatesForChannel(channelId: string): VoiceStateMember;
}

interface VoiceStateEntry {
    [guildIdOrMe: string]: VoiceStateMember;
}

interface VoiceStateMember {
    [userId: string]: VoiceState;
}

function isActive() {
    return isCordySettingTrue("enableFollowUser");
}

function getChannelId(userId: string) {
    if (!userId) return null;
    try {
        const states = VoiceStateStore.getAllVoiceStates();
        for (const users of Object.values(states)) {
            if (users[userId]) return users[userId].channelId ?? null;
        }
    } catch { }
    return null;
}

function triggerFollow(userChannelId: string | null = getChannelId(settings.store.followUserId)) {
    if (!isActive()) return;
    if (settings.store.followUserId) {
        const myChanId = SelectedChannelStore.getVoiceChannelId();
        if (userChannelId) {
            if (userChannelId !== myChanId) {
                const channel = ChannelStore.getChannel(userChannelId);
                const voiceStates = VoiceStateStore.getVoiceStatesForChannel(userChannelId);
                const memberCount = voiceStates ? Object.keys(voiceStates).length : null;
                if (channel.type === 1 || PermissionStore.can(CONNECT, channel)) {
                    if (channel.userLimit !== 0 && memberCount !== null && memberCount >= channel.userLimit && !PermissionStore.can(PermissionsBits.MOVE_MEMBERS, channel)) {
                        showToast({ text: "El canal está lleno", variant: "critical" });
                        return;
                    }
                    ChannelActions.selectVoiceChannel(userChannelId);
                    showToast({ text: "Te has movido al canal de voz del usuario seguido", variant: "success" });
                } else {
                    showToast({ text: "No tienes permisos para entrar en el canal de voz", variant: "critical" });
                }
            } else {
                showToast({ text: "Ya estás en el mismo canal", variant: "critical" });
            }
        } else if (myChanId) {
            if (settings.store.followLeave) {
                ChannelActions.disconnect();
                showToast({ text: "El usuario seguido se ha ido; te has desconectado", variant: "success" });
            } else {
                showToast({ text: "El usuario seguido se ha ido, pero no sigues su desconexión", variant: "critical" });
            }
        } else {
            showToast({ text: "El usuario seguido no está en un canal de voz", variant: "critical" });
        }
    }
}

function toggleFollow(userId: string) {
    if (!isActive()) return;
    if (settings.store.followUserId === userId) {
        settings.store.followUserId = "";
    } else {
        settings.store.followUserId = userId;
        if (settings.store.executeOnFollow) triggerFollow();
    }
}

interface UserContextProps {
    channel: Channel;
    guildId?: string;
    user: User;
}

const UserContext: NavContextMenuPatchCallback = (children, { user }: UserContextProps) => {
    if (!isActive() || !user || user.id === UserStore.getCurrentUser().id) return;
    const isFollowed = settings.store.followUserId === user.id;
    const label = isFollowed ? "Dejar de seguir" : "Seguir usuario";
    const icon = isFollowed ? UnfollowIcon : FollowIcon;

    children.splice(-1, 0, (
        <Menu.MenuGroup>
            <Menu.MenuItem
                id="follow-user"
                label={label}
                action={() => toggleFollow(user.id)}
                icon={icon}
            />
        </Menu.MenuGroup>
    ));
};

function FollowIndicator() {
    const active = useCordyModuleActive("enableFollowUser");
    const { followUserId } = settings.use(["followUserId"]);
    const [followUsername, setFollowUsername] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (!active || !followUserId) {
            setFollowUsername(undefined);
            return;
        }

        const updateUserName = () => {
            const user = UserStore.getUser(followUserId);
            if (!user) {
                const timer = setTimeout(updateUserName, 100);
                return () => clearTimeout(timer);
            }
            setFollowUsername(user.username);
        };

        return updateUserName();
    }, [active, followUserId]);

    if (!active || !followUserId) return null;

    return <HeaderBarIcon
        tooltip={`Siguiendo a ${followUsername ?? followUserId} (clic para ir manualmente, clic derecho para dejar de seguir)`}
        icon={UnfollowIcon}
        onClick={() => triggerFollow()}
        onContextMenu={() => {
            settings.store.followUserId = "";
        }}
    />;
}

export function followUserAddIcon(e: { toolbar: React.ReactNode[] | React.ReactNode; }) {
    if (!isActive()) return;
    if (Array.isArray(e.toolbar)) {
        e.toolbar.unshift(
            <ErrorBoundary noop={true} key="follow-indicator">
                <FollowIndicator />
            </ErrorBoundary>
        );
    } else {
        e.toolbar = [
            <ErrorBoundary noop={true} key="follow-indicator">
                <FollowIndicator />
            </ErrorBoundary>,
            e.toolbar,
        ];
    }
}

function onVoiceStateUpdates({ voiceStates }: { voiceStates: VoiceState[]; }) {
    if (!isActive()) return;
    if (settings.store.onlyManualTrigger || !settings.store.followUserId) return;
    for (const { userId, channelId, oldChannelId } of voiceStates) {
        if (channelId !== oldChannelId) {
            const isMe = userId === UserStore.getCurrentUser().id;
            if (settings.store.autoMoveBack && isMe && channelId && oldChannelId) {
                triggerFollow();
                continue;
            }

            if (settings.store.channelFull && !isMe && !channelId && oldChannelId && oldChannelId !== SelectedChannelStore.getVoiceChannelId()) {
                const channel = ChannelStore.getChannel(oldChannelId);
                const channelVoiceStates = VoiceStateStore.getVoiceStatesForChannel(oldChannelId);
                const memberCount = channelVoiceStates ? Object.keys(channelVoiceStates).length : null;
                if (channel.userLimit !== 0 && memberCount !== null && memberCount === (channel.userLimit - 1) && !PermissionStore.can(PermissionsBits.MOVE_MEMBERS, channel)) {
                    const users = Object.values(channelVoiceStates).map(x => x.userId);
                    if (users.includes(settings.store.followUserId)) {
                        triggerFollow(oldChannelId);
                        continue;
                    }
                }
            }

            const isFollowed = settings.store.followUserId === userId;
            if (!isFollowed) continue;

            if (channelId) triggerFollow(channelId);
            else if (oldChannelId) triggerFollow(null);
        }
    }
}

export const followUserPatches = [
    {
        find: /toolbar:\i,mobileToolbar:\i/,
        replacement: {
            match: /(function \i\(\i\){)(.{1,200}toolbar.{1,100}mobileToolbar)/,
            replace: "$1$self.followUserAddIcon(arguments[0]);$2"
        }
    }
];

export function startFollowUser() {
    addContextMenuPatch("user-context", UserContext);
    FluxDispatcher.subscribe("VOICE_STATE_UPDATES", onVoiceStateUpdates);
}

export function stopFollowUser() {
    removeContextMenuPatch("user-context", UserContext);
    FluxDispatcher.unsubscribe("VOICE_STATE_UPDATES", onVoiceStateUpdates);
}

export const followUserModule: CordyModule = {
    id: "followUser",
    name: "FollowUser",
    description: "Sigue a un usuario por voz desde su menú contextual y entra automáticamente en su mismo canal de voz.",
    settingKey: "enableFollowUser",
    conflicts: [
        {
            plugin: "FollowUser",
            severity: "danger",
            reason: "El plugin individual FollowUser añade el mismo menú contextual, indicador y seguimiento de voz.",
            advice: "Mantén activo solo uno de los dos."
        },
        {
            plugin: "VoiceChatUtilities",
            severity: "info",
            reason: "VoiceChatUtilities también permite mover a miembros entre canales de voz; pueden coincidir acciones en el menú contextual de canales.",
            advice: "Pueden convivir, pero si usas ambos revisa los permisos y evita movimientos involuntarios."
        }
    ],
    start() {
        startFollowUser();
    },
    stop() {
        stopFollowUser();
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableFollowUser"
                description="Seguimiento de usuarios en voz: añade «Seguir usuario» al menú contextual, un indicador en la barra superior y movimiento automático entre canales."
                authors="Nandak070"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "El indicador de la barra superior usa un parche estático; si activas o desactivas el módulo con Discord abierto, recarga Discord para aplicar o retirar el parche.",
                    "Puedes elegir si entra al canal al seguir, si sigue automáticamente, si sale al irse el usuario, si vuelve tras un movimiento forzado y si espera a que el canal tenga sitio.",
                    "El módulo se activa desactivado por defecto; úsalo con respeto hacia las demás personas."
                ]}
            />
        );
    }
};
