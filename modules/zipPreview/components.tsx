/*
 * Cordy, una suite de add-ons para Vencord
 * Basado en ZipPreview de Vendicated y colaboradores (Equicord, GPL-3.0-or-later).
 * Autor original: justjxke.
 * Adaptación para Cordy: Chico-Estudioso y colaboradores.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { CodeBlock } from "@components/CodeBlock";
import ErrorBoundary from "@components/ErrorBoundary";
import { FolderIcon } from "@components/Icons";
import { classNameFactory } from "@utils/css";
import { copyWithToast } from "@utils/discord";
import { Modal, openModal, useEffect, useMemo, useRef, useState } from "@webpack/common";

import {
    createImageObjectUrl,
    getAttachmentFileName,
    getAttachmentUrl,
    getCachedZip,
    getCodeLanguage,
    isZipFile,
    makeDownload,
    MAX_ENTRIES,
    readTextEntry,
    ZipEntry,
    ZipPreviewAttachmentProps,
    ZipPreviewCacheState
} from "./utils";

export const cl = classNameFactory("cordy-zip-preview-");
const breadcrumbColorStyle = { color: "var(--text-muted)" };

function ChevronSmallDownIcon({ className }: { className?: string; }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
        </svg>
    );
}

function ChevronSmallUpIcon({ className }: { className?: string; }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
        </svg>
    );
}

interface VisibleEntries {
    directories: string[];
    files: ZipEntry[];
}

function getVisibleEntries(entries: ZipEntry[], currentPath: string): VisibleEntries {
    const dirs = new Set<string>();
    const files: ZipEntry[] = [];
    const prefix = currentPath ? `${currentPath}/` : "";

    for (const entry of entries) {
        if (!entry.path.startsWith(prefix)) continue;

        const remainder = entry.path.slice(prefix.length);
        const slashIndex = remainder.indexOf("/");

        if (slashIndex === -1) {
            files.push(entry);
        } else {
            dirs.add(remainder.slice(0, slashIndex));
        }
    }

    return {
        directories: Array.from(dirs).sort(),
        files
    };
}

export function ZipPreviewInline(props: ZipPreviewAttachmentProps) {
    const fileName = getAttachmentFileName(props);
    const url = getAttachmentUrl(props);
    const [cacheState, setCacheState] = useState<ZipPreviewCacheState | null>(null);
    const [isExpanded, setIsExpanded] = useState(false);
    const [isContentMounted, setIsContentMounted] = useState(false);
    const [currentPath, setCurrentPath] = useState("");
    const ToggleIcon = isExpanded ? ChevronSmallUpIcon : ChevronSmallDownIcon;
    const animationFrameRef = useRef<number | null>(null);
    const animationTimeoutRef = useRef<number | null>(null);
    const loadRequestIdRef = useRef(0);

    useEffect(() => {
        loadRequestIdRef.current++;
        setCacheState(null);
        setCurrentPath("");
        setIsExpanded(false);
        setIsContentMounted(false);
    }, [url]);

    useEffect(() => () => {
        loadRequestIdRef.current++;
        if (animationFrameRef.current != null) cancelAnimationFrame(animationFrameRef.current);
        if (animationTimeoutRef.current != null) clearTimeout(animationTimeoutRef.current);
    }, []);

    if (!isZipFile(fileName) || !url) return null;

    const loadPreview = () => {
        const loadRequestId = ++loadRequestIdRef.current;
        const state = getCachedZip(url);
        setCacheState(state);

        if (state.status === "pending") {
            state.promise
                .then(() => {
                    if (loadRequestIdRef.current === loadRequestId) setCacheState(getCachedZip(url));
                })
                .catch(error => {
                    if (loadRequestIdRef.current !== loadRequestId) return;

                    const message = error instanceof Error ? error.message : "No se pudo mostrar la vista previa del ZIP.";
                    setCacheState({ status: "rejected", message });
                });
        }
    };

    const setExpanded = (nextIsExpanded: boolean) => {
        if (animationFrameRef.current != null) cancelAnimationFrame(animationFrameRef.current);
        if (animationTimeoutRef.current != null) clearTimeout(animationTimeoutRef.current);

        if (nextIsExpanded) {
            if (!cacheState || cacheState.status === "rejected") loadPreview();
            setIsContentMounted(true);
            animationFrameRef.current = requestAnimationFrame(() => {
                animationFrameRef.current = null;
                setIsExpanded(true);
            });
            return;
        }

        setIsExpanded(false);
        animationTimeoutRef.current = window.setTimeout(() => {
            animationTimeoutRef.current = null;
            setIsContentMounted(false);
        }, 180);
    };

    return (
        <div className={cl("inline", isContentMounted ? "expanded" : "collapsed", isExpanded ? "open" : "closed")}>
            {isContentMounted && (
                <div className={cl("content")} aria-hidden={!isExpanded}>
                    <div className={cl("content-inner")}>
                        <ZipPreviewContent cacheState={cacheState} currentPath={currentPath} onNavigate={setCurrentPath} />
                    </div>
                </div>
            )}
            <button
                className={cl("toggle")}
                type="button"
                aria-expanded={isExpanded}
                aria-label={isExpanded ? "Contraer vista previa del ZIP" : "Expandir vista previa del ZIP"}
                onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    setExpanded(!isExpanded);
                }}
            >
                <ToggleIcon className={cl("toggle-icon")} />
            </button>
        </div>
    );
}

function ZipPreviewContent({
    cacheState,
    currentPath,
    onNavigate
}: {
    cacheState: ZipPreviewCacheState | null;
    currentPath: string;
    onNavigate: (path: string) => void;
}) {
    if (!cacheState || cacheState.status === "pending") {
        return <div className={cl("state")}>Cargando vista previa del ZIP...</div>;
    }

    if (cacheState.status === "rejected") {
        return <div className={cl("state")}>{cacheState.message}</div>;
    }

    const { entries, truncated } = cacheState.result;
    if (entries.length === 0) {
        return <div className={cl("state")}>Este ZIP está vacío.</div>;
    }

    return (
        <>
            <ZipPreviewBreadcrumb path={currentPath} onNavigate={onNavigate} />
            {truncated && <div className={cl("state")}>Solo se muestran las primeras {MAX_ENTRIES} entradas.</div>}
            <div className={cl("entries")}>
                <ZipPreviewFileList entries={entries} currentPath={currentPath} onNavigate={onNavigate} />
            </div>
        </>
    );
}

function ZipPreviewBreadcrumb({ path, onNavigate }: { path: string; onNavigate: (path: string) => void; }) {
    if (!path) {
        return (
            <div className={cl("breadcrumb")}>
                <FolderIcon className={cl("breadcrumb-icon")} style={breadcrumbColorStyle} />
                <span className={cl("breadcrumb-current")} style={breadcrumbColorStyle}>/</span>
            </div>
        );
    }

    const parts = path.split("/");

    return (
        <div className={cl("breadcrumb")}>
            <FolderIcon className={cl("breadcrumb-icon")} style={breadcrumbColorStyle} />
            <button
                className={cl("breadcrumb-segment")}
                type="button"
                onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    onNavigate("");
                }}
            >
                /
            </button>
            {parts.map((part, index) => {
                const segmentPath = parts.slice(0, index + 1).join("/");
                const isLast = index === parts.length - 1;

                return (
                    <span key={segmentPath}>
                        {isLast
                            ? <span className={cl("breadcrumb-current")} style={breadcrumbColorStyle}>{part}/</span>
                            : (
                                <button
                                    className={cl("breadcrumb-segment")}
                                    type="button"
                                    onClick={event => {
                                        event.preventDefault();
                                        event.stopPropagation();
                                        onNavigate(segmentPath);
                                    }}
                                >
                                    {part}
                                </button>
                            )}
                    </span>
                );
            })}
        </div>
    );
}

function ZipPreviewFileList({ entries, currentPath, onNavigate }: { entries: ZipEntry[]; currentPath: string; onNavigate: (path: string) => void; }) {
    const { directories, files } = useMemo(() => getVisibleEntries(entries, currentPath), [entries, currentPath]);

    if (directories.length === 0 && files.length === 0) {
        return <div className={cl("state")}>Esta carpeta está vacía.</div>;
    }

    return (
        <>
            {directories.map(dir => (
                <button
                    key={dir}
                    className={cl("row", "directory", "button")}
                    type="button"
                    onClick={event => {
                        event.preventDefault();
                        event.stopPropagation();
                        onNavigate(currentPath ? `${currentPath}/${dir}` : dir);
                    }}
                >
                    {dir}/
                </button>
            ))}
            {files.map(entry => (
                <ZipPreviewFileRow key={entry.path} entry={entry} />
            ))}
        </>
    );
}

function ZipPreviewFileRow({ entry }: { entry: ZipEntry; }) {
    const previewable = entry.kind !== "unsupported";

    if (!previewable) {
        return (
            <div className={cl("row", "file", "unsupported")}>
                {entry.name} <span className={cl("size")}>({formatBytes(entry.size)})</span>
            </div>
        );
    }

    return (
        <button
            className={cl("row", "file", "button")}
            type="button"
            onClick={event => {
                event.preventDefault();
                event.stopPropagation();
                openZipEntryModal(entry);
            }}
        >
            {entry.name} <span className={cl("size")}>({formatBytes(entry.size)})</span>
        </button>
    );
}

function openZipEntryModal(entry: ZipEntry) {
    if (entry.kind === "image") {
        openImageEntryModal(entry);
        return;
    }

    if (entry.kind === "text") {
        openTextEntryModal(entry);
    }
}

function openTextEntryModal(entry: ZipEntry) {
    const content = readTextEntry(entry);
    openModal(modalProps => (
        <ErrorBoundary>
            <Modal
                {...modalProps}
                size="lg"
                title={entry.name}
                actions={[
                    {
                        text: "Copiar",
                        variant: "secondary",
                        onClick: () => copyWithToast(content, "¡Contenido del archivo copiado al portapapeles!")
                    },
                    {
                        text: "Descargar",
                        variant: "primary",
                        onClick: () => makeDownload(entry)
                    }
                ]}
            >
                <div className={cl("code-wrap")}>
                    <CodeBlock content={content} lang={getCodeLanguage(entry)} />
                </div>
            </Modal>
        </ErrorBoundary>
    ));
}

function openImageEntryModal(entry: ZipEntry) {
    openModal(modalProps => (
        <ErrorBoundary>
            <Modal
                {...modalProps}
                size="lg"
                title={entry.name}
                actions={[
                    {
                        text: "Descargar",
                        variant: "primary",
                        onClick: () => makeDownload(entry)
                    }
                ]}
            >
                <ZipImagePreview entry={entry} />
            </Modal>
        </ErrorBoundary>
    ));
}

function ZipImagePreview({ entry }: { entry: ZipEntry; }) {
    const [url] = useState(() => createImageObjectUrl(entry));

    useEffect(() => {
        return () => URL.revokeObjectURL(url);
    }, [url]);

    return (
        <div className={cl("image-wrap")}>
            <img className={cl("image")} src={url} alt={entry.name} />
        </div>
    );
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export const SafeZipPreviewInline = ErrorBoundary.wrap(ZipPreviewInline, { noop: true });
