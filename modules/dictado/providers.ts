/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: catálogo de proveedores y validación compartida entre renderer y proceso principal.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type DictadoProviderId = "openai" | "groq" | "custom";

export interface DictadoProviderDefinition {
    id: DictadoProviderId;
    name: string;
    description: string;
    defaultModel: string;
    endpoint: string;
    requiresApiKey: boolean;
    keyHint: string;
}

export const DICTADO_PROVIDERS: readonly DictadoProviderDefinition[] = [
    {
        id: "openai",
        name: "OpenAI",
        description: "Whisper y GPT-4o Transcribe de OpenAI. Muy buena precisión y puntuación.",
        defaultModel: "gpt-4o-mini-transcribe",
        endpoint: "https://api.openai.com/v1/audio/transcriptions",
        requiresApiKey: true,
        keyHint: "Clave de API de OpenAI (empieza por sk-)"
    },
    {
        id: "groq",
        name: "Groq",
        description: "Whisper Large v3 Turbo en la infraestructura de Groq: muy rápido y con plan gratuito.",
        defaultModel: "whisper-large-v3-turbo",
        endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
        requiresApiKey: true,
        keyHint: "Clave de API de Groq (empieza por gsk_)"
    },
    {
        id: "custom",
        name: "Personalizado",
        description: "Cualquier servidor compatible con la API de transcripciones de OpenAI, por ejemplo whisper.cpp, faster-whisper o Speaches en tu equipo.",
        defaultModel: "",
        endpoint: "",
        requiresApiKey: false,
        keyHint: "Opcional para servidores locales"
    }
];

export interface DictadoLanguageOption {
    value: string;
    label: string;
}

export const DICTADO_LANGUAGE_OPTIONS: readonly DictadoLanguageOption[] = [
    { value: "auto", label: "Detectar automáticamente" },
    { value: "es", label: "Español" },
    { value: "en", label: "Inglés" },
    { value: "pt", label: "Portugués" },
    { value: "fr", label: "Francés" },
    { value: "de", label: "Alemán" },
    { value: "it", label: "Italiano" },
    { value: "ca", label: "Catalán" },
    { value: "gl", label: "Gallego" },
    { value: "eu", label: "Euskera" },
    { value: "nl", label: "Neerlandés" },
    { value: "pl", label: "Polaco" },
    { value: "ru", label: "Ruso" },
    { value: "uk", label: "Ucraniano" },
    { value: "tr", label: "Turco" },
    { value: "ar", label: "Árabe" },
    { value: "hi", label: "Hindi" },
    { value: "ja", label: "Japonés" },
    { value: "zh", label: "Chino" },
    { value: "ko", label: "Coreano" },
    { value: "sv", label: "Sueco" }
];

export const DICTADO_MIME_EXTENSIONS: Readonly<Record<string, string>> = {
    "audio/wav": "wav",
    "audio/wave": "wav",
    "audio/x-wav": "wav",
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "mp4",
    "audio/mpeg": "mp3",
    "audio/flac": "flac"
};

export const DICTADO_MAX_AUDIO_BYTES = 24 * 1024 * 1024;

export interface DictadoProviderResolutionInput {
    provider: unknown;
    baseUrl?: unknown;
    model?: unknown;
    apiKey?: unknown;
}

export type DictadoProviderResolution =
    | {
        ok: true;
        provider: DictadoProviderId;
        endpoint: string;
        model: string;
        apiKey: string;
    }
    | {
        ok: false;
        error: string;
    };

export interface DictadoTranscriptionRequest {
    provider: string;
    baseUrl: string;
    model: string;
    apiKey: string;
    language: string;
    prompt: string;
    mimeType: string;
    audio: Uint8Array | ArrayBuffer;
}

export interface DictadoTranscriptionResponse {
    success: boolean;
    text: string | null;
    error: string | null;
}

export function getDictadoProviderDefinition(id: unknown): DictadoProviderDefinition | null {
    if (typeof id !== "string") return null;
    return DICTADO_PROVIDERS.find(provider => provider.id === id) ?? null;
}

function resolveCustomEndpoint(value: unknown): { ok: true; endpoint: string; } | { ok: false; error: string; } {
    if (typeof value !== "string" || !value.trim()) {
        return { ok: false, error: "Indica la URL base del servidor personalizado." };
    }
    const trimmed = value.trim();
    if (trimmed.length > 2048) {
        return { ok: false, error: "La URL base del servidor personalizado es demasiado larga." };
    }

    let url: URL;
    try {
        url = new URL(trimmed);
    } catch {
        return { ok: false, error: "La URL base del servidor personalizado no es válida." };
    }

    if (url.username || url.password) {
        return { ok: false, error: "La URL base no puede incluir usuario ni contraseña." };
    }
    if (url.search || url.hash) {
        return { ok: false, error: "La URL base no puede incluir parámetros ni fragmentos." };
    }

    if (url.protocol === "http:") {
        const host = url.hostname.toLowerCase();
        const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1";
        if (!isLoopback) {
            return {
                ok: false,
                error: "Por seguridad, la URL personalizada debe usar https:// (solo se permite http:// en localhost o 127.0.0.1)."
            };
        }
    } else if (url.protocol !== "https:") {
        return { ok: false, error: "La URL base debe empezar por https:// (o http:// en localhost o 127.0.0.1)." };
    }

    let pathname = url.pathname.replace(/\/+$/g, "");
    if (!pathname.endsWith("/audio/transcriptions")) {
        pathname = `${pathname}/audio/transcriptions`;
    }
    url.pathname = pathname;
    url.search = "";
    url.hash = "";

    return { ok: true, endpoint: url.toString() };
}

export function resolveDictadoProvider(input: DictadoProviderResolutionInput): DictadoProviderResolution {
    const provider = getDictadoProviderDefinition(input.provider);
    if (!provider) {
        return { ok: false, error: "El proveedor de dictado seleccionado no es válido." };
    }

    const rawKey = typeof input.apiKey === "string" ? input.apiKey.trim() : "";
    if (rawKey.length > 4096 || /[\r\n]/.test(rawKey)) {
        return { ok: false, error: "La clave de API del dictado no tiene un formato válido." };
    }
    if (provider.requiresApiKey && !rawKey) {
        return {
            ok: false,
            error: "Falta la clave de API del dictado. Pégala en Ajustes → Vencord → Plugins → Cordy."
        };
    }

    const rawModel = typeof input.model === "string" ? input.model.trim() : "";
    if (rawModel.length > 200 || /[\r\n]/.test(rawModel)) {
        return { ok: false, error: "El nombre del modelo de dictado no es válido." };
    }
    const model = rawModel || provider.defaultModel;
    if (!model) {
        return { ok: false, error: "Indica el modelo de transcripción para el proveedor personalizado." };
    }

    let endpoint = provider.endpoint;
    if (provider.id === "custom") {
        const custom = resolveCustomEndpoint(input.baseUrl);
        if (!custom.ok) return custom;
        endpoint = custom.endpoint;
    }

    return {
        ok: true,
        provider: provider.id,
        endpoint,
        model,
        apiKey: rawKey
    };
}

export function normalizeDictadoLanguage(value: unknown): string {
    if (typeof value !== "string") return "";
    const language = value.trim().toLowerCase();
    if (!language || language === "auto") return "";
    return /^[a-z]{2,3}(?:-[a-z]{2,4})?$/.test(language) ? language : "";
}

export function normalizeDictadoPrompt(value: unknown): string {
    if (typeof value !== "string") return "";
    return value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1000);
}

export function normalizeTranscript(value: string): string {
    return value
        .replace(/\r\n?/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

export function extractTranscriptionText(raw: string): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    try {
        const data: unknown = JSON.parse(trimmed);
        if (data && typeof data === "object" && "text" in data && typeof (data as { text?: unknown; }).text === "string") {
            return normalizeTranscript((data as { text: string; }).text);
        }
        return null;
    } catch {
        // Algunos servidores compatibles devuelven el texto directamente en lugar de JSON.
        if (trimmed.startsWith("<")) return null;
        const text = normalizeTranscript(trimmed);
        return text || null;
    }
}

function extractErrorDetail(raw: string): string | null {
    if (!raw) return null;
    let detail = raw;
    try {
        const data: unknown = JSON.parse(raw);
        if (data && typeof data === "object") {
            const record = data as Record<string, unknown>;
            const error = record.error;
            if (typeof error === "string") detail = error;
            else if (error && typeof error === "object" && typeof (error as { message?: unknown; }).message === "string") {
                detail = (error as { message: string; }).message;
            } else if (typeof record.message === "string") {
                detail = record.message;
            }
        }
    } catch { }

    const compact = detail.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    if (!compact) return null;
    return compact.length > 200 ? `${compact.slice(0, 197)}…` : compact;
}

export function describeTranscriptionError(status: number, raw: string): string {
    const detail = extractErrorDetail(raw);
    let message: string;

    switch (status) {
        case 400:
            message = "El servicio rechazó la petición de dictado (HTTP 400). Revisa el modelo, el idioma o la URL.";
            break;
        case 401:
            message = "Clave de API no válida o caducada. Revísala en los ajustes de Cordy.";
            break;
        case 403:
            message = "El servicio denegó el acceso (HTTP 403). Comprueba que tu clave tenga permiso para este modelo.";
            break;
        case 404:
            message = "No se encontró el endpoint o el modelo (HTTP 404). Revisa la URL base y el nombre del modelo.";
            break;
        case 413:
            message = "El audio es demasiado grande para el servicio de transcripción (HTTP 413).";
            break;
        case 429:
            message = "Demasiadas peticiones o cuota agotada (HTTP 429). Espera un momento o revisa tu plan.";
            break;
        default:
            message = status >= 500
                ? `El servicio de transcripción está teniendo problemas (HTTP ${status}). Inténtalo de nuevo en unos minutos.`
                : `El servicio de transcripción devolvió un error (HTTP ${status}).`;
            break;
    }

    if (detail && (status === 400 || status === 404)) {
        return `${message} Detalle: ${detail}`;
    }
    return message;
}
