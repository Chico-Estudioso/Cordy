/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ExportMessages de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autores originales: veygax y dat_insanity.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export interface ExportMessagesUser {
    id: string;
    username: string;
    avatar: string;
    discriminator: string;
    publicFlags: number;
    avatarDecorationData?: unknown;
    globalName: string;
}

export interface ContactsList {
    id: string;
    type: number;
    nickname?: unknown;
    user: ExportMessagesUser;
    since: string;
}

export interface ContactsExport {
    friendsAdded: string[];
    blockedUsers: string[];
    incomingFriendRequests: string[];
    outgoingFriendRequests: string[];
}
