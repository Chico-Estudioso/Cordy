/*
 * Cordy, una suite de add-ons para Vencord
 * Panel principal de Cordy: catálogo de módulos, estado, ajustes y compatibilidad.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./CordyPanel.css";

import { useState } from "@webpack/common";

import { getActiveConflicts, isModuleEnabled, modules, type ActiveConflict, type CordyModule } from "../modules";
import { settings } from "../settings";
import { CordySwitch } from "./CordySwitch";
import { CordyIcon, CordyLogo } from "./icons";
import { getCatalogEntry, ORIGIN_GROUPS, ORIGIN_LABELS, type ModuleOrigin } from "./moduleCatalog";
import { getSettingDefinition, ModuleSettings, resolveSettings } from "./ModuleSettings";

type OriginFilter = "all" | ModuleOrigin;
type StatusFilter = "all" | "active" | "inactive";

const ORIGIN_FILTER_LABELS: Record<ModuleOrigin, string> = {
    cordy: "Propios",
    community: "Comunidad",
    ported: "Portadas"
};

const STATUS_FILTERS: { id: StatusFilter; label: string; }[] = [
    { id: "all", label: "Todos" },
    { id: "active", label: "Activos" },
    { id: "inactive", label: "Inactivos" }
];

function normalizeText(text: string): string {
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const SEARCH_INDEX = new Map<string, string>();
for (const module of modules) {
    const catalog = getCatalogEntry(module.id);
    const settingsText = catalog.settings.flatMap(key => {
        const def = getSettingDefinition(key);
        return [key, def?.displayName ?? "", def?.description ?? ""];
    });
    SEARCH_INDEX.set(module.id, normalizeText([
        module.id,
        module.name,
        module.description,
        ...catalog.tags,
        ...settingsText
    ].join(" ")));
}

function setModuleEnabled(module: CordyModule, value: boolean): void {
    if (!module.settingKey) return;
    (settings.store as Record<string, unknown>)[module.settingKey] = value;
}

function disableModule(moduleId: string): void {
    const module = modules.find(entry => entry.id === moduleId);
    if (!module) return;
    setModuleEnabled(module, false);
}

function conflictLabel(severity: ActiveConflict["severity"]): string {
    if (severity === "danger") return "Conflicto";
    if (severity === "warning") return "Advertencia";
    return "Aviso";
}

function ConflictCard({ conflict }: { conflict: ActiveConflict; }) {
    const module = modules.find(entry => entry.id === conflict.moduleId);

    return (
        <div className="cordy-conflict" data-severity={conflict.severity} data-enabled={conflict.moduleEnabled}>
            <span className="cordy-conflict-icon" data-severity={conflict.severity}>
                <CordyIcon name={conflict.severity === "danger" ? "alert" : "info"} size={20} />
            </span>
            <div className="cordy-conflict-body">
                <div className="cordy-conflict-title">
                    <span className="cordy-conflict-badge" data-severity={conflict.severity}>
                        {conflictLabel(conflict.severity)}
                    </span>
                    <strong>{conflict.moduleName}</strong>
                    <span className="cordy-conflict-vs">↔</span>
                    <span className="cordy-conflict-plugin">{conflict.plugin}</span>
                </div>
                <p className="cordy-conflict-reason">{conflict.reason}</p>
                {conflict.advice && <p className="cordy-conflict-advice">{conflict.advice}</p>}
                <div className="cordy-conflict-foot">
                    <span className="cordy-conflict-state">
                        {conflict.moduleEnabled
                            ? "El módulo de Cordy está activado."
                            : "El módulo de Cordy está desactivado; el aviso no se aplica."}
                    </span>
                    {conflict.moduleEnabled && module?.settingKey && (
                        <button
                            type="button"
                            className="cordy-btn cordy-btn-secondary cordy-btn-sm"
                            onClick={() => disableModule(conflict.moduleId)}
                        >
                            Desactivar módulo
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function ModuleDetail({ module, enabled, conflicts }: { module: CordyModule; enabled: boolean; conflicts: ActiveConflict[]; }) {
    const catalog = getCatalogEntry(module.id);
    const genericSettings = catalog.ownSettings ? [] : resolveSettings(catalog.settings);
    const [settingsOpen, setSettingsOpen] = useState(genericSettings.length > 0 && genericSettings.length <= 10);
    const moduleConflicts = conflicts.filter(conflict => conflict.moduleId === module.id);
    const activeModuleConflicts = moduleConflicts.filter(conflict => conflict.moduleEnabled && conflict.severity !== "info");

    return (
        <article className="cordy-detail" data-enabled={enabled}>
            <header className="cordy-detail-header">
                <span className="cordy-detail-icon" data-origin={catalog.origin}>
                    <CordyIcon name={catalog.icon} size={34} />
                </span>
                <div className="cordy-detail-heading">
                    <div className="cordy-badges">
                        <span className="cordy-badge" data-origin={catalog.origin}>
                            {ORIGIN_LABELS[catalog.origin]}
                        </span>
                        {catalog.restart && (
                            <span className="cordy-badge cordy-badge-warning">
                                {catalog.restart === "partial" ? "Recarga en algunos cambios" : "Requiere recargar Discord"}
                            </span>
                        )}
                        {activeModuleConflicts.length > 0 && (
                            <span className="cordy-badge cordy-badge-warning">
                                {activeModuleConflicts.length === 1 ? "1 aviso de compatibilidad" : `${activeModuleConflicts.length} avisos de compatibilidad`}
                            </span>
                        )}
                    </div>
                    <h3>{module.name}</h3>
                    <p>{module.description}</p>
                    <div className="cordy-detail-meta">
                        <span className="cordy-meta-chip">
                            <span>ID</span>
                            <code>{module.id}</code>
                        </span>
                        <span className="cordy-meta-chip">
                            <span>Ajustes</span>
                            <strong>{genericSettings.length > 0 ? genericSettings.length : catalog.ownSettings ? "Panel propio" : "Ninguno"}</strong>
                        </span>
                    </div>
                </div>
                <div className="cordy-detail-toggle">
                    <CordySwitch
                        checked={enabled}
                        onChange={next => setModuleEnabled(module, next)}
                        label={`${enabled ? "Desactivar" : "Activar"} ${module.name}`}
                        size="lg"
                    />
                    <span data-enabled={enabled}>{enabled ? "Activado" : "Desactivado"}</span>
                </div>
            </header>

            {!enabled && (
                <div className="cordy-state-banner" data-tone="muted">
                    <CordyIcon name="info" size={21} />
                    <span>
                        Este módulo está desactivado y no ejecuta ninguna función. Puedes revisar o preparar su configuración
                        y activarlo cuando quieras con el interruptor.
                    </span>
                </div>
            )}

            {catalog.restart && (
                <div className="cordy-state-banner" data-tone="warning">
                    <CordyIcon name="alert" size={21} />
                    <span>
                        {catalog.restart === "partial"
                            ? "Algunas partes de este módulo usan parches estáticos de Discord: si lo activas o desactivas con Discord abierto, puede hacer falta recargar Discord para aplicar esos cambios."
                            : "Este módulo usa parches estáticos de Discord: si lo activas o desactivas con Discord abierto, recarga Discord para aplicar o retirar todos sus cambios."}
                    </span>
                </div>
            )}

            {genericSettings.length > 0 && (
                <section className="cordy-settings-card">
                    <button
                        type="button"
                        className="cordy-settings-toggle"
                        aria-expanded={settingsOpen}
                        onClick={() => setSettingsOpen(open => !open)}
                    >
                        <span className="cordy-settings-title">
                            <CordyIcon name="sliders" size={22} />
                            <span>Ajustes del módulo</span>
                            <span className="cordy-count">{genericSettings.length}</span>
                        </span>
                        <span className="cordy-settings-action">
                            {settingsOpen ? "Ocultar" : "Mostrar"}
                            <CordyIcon name="chevronDown" size={19} className={settingsOpen ? "cordy-chevron cordy-chevron-open" : "cordy-chevron"} />
                        </span>
                    </button>
                    {settingsOpen && (
                        <div className="cordy-settings-body">
                            <ModuleSettings settings={catalog.settings} />
                        </div>
                    )}
                </section>
            )}

            <div className="cordy-module-body">
                {module.render()}
            </div>
        </article>
    );
}

export default function CordyPanel() {
    settings.use();
    const [activeId, setActiveId] = useState(modules[0]?.id ?? "");
    const [detailOpen, setDetailOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [originFilter, setOriginFilter] = useState<OriginFilter>("all");
    const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
    const [conflictsOpen, setConflictsOpen] = useState(true);

    const conflicts = getActiveConflicts();
    const actionableConflicts = conflicts.filter(conflict => conflict.moduleEnabled && conflict.severity !== "info");
    const activeModules = modules.filter(module => isModuleEnabled(module)).length;
    const activePercent = modules.length > 0 ? Math.round((activeModules / modules.length) * 100) : 0;

    const originCounts: Record<ModuleOrigin, number> = { cordy: 0, community: 0, ported: 0 };
    for (const module of modules) {
        const origin = getCatalogEntry(module.id).origin;
        originCounts[origin]++;
    }

    const needle = normalizeText(query.trim());
    const filteredModules = modules.filter(module => {
        const catalog = getCatalogEntry(module.id);
        if (originFilter !== "all" && catalog.origin !== originFilter) return false;
        if (statusFilter === "active" && !isModuleEnabled(module)) return false;
        if (statusFilter === "inactive" && isModuleEnabled(module)) return false;
        if (needle && !SEARCH_INDEX.get(module.id)?.includes(needle)) return false;
        return true;
    });

    const activeModule = modules.find(module => module.id === activeId) ?? modules[0];
    const hasFilters = query.trim() !== "" || originFilter !== "all" || statusFilter !== "all";

    function resetFilters() {
        setQuery("");
        setOriginFilter("all");
        setStatusFilter("all");
    }

    return (
        <div className="cordy-panel" data-detail-open={detailOpen}>
            <header className="cordy-hero">
                <div className="cordy-hero-glow" aria-hidden="true" />
                <div className="cordy-hero-main">
                    <CordyLogo size={68} />
                    <div className="cordy-hero-copy">
                        <span className="cordy-hero-eyebrow">Suite modular para Vencord</span>
                        <h2>Cordy</h2>
                        <p>
                            Activa solo los módulos que necesites, revisa su compatibilidad y configura cada uno desde su ficha,
                            sin registros de plugins adicionales ni cambios en otros plugins.
                        </p>
                    </div>
                    <div className="cordy-stats">
                        <div className="cordy-stat">
                            <strong>{activeModules}<span>/{modules.length}</span></strong>
                            <span>módulos activos</span>
                        </div>
                        <div className="cordy-stat" data-tone={actionableConflicts.length > 0 ? "warning" : "ok"}>
                            <strong>{actionableConflicts.length}</strong>
                            <span>{actionableConflicts.length === 1 ? "aviso pendiente" : "avisos pendientes"}</span>
                        </div>
                    </div>
                </div>
                <div className="cordy-hero-progress" aria-hidden="true">
                    <span style={{ width: `${activePercent}%` }} />
                </div>
            </header>

            {conflicts.length > 0 && (
                <section className="cordy-conflicts" data-open={conflictsOpen}>
                    <div className="cordy-conflicts-head">
                        <button
                            type="button"
                            className="cordy-conflicts-toggle"
                            aria-expanded={conflictsOpen}
                            onClick={() => setConflictsOpen(open => !open)}
                        >
                            <span className="cordy-conflicts-title">
                                <span className="cordy-conflicts-icon" data-tone={actionableConflicts.length > 0 ? "warning" : "info"}>
                                    <CordyIcon name={actionableConflicts.length > 0 ? "alert" : "shield"} size={21} />
                                </span>
                                <span>Compatibilidad con otros plugins</span>
                                <span className="cordy-count">{conflicts.length}</span>
                                {actionableConflicts.length > 0 && (
                                    <span className="cordy-pill-warning">
                                        {actionableConflicts.length} por resolver
                                    </span>
                                )}
                            </span>
                            <CordyIcon
                                name="chevronDown"
                                size={20}
                                className={conflictsOpen ? "cordy-chevron cordy-chevron-open" : "cordy-chevron"}
                            />
                        </button>
                        {actionableConflicts.length > 0 && (
                            <button
                                type="button"
                                className="cordy-btn cordy-btn-secondary cordy-btn-sm"
                                onClick={() => {
                                    for (const conflict of actionableConflicts) disableModule(conflict.moduleId);
                                }}
                            >
                                Aplicar configuración de menos conflictos
                            </button>
                        )}
                    </div>
                    {conflictsOpen && (
                        <div className="cordy-conflicts-body">
                            <p className="cordy-conflicts-intro">
                                Cordy solo añade sus propios adornos y peticiones; no modifica ni desactiva otros plugins. Estos avisos
                                aparecen cuando hay otro plugin activo que puede hacer lo mismo o solaparse.
                            </p>
                            <div className="cordy-conflict-list">
                                {conflicts.map((conflict, index) => (
                                    <ConflictCard key={`${conflict.moduleId}-${conflict.plugin}-${index}`} conflict={conflict} />
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            )}

            <div className="cordy-layout">
                <aside className="cordy-sidebar" aria-label="Lista de módulos de Cordy">
                    <div className="cordy-search">
                        <CordyIcon name="search" size={21} className="cordy-search-icon" />
                        <input
                            className="cordy-search-input"
                            type="search"
                            value={query}
                            onChange={event => setQuery(event.currentTarget.value)}
                            placeholder="Buscar módulo, etiqueta o ajuste…"
                            aria-label="Buscar módulos"
                            spellCheck={false}
                        />
                        {query && (
                            <button
                                type="button"
                                className="cordy-search-clear"
                                aria-label="Borrar búsqueda"
                                onClick={() => setQuery("")}
                            >
                                <CordyIcon name="close" size={17} />
                            </button>
                        )}
                    </div>

                    <div className="cordy-origin-tabs" role="group" aria-label="Filtrar por origen">
                        <button
                            type="button"
                            className="cordy-origin-tab"
                            data-active={originFilter === "all"}
                            aria-pressed={originFilter === "all"}
                            onClick={() => setOriginFilter("all")}
                        >
                            Todos
                            <span className="cordy-tab-count">{modules.length}</span>
                        </button>
                        {ORIGIN_GROUPS.map(group => (
                            <button
                                key={group.origin}
                                type="button"
                                className="cordy-origin-tab"
                                data-active={originFilter === group.origin}
                                aria-pressed={originFilter === group.origin}
                                title={group.description}
                                onClick={() => setOriginFilter(group.origin)}
                            >
                                {ORIGIN_FILTER_LABELS[group.origin]}
                                <span className="cordy-tab-count">{originCounts[group.origin]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="cordy-status-filter" role="group" aria-label="Filtrar por estado">
                        {STATUS_FILTERS.map(filter => (
                            <button
                                key={filter.id}
                                type="button"
                                className="cordy-status-chip"
                                data-active={statusFilter === filter.id}
                                aria-pressed={statusFilter === filter.id}
                                onClick={() => setStatusFilter(filter.id)}
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>

                    <div className="cordy-module-list">
                        {filteredModules.length === 0 && (
                            <div className="cordy-empty-list">
                                <span className="cordy-empty-icon">
                                    <CordyIcon name="search" size={28} />
                                </span>
                                <strong>Sin resultados</strong>
                                <p>No hay módulos que coincidan con los filtros seleccionados.</p>
                                {hasFilters && (
                                    <button type="button" className="cordy-btn cordy-btn-secondary cordy-btn-sm" onClick={resetFilters}>
                                        Limpiar filtros
                                    </button>
                                )}
                            </div>
                        )}
                        {ORIGIN_GROUPS.map(group => {
                            const items = filteredModules.filter(module => getCatalogEntry(module.id).origin === group.origin);
                            if (items.length === 0) return null;

                            return (
                                <div key={group.origin} className="cordy-module-group">
                                    <div className="cordy-group-heading">
                                        <span>{group.title}</span>
                                        <span className="cordy-count">{items.length}</span>
                                    </div>
                                    {items.map(module => {
                                        const catalog = getCatalogEntry(module.id);
                                        const enabled = isModuleEnabled(module);
                                        const selected = activeModule?.id === module.id;

                                        return (
                                            <div
                                                key={module.id}
                                                className="cordy-module-item"
                                                data-active={selected}
                                                data-enabled={enabled}
                                            >
                                                <button
                                                    type="button"
                                                    className="cordy-module-main"
                                                    aria-pressed={selected}
                                                    onClick={() => {
                                                        setActiveId(module.id);
                                                        setDetailOpen(true);
                                                    }}
                                                >
                                                    <span className="cordy-module-icon" data-origin={catalog.origin}>
                                                        <CordyIcon name={catalog.icon} size={20} />
                                                    </span>
                                                    <span className="cordy-module-text">
                                                        <span className="cordy-module-name">{module.name}</span>
                                                        <span className="cordy-module-desc">{module.description}</span>
                                                    </span>
                                                </button>
                                                <CordySwitch
                                                    checked={enabled}
                                                    onChange={next => setModuleEnabled(module, next)}
                                                    label={`${enabled ? "Desactivar" : "Activar"} ${module.name}`}
                                                    size="sm"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </aside>

                <main className="cordy-detail-pane">
                    {activeModule ? (
                        <>
                            <button type="button" className="cordy-detail-back" onClick={() => setDetailOpen(false)}>
                                <CordyIcon name="chevronLeft" size={20} />
                                <span>Volver a módulos</span>
                            </button>
                            <ModuleDetail
                                key={activeModule.id}
                                module={activeModule}
                                enabled={isModuleEnabled(activeModule)}
                                conflicts={conflicts}
                            />
                        </>
                    ) : (
                        <div className="cordy-empty-detail">
                            <CordyIcon name="sparkles" size={34} />
                            <p>No hay módulos registrados todavía.</p>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
