/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en MinimalCallBar de kamaras (GPL-3.0-or-later).
 * Autores originales: kamaras
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { openUserProfile } from "@utils/discord";
import { findByPropsLazy, findStoreLazy } from "@webpack";
import { ContextMenuApi, Menu, React, UserStore, useStateFromStores } from "@webpack/common";

const MediaEngineStore = findStoreLazy("MediaEngineStore") as {
    getLocalVolume: (userId: string) => number;
    isLocalMute: (userId: string) => boolean;
    isSoundboardMuted?: (userId: string) => boolean;
};

const MediaEngineActions = findByPropsLazy("setLocalVolume", "toggleLocalMute") as {
    setLocalVolume: (userId: string, volume: number) => void;
    toggleLocalMute: (userId: string) => void;
    toggleLocalSoundboardMute: (userId: string) => void;
};

const MAX_VOLUME = 200;

function userLabel(userId: string) {
    const user = UserStore.getUser(userId) as any;
    return user?.globalName ?? user?.username ?? "Usuario";
}

/**
 * Elementos de silencio local, silencio del soundboard y volumen para un usuario.
 *
 * La API de menús de Discord solo acepta elementos Menu (o grupos de ellos) como
 * hijos; un componente contenedor o un fragmento lanza un error indicando que la API
 * de menús solo permite elementos y grupos de elementos como hijos. Por eso esta es
 * una función simple que devuelve un arreglo de elementos, no un componente de React,
 * y la suscripción al almacén vive en el propio menú.
 */
function voiceUserItems(userId: string) {
    const volume = MediaEngineStore.getLocalVolume(userId);
    const muted = MediaEngineStore.isLocalMute(userId);
    const soundboardMuted = MediaEngineStore.isSoundboardMuted?.(userId) ?? false;

    return [
        <Menu.MenuCheckboxItem
            key="mute"
            id={`vc-mcb-local-mute-${userId}`}
            label="Silenciar"
            checked={muted}
            action={() => MediaEngineActions.toggleLocalMute(userId)}
        />,
        <Menu.MenuCheckboxItem
            key="soundboard"
            id={`vc-mcb-soundboard-mute-${userId}`}
            label="Silenciar soundboard"
            checked={soundboardMuted}
            action={() => MediaEngineActions.toggleLocalSoundboardMute(userId)}
        />,
        <Menu.MenuControlItem
            key="volume"
            id={`vc-mcb-volume-${userId}`}
            label="Volumen del usuario"
            control={(props: any, ref: any) => (
                <Menu.MenuSliderControl
                    {...props}
                    ref={ref}
                    value={volume}
                    minValue={0}
                    maxValue={MAX_VOLUME}
                    onChange={(value: number) => MediaEngineActions.setLocalVolume(userId, value)}
                    renderValue={(value: number) => `${Math.round(value)}%`}
                />
            )}
        />,
    ];
}

/** Vuelve a renderizar el menú cada vez que cambia el volumen o el silencio local. */
function useMediaEngineVersion() {
    useStateFromStores([MediaEngineStore], () => ({}));
}

function VoiceUserMenu({ userId, isSelf, onClose }: { userId: string; isSelf: boolean; onClose?: () => void; }) {
    useMediaEngineVersion();
    const label = userLabel(userId);

    return (
        <Menu.Menu
            navId="vc-minimalCallBar-user"
            onClose={() => { ContextMenuApi.closeContextMenu(); onClose?.(); }}
            aria-label={`${label}: opciones de voz`}
        >
            <Menu.MenuGroup label={label}>
                <Menu.MenuItem
                    id="vc-mcb-profile"
                    label="Ver perfil"
                    action={() => openUserProfile(userId)}
                />
            </Menu.MenuGroup>

            {!isSelf && <Menu.MenuGroup>{voiceUserItems(userId)}</Menu.MenuGroup>}

            <Menu.MenuGroup>
                <Menu.MenuItem
                    id="vc-mcb-copy-id"
                    label="Copiar ID de usuario"
                    action={() => navigator.clipboard?.writeText(userId)}
                />
            </Menu.MenuGroup>
        </Menu.Menu>
    );
}

/** Menú que lista los participantes ocultos tras la etiqueta "+N", con un submenú para cada uno. */
function HiddenUsersMenu({ userIds, selfId }: { userIds: string[]; selfId?: string; }) {
    useMediaEngineVersion();

    return (
        <Menu.Menu
            navId="vc-minimalCallBar-hidden-users"
            onClose={() => ContextMenuApi.closeContextMenu()}
            aria-label="Otros participantes"
        >
            <Menu.MenuGroup label={`${userIds.length} más en la llamada`}>
                {userIds.map(id => (
                    <Menu.MenuItem key={id} id={`vc-mcb-user-${id}`} label={userLabel(id)}>
                        {[
                            <Menu.MenuItem
                                key="profile"
                                id={`vc-mcb-profile-${id}`}
                                label="Ver perfil"
                                action={() => openUserProfile(id)}
                            />,
                            ...(id === selfId ? [] : voiceUserItems(id)),
                        ]}
                    </Menu.MenuItem>
                ))}
            </Menu.MenuGroup>
        </Menu.Menu>
    );
}

/**
 * Abre el menú de opciones de voz por usuario (perfil, silencio local, volumen).
 * `onClose` permite a quien llama mantener viva su propia interfaz de hover mientras el menú está abierto.
 */
export function openVoiceUserContextMenu(event: React.MouseEvent, userId: string, onClose?: () => void) {
    event.preventDefault();
    event.stopPropagation();
    const isSelf = userId === UserStore.getCurrentUser()?.id;
    ContextMenuApi.openContextMenu(event as any, () => (
        <VoiceUserMenu userId={userId} isSelf={isSelf} onClose={onClose} />
    ));
}

/** Abre un menú para los participantes colapsados tras la etiqueta "+N". */
export function openHiddenUsersContextMenu(event: React.MouseEvent, userIds: string[]) {
    event.preventDefault();
    event.stopPropagation();
    if (userIds.length === 0) return;
    const selfId = UserStore.getCurrentUser()?.id;
    ContextMenuApi.openContextMenu(event as any, () => (
        <HiddenUsersMenu userIds={userIds} selfId={selfId} />
    ));
}
