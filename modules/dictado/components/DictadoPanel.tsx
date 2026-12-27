/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: panel de configuración y guía de uso.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { Card } from "@components/Card";
import { Divider } from "@components/Divider";
import { Flex } from "@components/Flex";
import { Heading } from "@components/Heading";
import { Link } from "@components/Link";
import { Paragraph } from "@components/Paragraph";
import { Text } from "@components/Text";
import { useState } from "@webpack/common";

import { settings } from "../../../settings";
import {
    DICTADO_LANGUAGE_OPTIONS,
    DICTADO_PROVIDERS,
    getDictadoProviderDefinition,
    resolveDictadoProvider,
    type DictadoProviderId
} from "../providers";
import { isDictadoNativeAvailable } from "../runtime";

const MODEL_HINTS: Record<DictadoProviderId, string> = {
    openai: "gpt-4o-mini-transcribe (predeterminado, rápido y preciso), gpt-4o-transcribe o whisper-1",
    groq: "whisper-large-v3-turbo (predeterminado), whisper-large-v3 o distil-whisper-large-v3-en",
    custom: "El nombre de modelo que espere tu servidor (por ejemplo whisper-1 o large-v3)"
};

function updateSetting(key: string, value: unknown): void {
    (settings.store as Record<string, unknown>)[key] = value;
}

export default function DictadoPanel() {
    const store = settings.use() as Record<string, any>;
    const [showKey, setShowKey] = useState(false);

    const enabled = store.enableDictado === true;
    const provider = getDictadoProviderDefinition(store.dictadoProvider) ?? DICTADO_PROVIDERS[0];
    const apiKey = typeof store.dictadoApiKey === "string" ? store.dictadoApiKey : "";
    const model = typeof store.dictadoModel === "string" ? store.dictadoModel : "";
    const baseUrl = typeof store.dictadoCustomBaseUrl === "string" ? store.dictadoCustomBaseUrl : "";
    const language = typeof store.dictadoLanguage === "string" ? store.dictadoLanguage : "auto";
    const prompt = typeof store.dictadoPrompt === "string" ? store.dictadoPrompt : "";
    const insertMode = store.dictadoInsertMode === "send" ? "send" : "insert";
    const maxSecondsRaw = Number(store.dictadoMaxSeconds);
    const maxSeconds = Number.isFinite(maxSecondsRaw) ? Math.min(600, Math.max(10, Math.round(maxSecondsRaw))) : 120;
    const nativeAvailable = isDictadoNativeAvailable();
    const resolution = resolveDictadoProvider({ provider: provider.id, baseUrl, model, apiKey });

    return (
        <Flex flexDirection="column" gap="0.75em">
            <Flex flexDirection="column" gap="0.25em">
                <Heading tag="h3">Dictado por voz</Heading>
                <Paragraph>
                    Añade un botón de micrófono a la barra del chat. Al pulsarlo graba tu voz con el micrófono de Discord;
                    al pulsarlo de nuevo detiene la grabación, transcribe el audio y escribe el texto en el chat.
                </Paragraph>
            </Flex>

            <Card variant={enabled ? (resolution.ok ? "info" : "warning") : "normal"}>
                <Flex flexDirection="column" gap="0.4em">
                    <Text size="sm">
                        Estado actual: <strong>{enabled ? "activado" : "desactivado"}</strong>.
                    </Text>
                    <Text size="sm" style={{ color: resolution.ok ? "var(--text-normal)" : "var(--text-warning, #f0b232)" }}>
                        {resolution.ok
                            ? `Proveedor listo: ${provider.name} · modelo ${resolution.model}.`
                            : resolution.error}
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        El botón aparece en la barra de cualquier chat mientras el módulo está activado. Pulsa una vez para grabar
                        y otra para detener y transcribir; si pulsas mientras prepara el micrófono, cancelas la grabación.
                    </Text>
                    <Flex gap="0.5em" flexWrap="wrap" alignItems="center">
                        <Button
                            size="small"
                            variant={enabled ? "dangerSecondary" : "primary"}
                            disabled={!nativeAvailable && !enabled}
                            onClick={() => updateSetting("enableDictado", !enabled)}
                        >
                            {enabled ? "Desactivar módulo" : "Activar módulo"}
                        </Button>
                    </Flex>
                </Flex>
            </Card>

            {!nativeAvailable && (
                <Card variant="warning">
                    <Flex flexDirection="column" gap="0.3em">
                        <Heading tag="h4">Se necesita Vencord de escritorio</Heading>
                        <Paragraph>
                            No se encontró el helper nativo del dictado. Usa la app de escritorio de Discord con Vencord,
                            compila Vencord después de copiar Cordy y reinicia Discord por completo. En la versión web
                            del cliente, el dictado no puede enviar el audio al servicio de transcripción.
                        </Paragraph>
                    </Flex>
                </Card>
            )}

            <Divider />

            <div className="cordy-dictado-section">
                <Heading tag="h4">Proveedor de transcripción</Heading>

                <div className="cordy-dictado-field">
                    <label className="cordy-dictado-label" htmlFor="cordy-dictado-provider">Proveedor</label>
                    <select
                        id="cordy-dictado-provider"
                        className="cordy-dictado-select"
                        value={provider.id}
                        onChange={event => updateSetting("dictadoProvider", event.currentTarget.value)}
                    >
                        {DICTADO_PROVIDERS.map(entry => (
                            <option key={entry.id} value={entry.id}>{entry.name}</option>
                        ))}
                    </select>
                    <span className="cordy-dictado-help">{provider.description}</span>
                </div>

                {provider.id === "custom" && (
                    <div className="cordy-dictado-field">
                        <label className="cordy-dictado-label" htmlFor="cordy-dictado-base-url">URL base del servidor personalizado</label>
                        <input
                            id="cordy-dictado-base-url"
                            className="cordy-dictado-input"
                            type="url"
                            placeholder="http://127.0.0.1:8000/v1"
                            value={baseUrl}
                            spellCheck={false}
                            onChange={event => updateSetting("dictadoCustomBaseUrl", event.currentTarget.value)}
                        />
                        <span className="cordy-dictado-help">
                            Debe ser un endpoint compatible con la API de transcripciones de OpenAI; si no termina en
                            <code> /audio/transcriptions</code>, se añade automáticamente. Solo se permite <code>http://</code> en
                            localhost o 127.0.0.1; el resto debe usar <code>https://</code>.
                        </span>
                    </div>
                )}

                <div className="cordy-dictado-field">
                    <label className="cordy-dictado-label" htmlFor="cordy-dictado-api-key">
                        Clave de API {provider.id === "custom" ? "(opcional)" : ""}
                    </label>
                    <div className="cordy-dictado-key-row">
                        <input
                            id="cordy-dictado-api-key"
                            className="cordy-dictado-input"
                            type={showKey ? "text" : "password"}
                            placeholder={provider.keyHint}
                            value={apiKey}
                            autoComplete="off"
                            spellCheck={false}
                            onChange={event => updateSetting("dictadoApiKey", event.currentTarget.value)}
                        />
                        <Button size="small" variant="secondary" onClick={() => setShowKey(value => !value)}>
                            {showKey ? "Ocultar" : "Mostrar"}
                        </Button>
                    </div>
                    <span className="cordy-dictado-help">
                        Se guarda en la configuración local de Vencord y solo se envía al proveedor seleccionado al transcribir.
                        {provider.id === "openai" && (
                            <>
                                {" "}Consíguela en{" "}
                                <Link href="https://platform.openai.com/api-keys">platform.openai.com/api-keys</Link>.
                            </>
                        )}
                        {provider.id === "groq" && (
                            <>
                                {" "}Consíguela en{" "}
                                <Link href="https://console.groq.com/keys">console.groq.com/keys</Link>.
                            </>
                        )}
                    </span>
                </div>

                <div className="cordy-dictado-field">
                    <label className="cordy-dictado-label" htmlFor="cordy-dictado-model">Modelo</label>
                    <input
                        id="cordy-dictado-model"
                        className="cordy-dictado-input"
                        type="text"
                        placeholder={provider.defaultModel || "Nombre del modelo"}
                        value={model}
                        spellCheck={false}
                        onChange={event => updateSetting("dictadoModel", event.currentTarget.value)}
                    />
                    <span className="cordy-dictado-help">
                        Déjalo vacío para usar el predeterminado del proveedor. Opciones habituales: {MODEL_HINTS[provider.id]}.
                    </span>
                </div>

                <div className="cordy-dictado-grid">
                    <div className="cordy-dictado-field">
                        <label className="cordy-dictado-label" htmlFor="cordy-dictado-language">Idioma</label>
                        <select
                            id="cordy-dictado-language"
                            className="cordy-dictado-select"
                            value={language}
                            onChange={event => updateSetting("dictadoLanguage", event.currentTarget.value)}
                        >
                            {DICTADO_LANGUAGE_OPTIONS.map(option => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                        <span className="cordy-dictado-help">
                            Fijar el idioma mejora la precisión y evita confundir lenguas parecidas.
                        </span>
                    </div>

                    <div className="cordy-dictado-field">
                        <label className="cordy-dictado-label" htmlFor="cordy-dictado-insert-mode">Al terminar</label>
                        <select
                            id="cordy-dictado-insert-mode"
                            className="cordy-dictado-select"
                            value={insertMode}
                            onChange={event => updateSetting("dictadoInsertMode", event.currentTarget.value)}
                        >
                            <option value="insert">Insertar en la caja de chat</option>
                            <option value="send">Enviar el mensaje directamente</option>
                        </select>
                        <span className="cordy-dictado-help">
                            Insertar te deja revisar o completar el texto antes de enviarlo. Enviar lo manda en cuanto termina la transcripción.
                        </span>
                    </div>
                </div>

                <div className="cordy-dictado-field">
                    <label className="cordy-dictado-label" htmlFor="cordy-dictado-prompt">Contexto y vocabulario (opcional)</label>
                    <textarea
                        id="cordy-dictado-prompt"
                        className="cordy-dictado-textarea"
                        rows={2}
                        maxLength={1000}
                        placeholder="Nombres propios, siglas o jerga que quieras que reconozca mejor: Cordy, Vencord, Discord…"
                        value={prompt}
                        onChange={event => updateSetting("dictadoPrompt", event.currentTarget.value)}
                    />
                    <span className="cordy-dictado-help">
                        Se envía como pista al modelo de voz. Útil para nombres de personas, servidores o términos técnicos.
                    </span>
                </div>

                <div className="cordy-dictado-field">
                    <label className="cordy-dictado-label" htmlFor="cordy-dictado-max-seconds">Duración máxima de grabación</label>
                    <div className="cordy-dictado-range-row">
                        <input
                            id="cordy-dictado-max-seconds"
                            className="cordy-dictado-range"
                            type="range"
                            min={10}
                            max={600}
                            step={10}
                            value={maxSeconds}
                            onChange={event => {
                                const next = Number(event.currentTarget.value);
                                if (Number.isFinite(next)) updateSetting("dictadoMaxSeconds", Math.min(600, Math.max(10, Math.round(next))));
                            }}
                        />
                        <span className="cordy-dictado-range-value">{maxSeconds} s</span>
                    </div>
                    <span className="cordy-dictado-help">
                        Al llegar a este límite se detiene la grabación y se transcribe automáticamente.
                    </span>
                </div>
            </div>

            <Divider />

            <Card variant="info">
                <Flex flexDirection="column" gap="0.35em">
                    <Heading tag="h4">Privacidad y permisos</Heading>
                    <Text size="xs">
                        La grabación se hace con el micrófono configurado en Discord. Cordy convierte el audio a WAV mono de 16 kHz
                        y lo envía al proveedor de transcripción desde el proceso principal de Electron; no se envía a ningún
                        servidor de Cordy ni se guarda en disco. Si usas un servidor personalizado, el audio solo sale de tu equipo
                        si la URL no es local.
                    </Text>
                    <Text size="xs" style={{ color: "var(--text-muted)" }}>
                        La clave de API se guarda en la configuración local de Vencord (settings.json). El micrófono debe funcionar
                        y tener permiso; si Discord no puede abrirlo, el aviso indicará la causa. El botón se puede ocultar desde el
                        menú contextual de la caja de chat (Vencord Buttons → cordy-dictado) o desactivando este módulo.
                    </Text>
                </Flex>
            </Card>

            <Card variant="info">
                <Flex flexDirection="column" gap="0.35em">
                    <Heading tag="h4">Consejos para que reconozca mejor</Heading>
                    <Text size="xs">• Habla a un ritmo normal y a unos 20–30 cm del micrófono; evita susurrar o tapar la cápsula.</Text>
                    <Text size="xs">• Fija tu idioma en lugar de «Detectar automáticamente» y añade nombres propios en «Contexto y vocabulario».</Text>
                    <Text size="xs">• La calidad depende del proveedor: Groq con Whisper Large v3 Turbo es muy rápido y tiene plan gratuito; OpenAI con GPT-4o Transcribe suele dar buena puntuación.</Text>
                    <Text size="xs">• Si usas un servidor personalizado, comprueba que responde en <code>/audio/transcriptions</code> y que el modelo indicado está instalado.</Text>
                </Flex>
            </Card>

            <Card variant="normal">
                <Text size="xs" style={{ color: "var(--text-muted)" }}>
                    Módulo propio de Cordy · Chico-Estudioso y colaboradores · GPL-3.0-or-later. No usa la Web Speech API del
                    navegador: la transcripción se realiza con un proveedor compatible con OpenAI Whisper o un servidor propio.
                </Text>
            </Card>
        </Flex>
    );
}
