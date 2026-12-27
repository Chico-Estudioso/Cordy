/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: panel de diseño y vista previa.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Divider } from "@components/Divider";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";
import { useEffect, useState } from "@webpack/common";
import type { CSSProperties } from "react";

import { settings } from "../../../settings";
import { clamp, contrastText, normalizeHex, withAlpha } from "../colors";
import { getOverlayState, OVERLAY_DEFINITIONS } from "../overlays";
import {
    COLOR_FIELDS,
    COLOR_PRESETS,
    CUSTOM_PRESET_ID,
    EMOJI_POSITIONS,
    getColorPreset,
    getEmojiPosition,
    getIconAnimation,
    getIconTemplate,
    ICON_ANIMATIONS,
    ICON_TEMPLATES,
    ORIGINAL_PALETTE,
    svgToDataUri,
    type ColorPalette
} from "../presets";
import { resolvePalette, sanitizeImageUrl } from "../theme";

function readNumberSetting(store: Record<string, any>, key: string, fallback: number): number {
    const raw = store[key];
    if (raw === undefined || raw === null || raw === "") return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function writeSetting(key: string, value: unknown): void {
    (settings.store as Record<string, unknown>)[key] = value;
}

function writePaletteFields(palette: ColorPalette): void {
    for (const field of COLOR_FIELDS) {
        writeSetting(field.key, palette[field.prop]);
    }
}

function ColorField({ label, value, onChange, fallback = "#000000" }: {
    label: string;
    value: string;
    onChange(value: string): void;
    fallback?: string;
}) {
    const [draft, setDraft] = useState(value ?? "");

    useEffect(() => {
        setDraft(value ?? "");
    }, [value]);

    const normalized = normalizeHex(value);

    return (
        <div className="cordy-design-color-field">
            <input
                type="color"
                aria-label={label}
                value={normalized ?? fallback}
                onChange={event => {
                    const next = event.currentTarget.value;
                    setDraft(next);
                    onChange(next);
                }}
            />
            <div className="cordy-design-color-label">
                <span>{label}</span>
                <input
                    type="text"
                    aria-label={`${label} en hexadecimal`}
                    value={draft}
                    maxLength={7}
                    spellCheck={false}
                    onChange={event => {
                        const next = event.currentTarget.value;
                        setDraft(next);
                        const valid = normalizeHex(next);
                        if (valid) onChange(valid);
                    }}
                    onBlur={() => {
                        if (!normalizeHex(draft)) setDraft(value ?? "");
                    }}
                />
            </div>
        </div>
    );
}

function SliderField({ label, value, min, max, step, format, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    format(value: number): string;
    onChange(value: number): void;
}) {
    return (
        <div className="cordy-design-slider">
            <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={event => onChange(Number(event.currentTarget.value))}
            />
            <span className="cordy-design-slider-value">{format(value)}</span>
        </div>
    );
}

function ToggleChip({ active, onClick, children }: { active: boolean; onClick(): void; children: string; }) {
    return (
        <Button size="small" variant={active ? "primary" : "secondary"} onClick={onClick}>
            {children}
        </Button>
    );
}

export default function PersonalizacionPanel() {
    const store = settings.use() as Record<string, any>;
    const enabled = store.enablePersonalizacion === true;
    const palette = resolvePalette(store);
    const activePreset = String(store.uiColorPreset ?? ORIGINAL_PALETTE.id);
    const iconColorRaw = String(store.iconColor ?? "");
    const iconColor = normalizeHex(iconColorRaw);
    const iconTemplate = getIconTemplate(store.iconTemplate);
    const iconScale = clamp(readNumberSetting(store, "iconScale", 1), 0.5, 1.8);
    const iconAnimation = getIconAnimation(store.iconAnimation);
    const glowEnabled = store.iconGlow === true;
    const glowStrength = glowEnabled ? clamp(readNumberSetting(store, "iconGlowStrength", 10), 0, 40) : 0;
    const glowColor = normalizeHex(store.iconGlowColor) ?? iconColor ?? palette.accent;
    const customImage = sanitizeImageUrl(store.iconCustomImage);
    const overlayState = getOverlayState(store);
    const opacity = clamp(readNumberSetting(store, "iconOverlayOpacity", 100), 10, 100);
    const emoji = String(store.iconOverlayEmoji ?? "");
    const emojiPosition = getEmojiPosition(store.iconOverlayEmojiPosition);
    const radius = clamp(readNumberSetting(store, "uiRadius", 0), 0, 24);
    const customCss = String(store.uiCustomCss ?? "");
    const previewScale = iconScale;
    const previewGlow = glowStrength > 0
        ? `drop-shadow(0 0 ${Math.min(24, glowStrength)}px ${withAlpha(glowColor, 0.85)})`
        : "none";
    const previewRadius = Math.max(4, radius);

    const selectPreset = (id: string) => {
        if (id === CUSTOM_PRESET_ID) {
            writePaletteFields(resolvePalette(settings.store));
            writeSetting("uiColorPreset", CUSTOM_PRESET_ID);
            return;
        }

        const preset = getColorPreset(id) ?? ORIGINAL_PALETTE;
        writePaletteFields(preset);
        writeSetting("uiColorPreset", preset.id);
    };

    const updatePaletteColor = (fieldKey: string, prop: keyof ColorPalette, value: string) => {
        const current = resolvePalette(settings.store);
        writePaletteFields(current);
        writeSetting(fieldKey, value);
        writeSetting("uiColorPreset", CUSTOM_PRESET_ID);
    };

    const resetIcon = () => {
        writeSetting("iconTemplate", "original");
        writeSetting("iconCustomImage", "");
        writeSetting("iconColor", "");
        writeSetting("iconScale", 1);
        writeSetting("iconGlow", false);
        writeSetting("iconGlowColor", "");
        writeSetting("iconGlowStrength", 10);
        writeSetting("iconAnimation", "none");
        for (const overlay of OVERLAY_DEFINITIONS) {
            writeSetting(overlay.key, false);
        }
        writeSetting("iconOverlayEmoji", "");
        writeSetting("iconOverlayEmojiPosition", "top-right");
        writeSetting("iconOverlayOpacity", 100);
    };

    const resetColors = () => {
        selectPreset(ORIGINAL_PALETTE.id);
        writeSetting("uiAccentGradient", true);
        writeSetting("uiRadius", 0);
        writeSetting("uiCustomCss", "");
    };

    let previewIcon;
    if (iconTemplate.id === "personalizado" && customImage) {
        previewIcon = (
            <div
                className="cordy-preview-icon-image"
                style={{ backgroundImage: `url("${customImage.replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}")` }}
            />
        );
    } else if (iconTemplate.svg) {
        const mask = `url("${svgToDataUri(iconTemplate.svg)}")`;
        previewIcon = (
            <div
                className="cordy-preview-icon-swatch"
                style={{
                    backgroundColor: iconColor ?? palette.text,
                    WebkitMaskImage: mask,
                    maskImage: mask
                }}
            />
        );
    } else {
        previewIcon = (
            <div className="cordy-preview-icon-original">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 3 3 10.5V21h6v-6h6v6h6V10.5L12 3z" />
                </svg>
            </div>
        );
    }

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h3">Personalización</Heading>
                <Paragraph>
                    Personaliza el icono de Discord de la barra de servidores con plantillas, imagen propia, color, brillo,
                    animaciones y capas decorativas, y rediseña los colores de la interfaz con paletas editables, bordes y CSS propio.
                </Paragraph>
            </Flex>

            <Card variant={enabled ? "info" : "warning"}>
                <Flex flexDirection="column" gap="0.4em">
                    <Text size="sm">
                        Estado actual: <strong>{enabled ? "activado" : "desactivado"}</strong>.
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Este módulo es de Cordy y viene desactivado por defecto. Mientras está desactivado, el panel sirve como
                        vista previa y taller de diseño, pero no modifica Discord ni inyecta estilos. Al activarlo, todo se aplica
                        al instante y se limpia por completo al desactivarlo.
                    </Text>
                    <Flex gap="0.5em" flexWrap="wrap" alignItems="center">
                        <Button
                            size="small"
                            variant={enabled ? "dangerSecondary" : "primary"}
                            onClick={() => writeSetting("enablePersonalizacion", !enabled)}
                        >
                            {enabled ? "Desactivar módulo" : "Activar módulo"}
                        </Button>
                        <Text size="xs" style={{ color: "var(--text-muted)" }}>
                            Las opciones detalladas también están en Ajustes → Vencord → Plugins → Cordy.
                        </Text>
                    </Flex>
                </Flex>
            </Card>

            <Card variant="info">
                <Flex flexDirection="column" gap="0.55em">
                    <Heading tag="h4">Vista previa en vivo</Heading>
                    <div className="cordy-preview">
                        <div className="cordy-preview-window" style={{ borderRadius: previewRadius }}>
                            <div className="cordy-preview-sidebar" style={{ background: palette.surface }}>
                                <div
                                    className="cordy-preview-icon-box"
                                    data-animation={iconAnimation}
                                    style={{
                                        "--cordy-preview-scale": String(previewScale),
                                        "--cordy-design-icon-color": iconColor ?? palette.text
                                    } as CSSProperties}
                                >
                                    <div className="cordy-preview-icon" style={{ color: iconColor ?? palette.text, filter: previewGlow }}>
                                        {previewIcon}
                                    </div>
                                    {overlayState.active && (
                                        <div
                                            className="cordy-icon-overlay-layer"
                                            style={{ opacity: overlayState.opacity }}
                                            dangerouslySetInnerHTML={{ __html: overlayState.markup }}
                                        />
                                    )}
                                </div>
                                <div className="cordy-preview-server" style={{ background: palette.accent }} />
                                <div className="cordy-preview-server" style={{ background: palette.accent2 }} />
                                <div className="cordy-preview-server" style={{ background: palette.muted }} />
                            </div>
                            <div className="cordy-preview-chat" style={{ background: palette.bg, color: palette.text }}>
                                <div className="cordy-preview-header">
                                    <span># diseño</span>
                                    <span
                                        className="cordy-preview-badge"
                                        style={{ background: withAlpha(palette.success, 0.18), color: palette.success }}
                                    >
                                        En línea
                                    </span>
                                </div>
                                <div className="cordy-preview-line">
                                    <div className="cordy-preview-avatar" style={{ background: palette.accent2 }} />
                                    <div className="cordy-preview-bubble" style={{ background: palette.elevated }}>
                                        ¡Hola! Así se ve tu paleta en el chat.
                                    </div>
                                </div>
                                <div className="cordy-preview-line">
                                    <div className="cordy-preview-avatar" style={{ background: palette.warning }} />
                                    <div className="cordy-preview-bubble" style={{ background: palette.elevated }}>
                                        Prueba plantillas y capas decorativas en el icono.
                                    </div>
                                </div>
                                <div className="cordy-preview-actions">
                                    <span
                                        className="cordy-preview-button"
                                        style={{
                                            background: store.uiAccentGradient === false
                                                ? palette.accent
                                                : `linear-gradient(135deg, ${palette.accent}, ${palette.accent2})`,
                                            color: contrastText(palette.accent)
                                        }}
                                    >
                                        Aceptar
                                    </span>
                                    <span
                                        className="cordy-preview-button"
                                        style={{ background: withAlpha(palette.danger, 0.18), color: palette.danger }}
                                    >
                                        Peligro
                                    </span>
                                    <span
                                        className="cordy-preview-button"
                                        style={{ background: withAlpha(palette.warning, 0.18), color: palette.warning }}
                                    >
                                        Aviso
                                    </span>
                                </div>
                                <div
                                    className="cordy-preview-input"
                                    style={{ background: palette.elevated, color: palette.muted, borderRadius: previewRadius }}
                                >
                                    Escribe un mensaje...
                                </div>
                            </div>
                        </div>
                    </div>
                </Flex>
            </Card>

            <Card>
                <Flex flexDirection="column" gap="0.65em" className="cordy-design-section">
                    <Flex justifyContent="space-between" alignItems="flex-end" gap="0.75em" flexWrap="wrap">
                        <Flex flexDirection="column" gap="0.15em">
                            <Heading tag="h4">Icono de Discord</Heading>
                            <Text size="xs" style={{ color: "var(--text-muted)" }}>
                                Reemplaza el icono de inicio de la barra de servidores y permite pintar capas por encima.
                            </Text>
                        </Flex>
                        <Button size="small" variant="secondary" onClick={resetIcon}>Restablecer icono</Button>
                    </Flex>

                    <Text size="xs" style={{ color: "var(--text-muted)" }}>Plantilla</Text>
                    <div className="cordy-design-grid">
                        {ICON_TEMPLATES.map(template => {
                            const mask = template.svg ? `url("${svgToDataUri(template.svg)}")` : undefined;
                            return (
                                <button
                                    key={template.id}
                                    type="button"
                                    className="cordy-design-icon-option"
                                    data-active={String(iconTemplate.id === template.id)}
                                    style={{ "--cordy-design-icon-color": iconColor ?? palette.text } as CSSProperties}
                                    onClick={() => writeSetting("iconTemplate", template.id)}
                                >
                                    {template.id === "original" ? (
                                        <span className="cordy-design-icon-swatch cordy-design-icon-swatch-original">D</span>
                                    ) : template.svg ? (
                                        <span
                                            className="cordy-design-icon-swatch"
                                            style={{ WebkitMaskImage: mask, maskImage: mask }}
                                        />
                                    ) : (
                                        <span className="cordy-design-icon-swatch cordy-design-icon-swatch-original">IMG</span>
                                    )}
                                    <span>{template.name}</span>
                                </button>
                            );
                        })}
                    </div>

                    {iconTemplate.id === "personalizado" && (
                        <Flex flexDirection="column" gap="0.3em">
                            <Text size="xs" style={{ color: "var(--text-muted)" }}>
                                URL http(s) o data URI de la imagen (cuadrada y con fondo transparente recomendado).
                            </Text>
                            <input
                                className="cordy-design-input"
                                type="text"
                                aria-label="URL de la imagen propia del icono"
                                placeholder="https://ejemplo.com/icono.png o data:image/png;base64,..."
                                value={String(store.iconCustomImage ?? "")}
                                onChange={event => writeSetting("iconCustomImage", event.currentTarget.value)}
                            />
                            {!customImage && String(store.iconCustomImage ?? "").trim() && (
                                <span className="cordy-design-warning">
                                    La URL no es válida. Usa una dirección http(s) o data:image.
                                </span>
                            )}
                        </Flex>
                    )}

                    <Flex gap="0.75em" flexWrap="wrap" alignItems="center">
                        <Flex alignItems="center" gap="0.45em">
                            <input
                                type="color"
                                aria-label="Color del icono"
                                value={iconColor ?? palette.text}
                                onChange={event => writeSetting("iconColor", event.currentTarget.value)}
                            />
                            <Text size="xs">Color del icono: {iconColorRaw.trim() ? iconColorRaw : "hereda el color original"}</Text>
                            {iconColorRaw.trim() && (
                                <Button size="small" variant="secondary" onClick={() => writeSetting("iconColor", "")}>
                                    Heredar color original
                                </Button>
                            )}
                        </Flex>
                    </Flex>

                    <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                        <Text size="xs">Escala</Text>
                        <SliderField
                            label="Escala del icono"
                            value={iconScale}
                            min={0.6}
                            max={1.6}
                            step={0.05}
                            format={value => `${value.toFixed(2)}×`}
                            onChange={value => writeSetting("iconScale", value)}
                        />
                    </Flex>

                    <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                        <Text size="xs">Brillo</Text>
                        <ToggleChip active={store.iconGlow === true} onClick={() => writeSetting("iconGlow", store.iconGlow !== true)}>
                            {store.iconGlow === true ? "Activado" : "Desactivado"}
                        </ToggleChip>
                        <ColorField
                            label="Color del brillo"
                            value={String(store.iconGlowColor ?? "")}
                            fallback={glowColor}
                            onChange={value => writeSetting("iconGlowColor", value)}
                        />
                        <SliderField
                            label="Intensidad del brillo"
                            value={glowStrength}
                            min={0}
                            max={40}
                            step={1}
                            format={value => `${value} px`}
                            onChange={value => writeSetting("iconGlowStrength", value)}
                        />
                    </Flex>

                    <Text size="xs" style={{ color: "var(--text-muted)" }}>Animación</Text>
                    <Flex gap="0.4em" flexWrap="wrap">
                        {ICON_ANIMATIONS.map(animation => (
                            <ToggleChip
                                key={animation.id}
                                active={iconAnimation === animation.id}
                                onClick={() => writeSetting("iconAnimation", animation.id)}
                            >
                                {animation.name}
                            </ToggleChip>
                        ))}
                    </Flex>

                    <Divider />

                    <Text size="xs" style={{ color: "var(--text-muted)" }}>Capas decorativas sobre el icono</Text>
                    <Flex gap="0.4em" flexWrap="wrap">
                        {OVERLAY_DEFINITIONS.map(overlay => (
                            <ToggleChip
                                key={overlay.key}
                                active={store[overlay.key] === true}
                                onClick={() => writeSetting(overlay.key, store[overlay.key] !== true)}
                            >
                                {overlay.name}
                            </ToggleChip>
                        ))}
                    </Flex>

                    <Flex gap="0.6em" flexWrap="wrap" alignItems="flex-end">
                        <Flex flexDirection="column" gap="0.25em" style={{ minWidth: 180, flex: "1 1 180px" }}>
                            <Text size="xs" style={{ color: "var(--text-muted)" }}>Emoji o símbolo extra</Text>
                            <input
                                className="cordy-design-input"
                                type="text"
                                aria-label="Emoji o símbolo de la capa extra"
                                placeholder="✨, 👑, 🎀..."
                                maxLength={12}
                                value={emoji}
                                onChange={event => writeSetting("iconOverlayEmoji", event.currentTarget.value)}
                            />
                        </Flex>
                        <Flex flexDirection="column" gap="0.25em">
                            <Text size="xs" style={{ color: "var(--text-muted)" }}>Posición del emoji</Text>
                            <Flex gap="0.35em" flexWrap="wrap">
                                {EMOJI_POSITIONS.map(position => (
                                    <ToggleChip
                                        key={position.id}
                                        active={emojiPosition === position.id}
                                        onClick={() => writeSetting("iconOverlayEmojiPosition", position.id)}
                                    >
                                        {position.name}
                                    </ToggleChip>
                                ))}
                            </Flex>
                        </Flex>
                    </Flex>

                    <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                        <Text size="xs">Opacidad de capas</Text>
                        <SliderField
                            label="Opacidad de las capas decorativas"
                            value={opacity}
                            min={10}
                            max={100}
                            step={5}
                            format={value => `${value} %`}
                            onChange={value => writeSetting("iconOverlayOpacity", value)}
                        />
                    </Flex>
                </Flex>
            </Card>

            <Card>
                <Flex flexDirection="column" gap="0.65em" className="cordy-design-section">
                    <Flex justifyContent="space-between" alignItems="flex-end" gap="0.75em" flexWrap="wrap">
                        <Flex flexDirection="column" gap="0.15em">
                            <Heading tag="h4">Colores de la interfaz</Heading>
                            <Text size="xs" style={{ color: "var(--text-muted)" }}>
                                Elige una paleta o pulsa «Personalizado» y edita cada color por separado.
                            </Text>
                        </Flex>
                        <Button size="small" variant="secondary" onClick={resetColors}>Restablecer colores</Button>
                    </Flex>

                    <div className="cordy-design-preset-grid">
                        {[ORIGINAL_PALETTE, ...COLOR_PRESETS].map(preset => (
                            <button
                                key={preset.id}
                                type="button"
                                className="cordy-design-preset"
                                data-active={String(activePreset === preset.id)}
                                onClick={() => selectPreset(preset.id)}
                            >
                                <span className="cordy-design-preset-swatches">
                                    <i style={{ background: preset.bg }} />
                                    <i style={{ background: preset.surface }} />
                                    <i style={{ background: preset.accent }} />
                                    <i style={{ background: preset.accent2 }} />
                                    <i style={{ background: preset.text }} />
                                </span>
                                <span className="cordy-design-preset-name">{preset.name}</span>
                                <span className="cordy-design-preset-desc">{preset.description}</span>
                            </button>
                        ))}
                        <button
                            type="button"
                            className="cordy-design-preset"
                            data-active={String(activePreset === CUSTOM_PRESET_ID)}
                            onClick={() => selectPreset(CUSTOM_PRESET_ID)}
                        >
                            <span
                                className="cordy-design-preset-swatches"
                                style={{
                                    background: `linear-gradient(135deg, ${palette.bg}, ${palette.accent}, ${palette.accent2})`
                                }}
                            />
                            <span className="cordy-design-preset-name">Personalizado</span>
                            <span className="cordy-design-preset-desc">Usa y edita los diez colores individuales.</span>
                        </button>
                    </div>

                    <Divider />

                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Colores individuales (al editar uno se activa el modo personalizado)
                    </Text>
                    <div className="cordy-design-color-grid">
                        {COLOR_FIELDS.map(field => (
                            <ColorField
                                key={field.key}
                                label={field.label}
                                value={palette[field.prop]}
                                onChange={value => updatePaletteColor(field.key, field.prop, value)}
                            />
                        ))}
                    </div>

                    <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                        <ToggleChip
                            active={store.uiAccentGradient !== false}
                            onClick={() => writeSetting("uiAccentGradient", store.uiAccentGradient === false)}
                        >
                            {`Degradado en botones y acentos: ${store.uiAccentGradient !== false ? "activado" : "desactivado"}`}
                        </ToggleChip>
                    </Flex>

                    <Flex gap="0.5em" alignItems="center" flexWrap="wrap">
                        <Text size="xs">Redondeo de bordes</Text>
                        <SliderField
                            label="Redondeo de bordes"
                            value={radius}
                            min={0}
                            max={24}
                            step={1}
                            format={value => value === 0 ? "original" : `${value} px`}
                            onChange={value => writeSetting("uiRadius", value)}
                        />
                    </Flex>

                    <Flex flexDirection="column" gap="0.3em">
                        <Text size="xs" style={{ color: "var(--text-muted)" }}>
                            CSS personalizado (se aplica después de la paleta mientras el módulo está activado)
                        </Text>
                        <textarea
                            className="cordy-design-textarea"
                            aria-label="CSS personalizado"
                            spellCheck={false}
                            placeholder={"/* Ejemplo: */\n[class*=\"message_\"] { letter-spacing: 0.01em; }"}
                            value={customCss}
                            onChange={event => writeSetting("uiCustomCss", event.currentTarget.value)}
                        />
                    </Flex>
                </Flex>
            </Card>

            <Card variant="info">
                <Flex flexDirection="column" gap="0.35em">
                    <Heading tag="h4">Notas y compatibilidad</Heading>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Los cambios son solo visuales y locales: no envían datos ni modifican tu cuenta. Al desactivar el módulo se
                        eliminan los estilos, atributos y capas del icono, y Discord vuelve a su aspecto original.
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Si tienes activo el plugin ClientTheme de Vencord u otro plugin de temas que cambie los colores globales,
                        pueden solaparse; usa solo uno para los colores base de la interfaz.
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        El CSS personalizado se ejecuta tal cual lo escribas; evita reglas que oculten botones o elementos de
                        seguridad de Discord si quieres mantener la interfaz intacta.
                    </Text>
                </Flex>
            </Card>

            <Card variant="info">
                <Flex flexDirection="column" gap="0.2em">
                    <Heading tag="h4">Créditos</Heading>
                    <Text size="xs">Diseño y desarrollo original para Cordy: Chico-Estudioso y colaboradores.</Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        Licencia: GPL-3.0-or-later. Las plantillas y capas decorativas son dibujos propios de Cordy.
                    </Text>
                </Flex>
            </Card>
        </Flex>
    );
}
