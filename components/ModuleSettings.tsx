/*
 * Cordy, una suite de add-ons para Vencord
 * Controles propios para editar los ajustes de cada módulo dentro del panel.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { OptionType } from "@utils/types";
import { useEffect, useState } from "@webpack/common";
import type { CSSProperties, ReactNode } from "react";

import { settings } from "../settings";
import { CordySwitch } from "./CordySwitch";
import { CordyIcon } from "./icons";

interface SettingDefinition {
    type: OptionType;
    displayName?: string;
    description?: string;
    default?: any;
    options?: { label: string; value: string | number | boolean; default?: boolean; }[];
    markers?: number[];
    stickToMarkers?: boolean;
    multiline?: boolean;
    placeholder?: string;
    min?: number;
    max?: number;
    componentProps?: Record<string, any>;
}

export interface ResolvedSetting {
    key: string;
    def: SettingDefinition;
    name: string;
    description: string;
}

export function getSettingDefinition(key: string): SettingDefinition | undefined {
    return (settings.def as Record<string, SettingDefinition>)[key];
}

function cleanSettingName(name: string, fallback: string): string {
    const text = name || fallback;
    const separator = text.indexOf(": ");
    if (separator > 0) {
        const prefix = text.slice(0, separator);
        if (/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][\wÁÉÍÓÚÜÑáéíóúüñ .-]*$/.test(prefix)) {
            return text.slice(separator + 2);
        }
    }
    return text;
}

export function resolveSettings(keys: string[]): ResolvedSetting[] {
    const result: ResolvedSetting[] = [];
    for (const key of keys) {
        const def = getSettingDefinition(key);
        if (!def || def.type === OptionType.CUSTOM) continue;
        result.push({
            key,
            def,
            name: cleanSettingName(def.displayName ?? "", key),
            description: def.description ?? ""
        });
    }
    return result;
}

function readValue(key: string, def: SettingDefinition): any {
    const store = settings.store as Record<string, any>;
    if (store[key] !== undefined) return store[key];
    if (def.type === OptionType.SELECT) {
        return def.options?.find(option => option.default)?.value ?? def.options?.[0]?.value;
    }
    return def.default;
}

function writeValue(key: string, value: unknown): void {
    (settings.store as Record<string, unknown>)[key] = value;
}

function computeSliderStep(markers: number[], stickToMarkers?: boolean): number {
    const sorted = [...markers].sort((a, b) => a - b);
    if (sorted.length < 2) return 1;

    let minDiff = Number.POSITIVE_INFINITY;
    for (let index = 1; index < sorted.length; index++) {
        const diff = sorted[index] - sorted[index - 1];
        if (diff > 0 && diff < minDiff) minDiff = diff;
    }

    if (!Number.isFinite(minDiff)) return 1;
    if (stickToMarkers) return minDiff;
    if (sorted.every(Number.isInteger)) return 1;
    return minDiff;
}

function formatSliderValue(value: number): string {
    if (Number.isInteger(value)) return String(value);
    return String(Number(value.toFixed(2)));
}

function BooleanControl({ setting, value }: { setting: ResolvedSetting; value: boolean; }) {
    function toggle() {
        writeValue(setting.key, !value);
    }

    return (
        <div className="cordy-setting" data-type="boolean">
            <button type="button" className="cordy-setting-info cordy-setting-clickable" onClick={toggle}>
                <span className="cordy-setting-name">{setting.name}</span>
                {setting.description && <span className="cordy-setting-desc">{setting.description}</span>}
            </button>
            <CordySwitch checked={value} onChange={next => writeValue(setting.key, next)} label={setting.name} />
        </div>
    );
}

function SelectControl({ setting, value }: { setting: ResolvedSetting; value: any; }) {
    const options = setting.def.options ?? [];
    if (options.length <= 3) {
        return (
            <div className="cordy-segment" role="group" aria-label={setting.name}>
                {options.map(option => (
                    <button
                        key={String(option.value)}
                        type="button"
                        className="cordy-segment-btn"
                        data-active={option.value === value}
                        aria-pressed={option.value === value}
                        onClick={() => writeValue(setting.key, option.value)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
        );
    }

    return (
        <div className="cordy-select-wrap">
            <select
                className="cordy-select"
                aria-label={setting.name}
                value={String(value ?? "")}
                onChange={event => {
                    const raw = event.currentTarget.value;
                    const match = options.find(option => String(option.value) === raw);
                    writeValue(setting.key, match ? match.value : raw);
                }}
            >
                {options.map(option => (
                    <option key={String(option.value)} value={String(option.value)}>
                        {option.label}
                    </option>
                ))}
            </select>
            <CordyIcon name="chevronDown" size={16} className="cordy-select-chevron" />
        </div>
    );
}

function TextControl({ setting, value }: { setting: ResolvedSetting; value: any; }) {
    const props = setting.def.componentProps ?? {};
    const isPassword = props.type === "password";
    const [revealed, setRevealed] = useState(false);
    const text = value == null ? "" : String(value);
    const placeholder = setting.def.placeholder ?? props.placeholder ?? "Escribe un valor…";

    if (setting.def.multiline) {
        return (
            <textarea
                className="cordy-textarea"
                aria-label={setting.name}
                rows={Number(props.rows) || 3}
                placeholder={placeholder}
                value={text}
                spellCheck={false}
                onChange={event => writeValue(setting.key, event.currentTarget.value)}
            />
        );
    }

    return (
        <div className={isPassword ? "cordy-input-row" : undefined}>
            <input
                className="cordy-input"
                type={isPassword && !revealed ? "password" : (props.type === "url" ? "url" : "text")}
                aria-label={setting.name}
                placeholder={placeholder}
                value={text}
                autoComplete={props.autoComplete ?? "off"}
                spellCheck={false}
                onChange={event => writeValue(setting.key, event.currentTarget.value)}
            />
            {isPassword && (
                <button type="button" className="cordy-ghost-btn" onClick={() => setRevealed(current => !current)}>
                    {revealed ? "Ocultar" : "Mostrar"}
                </button>
            )}
        </div>
    );
}

function ColorControl({ setting, value }: { setting: ResolvedSetting; value: any; }) {
    const text = value == null ? "" : String(value);
    const normalized = /^#[0-9a-f]{6}$/i.test(text) ? text : "#5865f2";

    return (
        <div className="cordy-color-row">
            <label className="cordy-color-swatch" style={{ backgroundColor: normalized }}>
                <input
                    type="color"
                    aria-label={`${setting.name}: selector de color`}
                    value={normalized}
                    onChange={event => writeValue(setting.key, event.currentTarget.value)}
                />
            </label>
            <input
                className="cordy-input cordy-mono"
                type="text"
                aria-label={setting.name}
                placeholder="#rrggbb o vacío"
                value={text}
                spellCheck={false}
                onChange={event => writeValue(setting.key, event.currentTarget.value)}
            />
        </div>
    );
}

function NumberControl({ setting, value }: { setting: ResolvedSetting; value: any; }) {
    const [draft, setDraft] = useState(value == null ? "" : String(value));

    useEffect(() => {
        setDraft(value == null ? "" : String(value));
    }, [value]);

    const min = setting.def.min;
    const max = setting.def.max;
    const parsed = Number(draft);
    const invalid = draft.trim() !== "" && (!Number.isFinite(parsed)
        || (min != null && parsed < min)
        || (max != null && parsed > max));

    return (
        <div className="cordy-number-wrap">
            <input
                className="cordy-input"
                type="number"
                aria-label={setting.name}
                aria-invalid={invalid}
                data-invalid={invalid}
                min={min}
                max={max}
                value={draft}
                onChange={event => {
                    const raw = event.currentTarget.value;
                    setDraft(raw);
                    const next = Number(raw);
                    if (raw.trim() !== "" && Number.isFinite(next)
                        && (min == null || next >= min)
                        && (max == null || next <= max)) {
                        writeValue(setting.key, next);
                    }
                }}
            />
            {(min != null || max != null) && (
                <span className="cordy-number-hint">
                    {min != null && max != null ? `${min} – ${max}` : min != null ? `Mín. ${min}` : `Máx. ${max}`}
                </span>
            )}
        </div>
    );
}

function SliderControl({ setting, value }: { setting: ResolvedSetting; value: any; }) {
    const markers = setting.def.markers?.length ? setting.def.markers : [0, 1];
    const min = markers[0];
    const max = markers[markers.length - 1];
    const numeric = Number(value);
    const current = Number.isFinite(numeric) ? numeric : Number(setting.def.default ?? min);
    const step = computeSliderStep(markers, setting.def.stickToMarkers);
    const percent = max > min ? Math.min(100, Math.max(0, ((current - min) / (max - min)) * 100)) : 0;

    return (
        <div className="cordy-range-row">
            <input
                className="cordy-range"
                type="range"
                aria-label={setting.name}
                min={min}
                max={max}
                step={step}
                value={current}
                style={{ "--cordy-range-fill": `${percent}%` } as CSSProperties}
                onChange={event => {
                    const next = Number(event.currentTarget.value);
                    if (Number.isFinite(next)) writeValue(setting.key, next);
                }}
            />
            <span className="cordy-range-value">{formatSliderValue(current)}</span>
        </div>
    );
}

function SettingRow({ setting }: { setting: ResolvedSetting; }) {
    const value = readValue(setting.key, setting.def);

    if (setting.def.type === OptionType.BOOLEAN) {
        return <BooleanControl setting={setting} value={value === true} />;
    }

    let control: ReactNode;
    if (setting.def.type === OptionType.SELECT) {
        control = <SelectControl setting={setting} value={value} />;
    } else if (setting.def.type === OptionType.SLIDER) {
        control = <SliderControl setting={setting} value={value} />;
    } else if (setting.def.type === OptionType.NUMBER || setting.def.type === OptionType.BIGINT) {
        control = <NumberControl setting={setting} value={value} />;
    } else if (setting.key.endsWith("Color")) {
        control = <ColorControl setting={setting} value={value} />;
    } else {
        control = <TextControl setting={setting} value={value} />;
    }

    return (
        <div className="cordy-setting" data-type="field">
            <div className="cordy-setting-info">
                <span className="cordy-setting-name">{setting.name}</span>
                {setting.description && <span className="cordy-setting-desc">{setting.description}</span>}
            </div>
            <div className="cordy-setting-control">{control}</div>
        </div>
    );
}

export function ModuleSettings({ settings: keys }: { settings: string[]; }) {
    const resolved = resolveSettings(keys);
    if (!resolved.length) return null;

    return (
        <div className="cordy-settings-list">
            {resolved.map(setting => (
                <SettingRow key={setting.key} setting={setting} />
            ))}
        </div>
    );
}
