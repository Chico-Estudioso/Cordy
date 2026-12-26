/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en BetterBlockIgnore de kamaras y NoBlockedMessages de rushii, Samu y jamesbt365 (GPL-3.0-or-later).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 */

import "./style.css";

import { runtimeHashMessageKey } from "@utils/intlHash";
import { Logger } from "@utils/Logger";
import type { Message } from "@vencord/discord-types";
import { findStoreLazy } from "@webpack";
import { i18n, MessageStore, RelationshipStore, useStateFromStores } from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { createCordySettings, isCordySettingTrue, useCordyModuleActive, useCordySetting } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";
import {
    filterReactionCountsByRelationship,
    shouldHideMessageByRelationship,
    shouldHideMemberListRow as shouldHideMemberListRowByRelationship,
    shouldHideReactionByRelationship,
    type BetterBlockIgnoreOptions,
    type MemberListRowLike,
    type MessageLike,
    type ReactionEventLike,
    type ReactionLike,
    type RelationshipChecks
} from "./filter";

interface MessageDeleteProps {
    collapsedReason: () => unknown;
}

const logger = new Logger("Cordy.BetterBlockIgnore");
const MessageReactionsStore = findStoreLazy("MessageReactionsStore");

const settings = createCordySettings({
    hideBlockedMessages: "hideBlockedMessages",
    ignoreMessages: "ignoreMessages",
    applyToIgnoredUsers: "applyToIgnoredUsers",
    hideReactionsFromBlockedUsers: "hideReactionsFromBlockedUsers",
    hideRepliesToBlockedUsers: "hideRepliesToBlockedUsers",
    hideMentionsOfBlockedUsers: "hideMentionsOfBlockedUsers",
    hideSidebarMembers: "hideSidebarMembers"
});

function isActive() {
    return isCordySettingTrue("enableBetterBlockIgnore");
}

function currentOptions(): BetterBlockIgnoreOptions {
    return {
        applyToIgnoredUsers: settings.store.applyToIgnoredUsers,
        hideBlockedMessages: settings.store.hideBlockedMessages,
        hideRepliesToBlockedUsers: settings.store.hideRepliesToBlockedUsers,
        hideMentionsOfBlockedUsers: settings.store.hideMentionsOfBlockedUsers,
        hideReactionsFromBlockedUsers: settings.store.hideReactionsFromBlockedUsers
    };
}

function relationshipChecks(): RelationshipChecks {
    return {
        isBlocked: userId => RelationshipStore.isBlocked(userId),
        isIgnored: userId => RelationshipStore.isIgnored(userId)
    };
}

function resolveMessage(channelId: string, messageId: string): MessageLike | undefined {
    return MessageStore.getMessage(channelId, messageId) as MessageLike | undefined;
}

function withoutAuthorFiltering(options: BetterBlockIgnoreOptions): BetterBlockIgnoreOptions {
    return {
        ...options,
        hideBlockedMessages: false
    };
}

export function shouldHideCollapsedGroup(props: MessageDeleteProps): boolean {
    if (!isActive() || !settings.store.hideBlockedMessages) return false;

    try {
        const collapsedReason = props.collapsedReason();
        const is = (key: string) => collapsedReason === i18n.t[runtimeHashMessageKey(key)]();

        return is("BLOCKED_MESSAGE_COUNT") || (settings.store.applyToIgnoredUsers && is("IGNORED_MESSAGE_COUNT"));
    } catch (e) {
        logger.error("No se pudo comprobar el grupo de mensajes colapsado:", e);
        return false;
    }
}

export function shouldHideRenderedMessage(message: Message | null | undefined): boolean {
    if (!isActive()) return false;
    try {
        return shouldHideMessageByRelationship(
            message as MessageLike | null | undefined,
            currentOptions(),
            relationshipChecks(),
            resolveMessage
        );
    } catch (e) {
        logger.error("No se pudo comprobar el mensaje renderizado:", e);
        return false;
    }
}

export function shouldDropIncomingMessage(message: MessageLike | null | undefined): boolean {
    if (!isActive()) return false;
    try {
        if (!message) return false;

        if (settings.store.ignoreMessages) {
            const authorOnlyOptions = {
                ...currentOptions(),
                hideRepliesToBlockedUsers: false,
                hideMentionsOfBlockedUsers: false
            };

            if (shouldHideMessageByRelationship(message, authorOnlyOptions, relationshipChecks(), resolveMessage)) {
                return true;
            }
        }

        return shouldHideMessageByRelationship(
            message,
            withoutAuthorFiltering(currentOptions()),
            relationshipChecks(),
            resolveMessage
        );
    } catch (e) {
        logger.error("No se pudo comprobar el mensaje entrante:", e);
        return false;
    }
}

export function shouldDropReaction(event: ReactionEventLike | null | undefined): boolean {
    if (!isActive()) return false;
    try {
        return shouldHideReactionByRelationship(event, currentOptions(), relationshipChecks());
    } catch (e) {
        logger.error("No se pudo comprobar el evento de reacción:", e);
        return false;
    }
}

export function shouldHideMemberListRow(row: MemberListRowLike | null | undefined): boolean {
    if (!isActive()) return false;
    try {
        return shouldHideMemberListRowByRelationship(
            row,
            settings.store.hideSidebarMembers,
            relationshipChecks(),
            settings.store.applyToIgnoredUsers
        );
    } catch (e) {
        logger.error("No se pudo comprobar la fila de la lista de miembros:", e);
        return false;
    }
}

export function wrapMemberListRowHeight(
    list: { getRowProps(props: { section: number; row: number; type: string; }): MemberListRowLike | null; },
    rowHeight: number | ((section: number, row: number, ...args: unknown[]) => number)
) {
    return (section: number, row: number, ...args: unknown[]) => {
        const member = list.getRowProps({ section, row, type: "row" });
        if (shouldHideMemberListRow(member)) return 0;
        return typeof rowHeight === "function"
            ? rowHeight(section, row, ...args)
            : rowHeight;
    };
}

export function useFilteredReactions(message: Message): Message {
    const active = useCordyModuleActive("enableBetterBlockIgnore");
    const hideReactions = useCordySetting<boolean>("hideReactionsFromBlockedUsers");
    return useStateFromStores([MessageReactionsStore], () => {
        if (!active || !hideReactions) return message;

        let changed = false;
        const reactions = message.reactions.flatMap(reaction => {
            const getReactorIds = (type: number) => MessageReactionsStore
                .getReactions(message.channel_id, message.id, reaction.emoji, 100, type)
                ?.keys() ?? [];
            const reactionLike = reaction as unknown as ReactionLike;
            const filtered = filterReactionCountsByRelationship(
                reactionLike,
                getReactorIds(0),
                getReactorIds(1),
                currentOptions(),
                relationshipChecks()
            );
            changed ||= filtered !== reactionLike;
            return filtered ? [filtered] : [];
        });

        return changed ? message.set("reactions", reactions as any) : message;
    });
}

export const betterBlockIgnorePatches = [
    {
        find: ".__invalid_blocked,",
        replacement: [
            {
                match: /let\{messages:\i,[^}]*?collapsedReason[^}]*\}/,
                replace: "if($self.shouldHideCollapsedGroup(arguments[0]))return null;$&"
            }
        ]
    },
    {
        find: '"MessageStore"',
        replacement: [
            {
                match: /(?<=MESSAGE_CREATE:function\((\i)\){)/,
                replace: (_: string, props: string) => `if($self.shouldDropIncomingMessage(${props}.message))return;`
            },
            {
                match: /(?<=MESSAGE_REACTION_ADD:function\((\i)\){)/,
                replace: (_: string, props: string) => `if($self.shouldDropReaction(${props}))return;`
            }
        ]
    },
    {
        find: '"ReadStateStore"',
        replacement: [
            {
                match: /(?<=MESSAGE_CREATE:function\((\i)\){)/,
                replace: (_: string, props: string) => `if($self.shouldDropIncomingMessage(${props}.message))return;`
            }
        ]
    },
    {
        find: '"MessageReactionsStore"',
        replacement: {
            match: /(?<=MESSAGE_REACTION_ADD:function\((\i)\){)/,
            replace: (_: string, props: string) => `if($self.shouldDropReaction(${props}))return;`
        }
    },
    {
        find: "hoistReaction:",
        replacement: {
            match: /function\((\i)\)\{let\{message:(\i),maxReactions:(\i),hoistReaction:(\i)\}=\1,/,
            replace: "function($1){let{message:$2,maxReactions:$3,hoistReaction:$4}=$1;$2=$self.useFilteredReactions($2);let "
        }
    },
    {
        find: "Message must not be a thread starter message",
        replacement: {
            match: /\)\("li",\{(.+?),className:/,
            replace: ")(\"li\",{$1,className:($self.shouldHideRenderedMessage(arguments[0]?.message)?\"vc-better-block-ignore-hidden \":\"\")+"
        }
    },
    {
        find: "content-inventory-hidden-entry",
        group: true,
        replacement: [
            {
                match: /((\i)=this\.getRowProps\(\i\);)(?=if\(null!=\2\))/,
                replace: "$1if($self.shouldHideMemberListRow($2))return null;"
            },
            {
                match: /rowHeight:this\.getRowHeightComputer\(\)/,
                replace: "rowHeight:$self.wrapMemberListRowHeight(this,this.getRowHeightComputer())"
            }
        ]
    }
];

export const betterBlockIgnoreModule: CordyModule = {
    id: "betterBlockIgnore",
    name: "BetterBlockIgnore",
    description: "Oculta de forma más completa mensajes, respuestas, menciones, reacciones y miembros de usuarios bloqueados o ignorados.",
    settingKey: "enableBetterBlockIgnore",
    conflicts: [
        {
            plugin: "NoBlockedMessages",
            severity: "danger",
            reason: "NoBlockedMessages oculta los mensajes de usuarios bloqueados modificando los mismos parches de mensajes y reacciones.",
            advice: "Desactiva NoBlockedMessages si usas el módulo BetterBlockIgnore de Cordy para evitar parches duplicados."
        },
        {
            plugin: "BetterBlockIgnore",
            severity: "danger",
            reason: "El plugin individual BetterBlockIgnore aplica exactamente los mismos filtros y parches.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() { },
    stop() { },
    render() {
        return (
            <ModulePanel
                settingKey="enableBetterBlockIgnore"
                description="Bloqueo e ignorados más completos: oculta mensajes, respuestas, menciones, reacciones y entradas de la lista de miembros."
                authors="kamaras (basado en NoBlockedMessages de rushii, Samu y jamesbt365)"
                license="GPL-3.0-or-later"
                requiresRestart
                notes={[
                    "Los parches estáticos de mensajes, reacciones y lista de miembros se aplican al cargar Cordy. Si activas o desactivas el módulo con Discord abierto, recarga Discord para aplicar o retirar los parches; los filtros en tiempo de ejecución se desactivan de inmediato.",
                    "Las opciones detalladas están en Ajustes → Vencord → Plugins → Cordy."
                ]}
            />
        );
    }
};
