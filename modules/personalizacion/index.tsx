/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Personalización: icono de Inicio, capas decorativas y colores de la interfaz.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./style.css";

import { Logger } from "@utils/Logger";

import { settings } from "../../settings";
import { onSettingChange } from "../settingsHooks";
import type { CordyModule } from "../types";
import PersonalizacionPanel from "./components/PersonalizacionPanel";
import { clamp } from "./colors";
import { getOverlayState } from "./overlays";
import { getIconAnimation } from "./presets";
import { buildPersonalizacionCss, hasIconCustomization } from "./theme";

const logger = new Logger("Cordy.Personalizacion");

const STYLE_ID = "cordy-personalizacion-runtime";
const HOME_ITEM_SELECTOR = '[data-list-item-id="guildsnav___home"]';
const HOME_ICON_SELECTOR = '[class*="homeIcon_"]';
const ICON_ATTR = "data-cordy-home-icon";
const HOST_ATTR = "data-cordy-icon-host-position";
const HOST_ANIMATION_ATTR = "data-cordy-icon-animation";
const OVERLAY_CLASS = "cordy-icon-overlay-layer";
const OVERLAY_ATTR = "data-cordy-overlay";

const WATCHED_SETTINGS = [
    "iconTemplate",
    "iconCustomImage",
    "iconColor",
    "iconScale",
    "iconGlow",
    "iconGlowColor",
    "iconGlowStrength",
    "iconAnimation",
    "iconOverlayCrown",
    "iconOverlayCatEars",
    "iconOverlayHalo",
    "iconOverlayGlasses",
    "iconOverlayBlush",
    "iconOverlaySparkles",
    "iconOverlayEmoji",
    "iconOverlayEmojiPosition",
    "iconOverlayOpacity",
    "uiColorPreset",
    "uiBackgroundColor",
    "uiSurfaceColor",
    "uiElevatedColor",
    "uiAccentColor",
    "uiAccentSecondaryColor",
    "uiTextColor",
    "uiMutedTextColor",
    "uiDangerColor",
    "uiSuccessColor",
    "uiWarningColor",
    "uiAccentGradient",
    "uiRadius",
    "uiCustomCss"
] as const;

let active = false;
let mutationObserver: MutationObserver | null = null;
let resizeObserver: ResizeObserver | null = null;
let resizeBound = false;
let scanTimer: number | null = null;
const observedTargets = new Set<Element>();
let unsubscribeSettings: Array<() => void> = [];

function storeSnapshot(): Record<string, any> {
    return settings.store as Record<string, any>;
}

function findHomeIcons(): HTMLElement[] {
    const icons = new Set<HTMLElement>();

    for (const item of document.querySelectorAll<HTMLElement>(HOME_ITEM_SELECTOR)) {
        const icon = item.querySelector<HTMLElement>(HOME_ICON_SELECTOR)
            ?? item.querySelector<HTMLElement>('[class*="childWrapper_"]')
            ?? item;
        icons.add(icon);
    }

    if (icons.size === 0) {
        for (const icon of document.querySelectorAll<HTMLElement>(`nav[class*="guilds_"] ${HOME_ICON_SELECTOR}`)) {
            icons.add(icon);
        }
    }

    return [...icons];
}

function findHost(icon: HTMLElement): HTMLElement | null {
    let current: Element | null = icon.parentElement;
    while (current && !(current instanceof HTMLElement)) {
        current = current.parentElement;
    }
    return current;
}

function getDirectLayer(host: HTMLElement): HTMLElement | null {
    for (const child of host.children) {
        if (
            child instanceof HTMLElement
            && child.classList.contains(OVERLAY_CLASS)
            && child.hasAttribute(OVERLAY_ATTR)
        ) {
            return child;
        }
    }
    return null;
}

function removeLayer(host: Element): void {
    for (const child of [...host.children]) {
        if (
            child instanceof HTMLElement
            && child.classList.contains(OVERLAY_CLASS)
            && child.hasAttribute(OVERLAY_ATTR)
        ) {
            child.remove();
        }
    }
}

function positionLayer(host: HTMLElement, icon: HTMLElement, layer: HTMLElement): void {
    const hostRect = host.getBoundingClientRect();
    const iconRect = icon.getBoundingClientRect();
    if (hostRect.width <= 0 || hostRect.height <= 0 || iconRect.width <= 0 || iconRect.height <= 0) return;

    const scaleValue = Number(storeSnapshot().iconScale ?? 1);
    const scale = Number.isFinite(scaleValue) ? clamp(scaleValue, 0.5, 1.8) : 1;
    const width = icon.offsetWidth || iconRect.width / scale;
    const height = icon.offsetHeight || iconRect.height / scale;
    const centerX = iconRect.left + iconRect.width / 2;
    const centerY = iconRect.top + iconRect.height / 2;

    layer.style.inset = "auto";
    layer.style.left = `${centerX - width / 2 - hostRect.left}px`;
    layer.style.top = `${centerY - height / 2 - hostRect.top}px`;
    layer.style.width = `${width}px`;
    layer.style.height = `${height}px`;
    layer.style.right = "auto";
    layer.style.bottom = "auto";
}

function syncObservedTargets(targets: Set<Element>): void {
    if (!resizeObserver) {
        observedTargets.clear();
        return;
    }

    for (const target of observedTargets) {
        if (!targets.has(target)) {
            resizeObserver.unobserve(target);
            observedTargets.delete(target);
        }
    }

    for (const target of targets) {
        if (!observedTargets.has(target)) {
            resizeObserver.observe(target);
            observedTargets.add(target);
        }
    }
}

function cleanupDecorations(): void {
    document.querySelectorAll<HTMLElement>(`[${ICON_ATTR}]`).forEach(element => {
        element.removeAttribute(ICON_ATTR);
    });

    document.querySelectorAll<HTMLElement>(`[${HOST_ATTR}]`).forEach(element => {
        element.removeAttribute(HOST_ATTR);
        element.removeAttribute(HOST_ANIMATION_ATTR);
        removeLayer(element);
    });

    document.querySelectorAll<HTMLElement>(`[${HOST_ANIMATION_ATTR}]`).forEach(element => {
        element.removeAttribute(HOST_ANIMATION_ATTR);
    });

    document.querySelectorAll<HTMLElement>(`.${OVERLAY_CLASS}[${OVERLAY_ATTR}]`).forEach(element => {
        element.remove();
    });
}

function scanHomeIcons(): void {
    if (!active) return;

    const currentStore = storeSnapshot();
    if (!hasIconCustomization(currentStore)) {
        cleanupDecorations();
        syncObservedTargets(new Set());
        return;
    }

    const icons = findHomeIcons();
    if (icons.length === 0) {
        cleanupDecorations();
        syncObservedTargets(new Set());
        return;
    }

    const overlayState = getOverlayState(currentStore);
    const animation = getIconAnimation(currentStore.iconAnimation);
    const iconSet = new Set<Element>(icons);
    const hostSet = new Set<Element>();

    for (const icon of icons) {
        const host = findHost(icon);
        if (!host) continue;

        hostSet.add(host);
        icon.setAttribute(ICON_ATTR, "true");
        host.setAttribute(HOST_ATTR, "true");
        if (animation === "none") {
            host.removeAttribute(HOST_ANIMATION_ATTR);
        } else {
            host.setAttribute(HOST_ANIMATION_ATTR, animation);
        }

        if (!overlayState.active) {
            removeLayer(host);
            continue;
        }

        let layer = getDirectLayer(host);
        if (!layer) {
            layer = document.createElement("div");
            layer.className = OVERLAY_CLASS;
            layer.setAttribute(OVERLAY_ATTR, "true");
            layer.setAttribute("aria-hidden", "true");
            host.append(layer);
        } else if (host.lastElementChild !== layer) {
            host.append(layer);
        }

        if (layer.dataset.cordySignature !== overlayState.signature) {
            layer.dataset.cordySignature = overlayState.signature;
            layer.innerHTML = overlayState.markup;
        }
        layer.style.opacity = String(overlayState.opacity);
        positionLayer(host, icon, layer);
    }

    document.querySelectorAll<HTMLElement>(`[${ICON_ATTR}]`).forEach(element => {
        if (!iconSet.has(element)) element.removeAttribute(ICON_ATTR);
    });

    document.querySelectorAll<HTMLElement>(`[${HOST_ATTR}]`).forEach(element => {
        if (hostSet.has(element)) return;
        element.removeAttribute(HOST_ATTR);
        element.removeAttribute(HOST_ANIMATION_ATTR);
        removeLayer(element);
    });

    syncObservedTargets(new Set<Element>([...icons, ...hostSet]));
}

function scheduleScan(): void {
    if (!active || scanTimer !== null) return;
    scanTimer = window.setTimeout(() => {
        scanTimer = null;
        try {
            scanHomeIcons();
        } catch (error) {
            logger.error("No se pudo actualizar el icono de Inicio", error);
        }
    }, 80);
}

function mutationsAffectHome(records: MutationRecord[]): boolean {
    const markedIcons = [...document.querySelectorAll<HTMLElement>(`[${ICON_ATTR}]`)];
    if (markedIcons.length === 0) return true;

    for (const icon of markedIcons) {
        if (!icon.isConnected) return true;
        const host = findHost(icon);

        for (const record of records) {
            const target = record.target;
            if (target === icon || target === host) return true;
            if (icon.contains(target) || (host?.contains(target) ?? false)) return true;
            if (target.contains(icon)) return true;

            for (const node of record.addedNodes) {
                if (node === icon || node === host || node.contains(icon)) return true;
            }
        }
    }

    return false;
}

function ensureIconObservers(): void {
    if (!mutationObserver && document.body) {
        mutationObserver = new MutationObserver(records => {
            if (mutationsAffectHome(records)) scheduleScan();
        });
        mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    if (!resizeObserver && typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => scheduleScan());
    }

    if (!resizeBound) {
        window.addEventListener("resize", scheduleScan);
        resizeBound = true;
    }
}

function stopDomObservers(): void {
    if (scanTimer !== null) {
        window.clearTimeout(scanTimer);
        scanTimer = null;
    }
    mutationObserver?.disconnect();
    mutationObserver = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    observedTargets.clear();
    if (resizeBound) {
        window.removeEventListener("resize", scheduleScan);
        resizeBound = false;
    }
}

function applyStyles(): void {
    const css = buildPersonalizacionCss(storeSnapshot());
    const existing = document.getElementById(STYLE_ID);
    const style = existing instanceof HTMLStyleElement ? existing : null;

    if (!css) {
        style?.remove();
        return;
    }

    let target = style;
    if (!target) {
        target = document.createElement("style");
        target.id = STYLE_ID;
        target.setAttribute("data-cordy-module", "personalizacion");
        (document.head ?? document.documentElement).appendChild(target);
    }

    if (target.textContent !== css) {
        target.textContent = css;
    }
}

function refreshPersonalizacion(): void {
    if (!active) return;

    try {
        applyStyles();
        if (hasIconCustomization(storeSnapshot())) {
            ensureIconObservers();
            scanHomeIcons();
        } else {
            stopDomObservers();
            cleanupDecorations();
        }
    } catch (error) {
        logger.error("No se pudo aplicar la personalización", error);
    }
}

function startPersonalizacion(): void {
    if (active) return;
    active = true;

    for (const key of WATCHED_SETTINGS) {
        unsubscribeSettings.push(onSettingChange(key, () => refreshPersonalizacion()));
    }

    refreshPersonalizacion();
}

function stopPersonalizacion(): void {
    if (!active) return;
    active = false;

    for (const unsubscribe of unsubscribeSettings) unsubscribe();
    unsubscribeSettings = [];

    stopDomObservers();
    cleanupDecorations();
    document.getElementById(STYLE_ID)?.remove();
}

export const personalizacionModule: CordyModule = {
    id: "personalizacion",
    name: "Personalización",
    description: "Personaliza el icono de Inicio de Discord con plantillas, imagen propia, color, brillo, animaciones y capas decorativas, y rediseña los colores de la interfaz con paletas editables y CSS propio.",
    settingKey: "enablePersonalizacion",
    conflicts: [
        {
            plugin: "ClientTheme",
            severity: "warning",
            reason: "ClientTheme cambia los colores globales de Discord y puede solaparse con la paleta de Personalización.",
            advice: "Usa solo uno de los dos para teñir la interfaz; la personalización del icono y las capas no se ve afectada."
        }
    ],
    start() {
        startPersonalizacion();
    },
    stop() {
        stopPersonalizacion();
    },
    render: () => <PersonalizacionPanel />
};
