/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en Global Search de Vendicated y colaboradores (GPL-3.0-or-later).
 * Autor original: Jaisal (AtomicByte).
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addChatBarButton, ChatBarButton, removeChatBarButton } from "@api/ChatButtons";
import { Button } from "@components/Button";
import { Text } from "@components/Text";
import type { RenderModalProps } from "@vencord/discord-types";
import type { IconComponent } from "@utils/types";
import { findByPropsLazy } from "@webpack";
import {
    ChannelRouter,
    ChannelStore,
    Constants,
    GuildStore,
    Modal,
    openModal,
    React,
    RestAPI,
    showToast,
    TextInput,
    useState
} from "@webpack/common";

import { ModulePanel } from "../compartido/panel";
import { isCordySettingTrue } from "../compartido/settingsAdapter";
import type { CordyModule } from "../types";

const jumper: any = findByPropsLazy("jumpToMessage");

const PAGE_SIZE = 25;
const GUILD_SEARCH_BATCH_SIZE = 5;

type SearchScope = "dms" | "allGuilds";

interface MessageAuthor {
    id: string;
    username: string;
    avatar: string | null;
}

interface SearchResultItem {
    id: string;
    content: string;
    author: MessageAuthor;
    channel_id: string;
    timestamp: string;
}

interface MessagesTabData {
    messages: SearchResultItem[][];
    cursor?: string | null;
}

interface SearchResponse {
    tabs: {
        messages: MessagesTabData;
    };
}

interface GuildSearchResponse {
    messages: SearchResultItem[][];
    total_results?: number;
}

interface GuildSearchPageResult {
    guildId: string;
    messages: SearchResultItem[];
    nextOffset: number | null;
}

export const SearchIcon: IconComponent = ({ height = 20, width = 20, className }) => (
    <svg fill="currentColor" width={width} height={height} viewBox="0 0 24 24" className={className}>
        <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5A6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5S14 7.01 14 9.5S11.99 14 9.5 14z" />
    </svg>
);

function getAvatarUrl(userId?: string, avatarHash?: string | null) {
    if (!userId || !avatarHash) {
        return `https://cdn.discordapp.com/embed/avatars/${(parseInt(userId || "0", 10) % 5)}.png`;
    }
    const extension = avatarHash.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${extension}?size=32`;
}

function sortResultsByTimestamp(results: SearchResultItem[]) {
    return [...results].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

function dedupeResults(results: SearchResultItem[]) {
    const seen = new Set<string>();
    return results.filter(result => {
        const key = `${result.channel_id}:${result.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function MessageSearchModal(props: RenderModalProps) {
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchScope, setSearchScope] = useState<SearchScope>("dms");
    const [nextMessagesCursor, setNextMessagesCursor] = useState<string | null>(null);
    const [allGuildResultsCache, setAllGuildResultsCache] = useState<SearchResultItem[]>([]);
    const [allGuildVisibleCount, setAllGuildVisibleCount] = useState(0);
    const [nextAllGuildOffsets, setNextAllGuildOffsets] = useState<Record<string, number>>({});
    const [allGuildProgress, setAllGuildProgress] = useState<string | null>(null);

    const allGuilds = Object.values(GuildStore.getGuilds());

    const resetSearchState = () => {
        setSearchResults([]);
        setNextMessagesCursor(null);
        setAllGuildResultsCache([]);
        setAllGuildVisibleCount(0);
        setNextAllGuildOffsets({});
        setAllGuildProgress(null);
    };

    const setScope = (scope: SearchScope) => {
        setSearchScope(scope);
        resetSearchState();
    };

    const handleNavigateToMessage = (channelId: string, messageId: string) => {
        if (ChannelRouter && typeof ChannelRouter.transitionToChannel === "function") {
            ChannelRouter.transitionToChannel(channelId);
            setTimeout(() => {
                if (jumper && typeof jumper.jumpToMessage === "function") {
                    jumper.jumpToMessage({
                        channelId,
                        messageId,
                        flash: false,
                        jumpType: "INSTANT"
                    });
                    setTimeout(() => {
                        props.onClose();
                    }, 300);
                } else {
                    showToast({ text: "No se pudo navegar al mensaje: falta el salto de mensajes de Discord.", variant: "critical" });
                }
            }, 700);
        } else {
            showToast({ text: "No se pudo cambiar de canal para ir al mensaje.", variant: "critical" });
        }
    };

    const fetchGuildSearchPage = async (guildId: string, offset: number): Promise<GuildSearchPageResult> => {
        const response = await RestAPI.get({
            url: Constants.Endpoints.SEARCH_GUILD(guildId),
            query: {
                content: searchQuery,
                sort_by: "timestamp",
                sort_order: "desc",
                offset,
                limit: PAGE_SIZE
            }
        });

        const data = response.body as GuildSearchResponse | null;
        if (!data || !data.messages) {
            throw new Error(`La búsqueda falló en el servidor ${guildId}: respuesta no válida.`);
        }

        const messages = data.messages.flat();
        const loadedCount = offset + messages.length;
        const hasMoreGuildResults = typeof data.total_results === "number"
            ? loadedCount < data.total_results
            : messages.length >= PAGE_SIZE;

        return {
            guildId,
            messages,
            nextOffset: hasMoreGuildResults ? loadedCount : null
        };
    };

    const fetchAllGuildSearchPages = async (guildOffsets: Record<string, number>, progressLabel: string) => {
        const entries = Object.entries(guildOffsets);
        const collected: SearchResultItem[] = [];
        const nextOffsets: Record<string, number> = {};
        let failedGuilds = 0;
        let processedGuilds = 0;

        setAllGuildProgress(`${progressLabel} 0/${entries.length} servidores comprobados`);

        for (let i = 0; i < entries.length; i += GUILD_SEARCH_BATCH_SIZE) {
            const batch = entries.slice(i, i + GUILD_SEARCH_BATCH_SIZE);
            const results = await Promise.allSettled(batch.map(([guildId, offset]) => fetchGuildSearchPage(guildId, offset)));

            results.forEach((result, index) => {
                if (result.status === "fulfilled") {
                    collected.push(...result.value.messages);
                    if (result.value.nextOffset !== null) {
                        nextOffsets[result.value.guildId] = result.value.nextOffset;
                    }
                } else {
                    failedGuilds++;
                    console.error(`[Cordy.GlobalSearch] No se pudo buscar en el servidor ${batch[index][0]}`, result.reason);
                }
            });

            processedGuilds += batch.length;
            setAllGuildProgress(
                `${progressLabel} ${processedGuilds}/${entries.length} servidores comprobados, ${collected.length} resultado${collected.length === 1 ? "" : "s"} encontrado${collected.length === 1 ? "" : "s"}`
            );
        }

        return { collected, nextOffsets, failedGuilds };
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        setIsLoading(true);
        resetSearchState();

        try {
            if (searchScope === "dms") {
                const response = await RestAPI.post({
                    url: "/users/@me/messages/search/tabs",
                    body: {
                        tabs: {
                            messages: {
                                sort_by: "timestamp",
                                sort_order: "desc",
                                content: searchQuery,
                                cursor: null,
                                limit: PAGE_SIZE
                            }
                        },
                        track_exact_total_hits: false
                    },
                    oldFormErrors: true
                });

                const data = response.body as SearchResponse | null;
                if (!data || !data.tabs?.messages?.messages) {
                    showToast({ text: "La búsqueda falló: el servidor no devolvió datos utilizables.", variant: "critical" });
                    return;
                }

                setSearchResults(data.tabs.messages.messages.flat());
                setNextMessagesCursor(data.tabs.messages.cursor || null);
                return;
            }

            if (!allGuilds.length) {
                showToast({ text: "No hay servidores disponibles para buscar.", variant: "critical" });
                return;
            }

            const guildOffsets = allGuilds.reduce((acc, guild) => {
                acc[guild.id] = 0;
                return acc;
            }, {} as Record<string, number>);

            const { collected, nextOffsets, failedGuilds } = await fetchAllGuildSearchPages(guildOffsets, "Buscando en");
            const mergedResults = sortResultsByTimestamp(dedupeResults(collected));
            const initialVisibleCount = Math.min(PAGE_SIZE, mergedResults.length);

            setAllGuildResultsCache(mergedResults);
            setAllGuildVisibleCount(initialVisibleCount);
            setNextAllGuildOffsets(nextOffsets);
            setSearchResults(mergedResults.slice(0, initialVisibleCount));
            setAllGuildProgress(
                `Se buscó en ${allGuilds.length} servidores. Se encontraron ${mergedResults.length} resultado${mergedResults.length === 1 ? "" : "s"}.`
            );

            if (failedGuilds > 0) {
                showToast({
                    text: `La búsqueda falló en ${failedGuilds} servidor${failedGuilds === 1 ? "" : "es"}. Se muestran resultados parciales.`,
                    variant: "critical"
                });
            }
        } catch (error) {
            console.error("[Cordy.GlobalSearch] Error durante la búsqueda:", error);
            showToast({ text: "No se pudo completar la búsqueda global.", variant: "critical" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleLoadMore = async () => {
        if (isLoading) return;

        if (searchScope === "dms" && nextMessagesCursor) {
            setIsLoading(true);
            try {
                const response = await RestAPI.post({
                    url: "/users/@me/messages/search/tabs",
                    body: {
                        tabs: {
                            messages: {
                                sort_by: "timestamp",
                                sort_order: "desc",
                                content: searchQuery,
                                cursor: nextMessagesCursor,
                                limit: PAGE_SIZE
                            }
                        },
                        track_exact_total_hits: false
                    },
                    oldFormErrors: true
                });

                const data = response.body as SearchResponse | null;
                if (!data || !data.tabs?.messages?.messages) return;

                setSearchResults(previous => [...previous, ...data.tabs.messages.messages.flat()]);
                setNextMessagesCursor(data.tabs.messages.cursor || null);
            } catch (error) {
                console.error("[Cordy.GlobalSearch] Error al cargar más resultados de MD:", error);
            } finally {
                setIsLoading(false);
            }
            return;
        }

        if (searchScope !== "allGuilds") return;

        if (allGuildVisibleCount < allGuildResultsCache.length) {
            const nextVisibleCount = Math.min(allGuildVisibleCount + PAGE_SIZE, allGuildResultsCache.length);
            setAllGuildVisibleCount(nextVisibleCount);
            setSearchResults(allGuildResultsCache.slice(0, nextVisibleCount));
            return;
        }

        const guildIdsWithMoreResults = Object.keys(nextAllGuildOffsets);
        if (!guildIdsWithMoreResults.length) return;

        setIsLoading(true);
        try {
            const { collected, nextOffsets, failedGuilds } = await fetchAllGuildSearchPages(nextAllGuildOffsets, "Cargando más de");
            const mergedResults = sortResultsByTimestamp(dedupeResults([...allGuildResultsCache, ...collected]));
            const nextVisibleCount = Math.min(allGuildVisibleCount + PAGE_SIZE, mergedResults.length);

            setAllGuildResultsCache(mergedResults);
            setAllGuildVisibleCount(nextVisibleCount);
            setNextAllGuildOffsets(nextOffsets);
            setSearchResults(mergedResults.slice(0, nextVisibleCount));
            setAllGuildProgress(
                `Se cargaron ${nextVisibleCount} de ${mergedResults.length} resultados de todos los servidores.`
            );

            if (failedGuilds > 0) {
                showToast({
                    text: `La búsqueda falló en ${failedGuilds} servidor${failedGuilds === 1 ? "" : "es"} al cargar más resultados.`,
                    variant: "critical"
                });
            }
        } catch (error) {
            console.error("[Cordy.GlobalSearch] Error al cargar más resultados globales:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const getChannelContext = (channelId: string) => {
        const channel = ChannelStore.getChannel(channelId);
        if (!channel) {
            return { guildName: "Ubicación desconocida", channelName: channelId };
        }
        if (!channel.guild_id) {
            return {
                guildName: "Mensajes directos",
                channelName: channel.name || "Mensaje directo"
            };
        }
        return {
            guildName: GuildStore.getGuild(channel.guild_id)?.name || "Servidor desconocido",
            channelName: channel.name ? `#${channel.name}` : channelId
        };
    };

    const canLoadMore = searchScope === "dms"
        ? Boolean(nextMessagesCursor) && !isLoading
        : (allGuildVisibleCount < allGuildResultsCache.length || Object.keys(nextAllGuildOffsets).length > 0) && !isLoading;

    const scopeButtonStyle = (active: boolean, disabled = false) => ({
        padding: "8px 12px",
        borderRadius: "8px",
        border: "1px solid var(--background-modifier-accent)",
        background: active ? "var(--brand-500)" : "var(--background-secondary)",
        color: "white",
        fontWeight: 600,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1
    });

    return (
        <Modal
            {...props}
            size="xl"
            title="Búsqueda global"
            actions={canLoadMore ? [{
                text: "Cargar más",
                variant: "primary",
                onClick: () => void handleLoadMore()
            }] : undefined}
        >
            <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap" }}>
                <button type="button" onClick={() => setScope("dms")} style={scopeButtonStyle(searchScope === "dms")}>
                    Mensajes directos
                </button>
                <button
                    type="button"
                    onClick={() => setScope("allGuilds")}
                    disabled={!allGuilds.length}
                    style={scopeButtonStyle(searchScope === "allGuilds", !allGuilds.length)}
                >
                    Todos los servidores
                </button>
            </div>

            <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
                <TextInput
                    placeholder={searchScope === "dms" ? "Buscar en todos los MD..." : "Buscar en todos los servidores..."}
                    value={searchQuery}
                    onChange={setSearchQuery}
                    onKeyDown={(e: any) => {
                        if (e.key === "Enter") void handleSearch();
                    }}
                    style={{ flexGrow: 1 }}
                />
                <Button onClick={() => void handleSearch()} disabled={isLoading}>
                    {isLoading ? "Buscando..." : "Buscar"}
                </Button>
            </div>

            {searchScope === "allGuilds" && allGuildProgress && (
                <Text size="sm" style={{ marginBottom: "12px", color: "var(--text-normal)" }}>
                    {allGuildProgress}
                </Text>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {searchResults.length === 0 && !isLoading && (
                    <Text size="sm" style={{ color: "var(--text-muted)" }}>
                        No se encontraron resultados o todavía no has realizado la búsqueda.
                    </Text>
                )}
                {searchResults.map((item: SearchResultItem) => {
                    const context = getChannelContext(item.channel_id);
                    return (
                        <div
                            key={item.id}
                            style={{
                                padding: "10px",
                                border: "1px solid var(--background-modifier-accent)",
                                borderRadius: "5px",
                                cursor: "pointer"
                            }}
                            onClick={() => handleNavigateToMessage(item.channel_id, item.id)}
                        >
                            <div style={{ display: "flex", alignItems: "center", marginBottom: "5px" }}>
                                <img
                                    src={getAvatarUrl(item.author.id, item.author.avatar)}
                                    alt={`Avatar de ${item.author.username}`}
                                    style={{
                                        width: "32px",
                                        height: "32px",
                                        borderRadius: "50%",
                                        marginRight: "10px",
                                        objectFit: "cover"
                                    }}
                                />
                                <Text size="sm" weight="semibold">{item.author.username}</Text>
                                <Text size="xs" style={{ marginLeft: "10px", color: "var(--text-muted)" }}>
                                    {new Date(item.timestamp).toLocaleString("es-ES")}
                                </Text>
                            </div>
                            <Text size="sm" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                {item.content}
                            </Text>
                            <Text size="xs" style={{ marginTop: "5px", color: "var(--text-muted)" }}>
                                {context.guildName} | {context.channelName}
                            </Text>
                        </div>
                    );
                })}
            </div>
        </Modal>
    );
}

function openGlobalSearchModal() {
    openModal(props => <MessageSearchModal {...props} />);
}

const CHAT_BUTTON_ID = "cordy-global-search";

function renderChatBarButton({ isMainChat }: { isMainChat: boolean; }) {
    if (!isCordySettingTrue("enableGlobalSearch") || !isMainChat) return null;
    return (
        <ChatBarButton
            tooltip="Búsqueda global"
            onClick={() => openGlobalSearchModal()}
            buttonProps={{ "aria-label": "Búsqueda global" }}
        >
            <SearchIcon />
        </ChatBarButton>
    );
}

export const globalSearchModule: CordyModule = {
    id: "globalSearch",
    name: "Global Search",
    description: "Añade un botón en la barra del chat para buscar mensajes en todos tus mensajes directos o servidores.",
    settingKey: "enableGlobalSearch",
    conflicts: [
        {
            plugin: "Global Search",
            severity: "danger",
            reason: "El plugin individual Global Search añade el mismo botón de búsqueda global en la barra del chat.",
            advice: "Mantén activo solo uno de los dos."
        }
    ],
    start() {
        addChatBarButton(CHAT_BUTTON_ID, renderChatBarButton as any, SearchIcon);
    },
    stop() {
        removeChatBarButton(CHAT_BUTTON_ID);
    },
    render() {
        return (
            <ModulePanel
                settingKey="enableGlobalSearch"
                description="Búsqueda global: añade una lupa a la barra del chat para buscar mensajes por contenido en todos tus mensajes directos, grupos o servidores, con paginación y salto directo al mensaje encontrado."
                authors="Jaisal (AtomicByte)"
                license="GPL-3.0-or-later"
                notes={[
                    "El botón se registra dinámicamente al activar el módulo, sin recargar Discord.",
                    "La búsqueda usa los endpoints de búsqueda internos de Discord con tu sesión actual; en servidores consulta los lotes de 5 en 5 para no saturar las peticiones.",
                    "Al hacer clic en un resultado se cambia al canal y se salta al mensaje; Discord puede tardar unos instantes en cargar el historial."
                ]}
            />
        );
    }
};
