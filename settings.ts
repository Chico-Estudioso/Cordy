/*
 * Cordy, una suite de add-ons para Vencord
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { DICTADO_LANGUAGE_OPTIONS, DICTADO_PROVIDERS } from "./modules/dictado/providers";
import { notifySettingChange } from "./modules/settingsHooks";

const baseSettings = definePluginSettings({
    // Ancla visible (pero sin control propio) para que Vencord muestre el botón
    // de ajustes del plugin en la lista. Todos los controles reales se pintan en
    // el panel de Cordy; PluginModal omite los ajustes de tipo CUSTOM.
    panelAnchor: {
        type: OptionType.CUSTOM,
        displayName: "Panel de Cordy",
        description: "Los ajustes de Cordy se editan desde el panel superior.",
        default: null,
        hidden: false
    },

    // ─── Módulos propios de Cordy ────────────────────────────────────────
    enableQuests: {
        type: OptionType.BOOLEAN,
        displayName: "Activar módulo Misiones",
        description: "Activa o desactiva el módulo de Discord Quests. Al desactivarlo se detiene cualquier misión en curso y se restauran las simulaciones locales.",
        default: true
    },
    enableDeviceIndicators: {
        type: OptionType.BOOLEAN,
        displayName: "Activar indicador de dispositivo en mensajes",
        description: "Muestra junto a cada mensaje qué plataforma está usando ahora mismo su autor (ordenador, móvil, navegador, consola o VR) según la presencia de Discord. No modifica otros plugins.",
        default: true
    },
    deviceIndicatorStyle: {
        type: OptionType.SELECT,
        displayName: "Estilo del indicador de dispositivo",
        description: "Cómo mostrar la plataforma del autor del mensaje.",
        options: [
            { label: "Solo icono", value: "icon", default: true },
            { label: "Solo texto", value: "text" },
            { label: "Icono y texto", value: "both" }
        ]
    },
    enablePersonalizacion: {
        type: OptionType.BOOLEAN,
        displayName: "Activar módulo Personalización",
        description: "Personaliza el icono de Inicio de Discord y los colores de la interfaz. Empieza desactivado para no alterar el aspecto original.",
        default: false
    },
    iconTemplate: {
        type: OptionType.SELECT,
        displayName: "Personalización: plantilla del icono de Inicio",
        description: "Sustituye el icono de la casa de la barra de servidores por una plantilla o imagen propia. «Original de Discord» conserva el icono nativo.",
        options: [
            { label: "Original de Discord", value: "original", default: true },
            { label: "Corazón", value: "corazon" },
            { label: "Estrella", value: "estrella" },
            { label: "Luna", value: "luna" },
            { label: "Rayo", value: "rayo" },
            { label: "Corona", value: "corona" },
            { label: "Gato", value: "gato" },
            { label: "Fantasma", value: "fantasma" },
            { label: "Cohete", value: "cohete" },
            { label: "Calavera", value: "calavera" },
            { label: "Imagen propia", value: "personalizado" }
        ]
    },
    iconCustomImage: {
        type: OptionType.STRING,
        displayName: "Personalización: URL de la imagen propia",
        description: "Dirección http(s) o data:image de la imagen usada cuando la plantilla es «Imagen propia». Se recomienda una imagen cuadrada con fondo transparente.",
        default: ""
    },
    iconColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color del icono",
        description: "Color hexadecimal (por ejemplo #ff7a59) para teñir el icono. Déjalo vacío para conservar el color original.",
        default: ""
    },
    iconScale: {
        type: OptionType.SLIDER,
        displayName: "Personalización: escala del icono",
        description: "Tamaño relativo del icono de Inicio (1 = tamaño original).",
        markers: [0.6, 0.8, 1, 1.2, 1.4, 1.6],
        default: 1,
        stickToMarkers: false
    },
    iconGlow: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: brillo del icono",
        description: "Añade un resplandor alrededor del icono. Desactivado por defecto.",
        default: false
    },
    iconGlowColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color del brillo",
        description: "Color hexadecimal del resplandor. Vacío para usar el color del icono o el acento de la paleta.",
        default: ""
    },
    iconGlowStrength: {
        type: OptionType.SLIDER,
        displayName: "Personalización: intensidad del brillo (px)",
        description: "Radio del resplandor del icono en píxeles.",
        markers: [0, 5, 10, 15, 20, 25, 30, 35, 40],
        default: 10,
        stickToMarkers: false
    },
    iconAnimation: {
        type: OptionType.SELECT,
        displayName: "Personalización: animación del icono",
        description: "Movimiento continuo aplicado al icono de Inicio.",
        options: [
            { label: "Sin animación", value: "none", default: true },
            { label: "Pulso", value: "pulse" },
            { label: "Flotar", value: "float" },
            { label: "Vaivén", value: "wiggle" },
            { label: "Rebote", value: "bounce" },
            { label: "Girar", value: "spin" }
        ]
    },
    iconOverlayCrown: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa corona",
        description: "Dibuja una corona dorada sobre el icono de Inicio.",
        default: false
    },
    iconOverlayCatEars: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa orejas de gato",
        description: "Dibuja unas orejas de gato sobre el icono de Inicio.",
        default: false
    },
    iconOverlayHalo: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa aureola",
        description: "Dibuja una aureola sobre el icono de Inicio.",
        default: false
    },
    iconOverlayGlasses: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa gafas",
        description: "Dibuja unas gafas sobre el icono de Inicio.",
        default: false
    },
    iconOverlayBlush: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa mejillas",
        description: "Dibuja unas mejillas sonrojadas sobre el icono de Inicio.",
        default: false
    },
    iconOverlaySparkles: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: capa destellos",
        description: "Dibuja destellos alrededor del icono de Inicio.",
        default: false
    },
    iconOverlayEmoji: {
        type: OptionType.STRING,
        displayName: "Personalización: emoji o símbolo extra",
        description: "Hasta 12 caracteres (por ejemplo ✨, 👑 o 🎀) que se pintan como capa encima del icono. Vacío para no mostrar ninguno.",
        default: ""
    },
    iconOverlayEmojiPosition: {
        type: OptionType.SELECT,
        displayName: "Personalización: posición del emoji extra",
        description: "Esquina o punto del icono donde se coloca el emoji o símbolo extra.",
        options: [
            { label: "Arriba derecha", value: "top-right", default: true },
            { label: "Arriba izquierda", value: "top-left" },
            { label: "Arriba centro", value: "top-center" },
            { label: "Abajo izquierda", value: "bottom-left" },
            { label: "Abajo derecha", value: "bottom-right" },
            { label: "Centro", value: "center" }
        ]
    },
    iconOverlayOpacity: {
        type: OptionType.SLIDER,
        displayName: "Personalización: opacidad de las capas",
        description: "Opacidad de las capas decorativas y del emoji sobre el icono (porcentaje).",
        markers: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
        default: 100,
        stickToMarkers: false
    },
    uiColorPreset: {
        type: OptionType.SELECT,
        displayName: "Personalización: paleta de colores de la interfaz",
        description: "Conjunto de colores para fondo, superficies, acentos, texto y estados. «Original de Discord» desactiva los cambios de color.",
        options: [
            { label: "Original de Discord", value: "original", default: true },
            { label: "Medianoche", value: "medianoche" },
            { label: "Neón", value: "neon" },
            { label: "Bosque", value: "bosque" },
            { label: "Atardecer", value: "atardecer" },
            { label: "Lavanda", value: "lavanda" },
            { label: "Carmesí", value: "carmesi" },
            { label: "Océano", value: "oceano" },
            { label: "Oscuridad (AMOLED)", value: "oscuridad" },
            { label: "Personalizado (colores individuales)", value: "personalizado" }
        ]
    },
    uiBackgroundColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de fondo",
        description: "Color hexadecimal del fondo principal de la interfaz.",
        default: "#313338"
    },
    uiSurfaceColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de superficie",
        description: "Color hexadecimal de barras laterales y paneles secundarios.",
        default: "#2b2d31"
    },
    uiElevatedColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color elevado",
        description: "Color hexadecimal de tarjetas, campos de texto y menús.",
        default: "#383a40"
    },
    uiAccentColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de acento",
        description: "Color hexadecimal principal de botones, enlaces y elementos activos.",
        default: "#5865f2"
    },
    uiAccentSecondaryColor: {
        type: OptionType.STRING,
        displayName: "Personalización: acento secundario",
        description: "Color hexadecimal para el degradado de acentos y el contraste decorativo.",
        default: "#eb459e"
    },
    uiTextColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color del texto",
        description: "Color hexadecimal del texto principal.",
        default: "#dbdee1"
    },
    uiMutedTextColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color del texto apagado",
        description: "Color hexadecimal de textos secundarios y etiquetas.",
        default: "#949ba4"
    },
    uiDangerColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de peligro",
        description: "Color hexadecimal para errores, acciones destructivas y estado no molestar.",
        default: "#f23f43"
    },
    uiSuccessColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de éxito",
        description: "Color hexadecimal para estados positivos y en línea.",
        default: "#23a55a"
    },
    uiWarningColor: {
        type: OptionType.STRING,
        displayName: "Personalización: color de aviso",
        description: "Color hexadecimal para advertencias y estado ausente.",
        default: "#f0b232"
    },
    uiAccentGradient: {
        type: OptionType.BOOLEAN,
        displayName: "Personalización: degradado en botones y acentos",
        description: "Aplica un degradado entre el acento principal y el secundario en botones y elementos destacados.",
        default: true
    },
    uiRadius: {
        type: OptionType.SLIDER,
        displayName: "Personalización: redondeo de bordes (px)",
        description: "Radio de esquinas de botones, campos, tarjetas y menús. 0 conserva los bordes originales.",
        markers: [0, 4, 8, 12, 16, 20, 24],
        default: 0,
        stickToMarkers: false
    },
    uiCustomCss: {
        type: OptionType.STRING,
        displayName: "Personalización: CSS propio",
        description: "Reglas CSS adicionales que se aplican al final mientras el módulo está activado. Se recomienda editarlas desde la pestaña Personalización del panel de Cordy.",
        default: ""
    },

    // ─── Dictado por voz ─────────────────────────────────────────────────
    enableDictado: {
        type: OptionType.BOOLEAN,
        displayName: "Activar módulo Dictado por voz",
        description: "Añade un botón de micrófono a la barra del chat para grabar voz, transcribirla con un proveedor compatible con OpenAI y escribir el texto en el chat. Viene activado por defecto; el audio solo se envía al pulsar el botón con un proveedor configurado.",
        default: true
    },
    dictadoProvider: {
        type: OptionType.SELECT,
        displayName: "Dictado: proveedor de transcripción",
        description: "Servicio que convierte la voz en texto. OpenAI y Groq requieren clave de API; el proveedor personalizado sirve para servidores locales compatibles con la API de transcripciones de OpenAI.",
        options: DICTADO_PROVIDERS.map((provider, index) => ({
            label: provider.name,
            value: provider.id,
            default: index === 0
        }))
    },
    dictadoApiKey: {
        type: OptionType.STRING,
        displayName: "Dictado: clave de API",
        description: "Clave del proveedor elegido. Se guarda en la configuración local de Vencord y solo se envía al proveedor al transcribir. Déjala vacía si usas un servidor local sin autenticación.",
        default: "",
        componentProps: {
            type: "password",
            placeholder: "sk-… / gsk_…"
        }
    },
    dictadoModel: {
        type: OptionType.STRING,
        displayName: "Dictado: modelo de transcripción",
        description: "Modelo del proveedor. Vacío usa el predeterminado: gpt-4o-mini-transcribe en OpenAI y whisper-large-v3-turbo en Groq. Para servidores personalizados indica el modelo que espere el servidor (por ejemplo whisper-1).",
        default: "",
        placeholder: "Vacío = predeterminado del proveedor"
    },
    dictadoCustomBaseUrl: {
        type: OptionType.STRING,
        displayName: "Dictado: URL del servidor personalizado",
        description: "URL base compatible con la API de transcripciones de OpenAI (por ejemplo http://127.0.0.1:8000/v1). Solo se permite http:// en localhost o 127.0.0.1; el resto debe usar https://.",
        default: "",
        placeholder: "http://127.0.0.1:8000/v1"
    },
    dictadoLanguage: {
        type: OptionType.SELECT,
        displayName: "Dictado: idioma de la voz",
        description: "Idioma que se espera en la grabación. «Detectar automáticamente» funciona bien en general, pero fijarlo mejora la precisión y evita confusiones entre lenguas parecidas.",
        options: DICTADO_LANGUAGE_OPTIONS.map((option, index) => ({
            label: option.label,
            value: option.value,
            default: index === 0
        }))
    },
    dictadoPrompt: {
        type: OptionType.STRING,
        displayName: "Dictado: contexto y vocabulario",
        description: "Nombres propios, siglas, nombres de servidores o jerga que quieras que el modelo reconozca mejor. Se envía como pista al proveedor; máximo 1000 caracteres.",
        default: "",
        multiline: true,
        placeholder: "Cordy, Vencord, Discord, nombres de personas…",
        componentProps: {
            rows: 3
        }
    },
    dictadoInsertMode: {
        type: OptionType.SELECT,
        displayName: "Dictado: qué hacer al terminar",
        description: "Insertar el texto en la caja de chat para revisarlo o enviarlo, o enviar el mensaje directamente al canal actual.",
        options: [
            { label: "Insertar en la caja de chat", value: "insert", default: true },
            { label: "Enviar el mensaje directamente", value: "send" }
        ]
    },
    dictadoMaxSeconds: {
        type: OptionType.NUMBER,
        displayName: "Dictado: duración máxima de grabación (s)",
        description: "La grabación se detiene y se transcribe automáticamente al alcanzar este límite. Entre 10 y 600 segundos.",
        default: 120,
        min: 10,
        max: 600
    },
    heartbeatInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de heartbeat (s)",
        description: "Segundos entre heartbeats directos para misiones de actividad, juego, transmisión, consola y logros. Recomendado: 20 (mínimo 10).",
        default: 20,
        min: 10,
        max: 60
    },
    desktopHeartbeatInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de heartbeat directo de escritorio (s)",
        description: "Segundos entre heartbeats directos para misiones de juego, transmisión, consola y logros. Discord suele usar unos 60 s; no se recomienda bajar de 20.",
        default: 55,
        min: 20,
        max: 120
    },
    videoInterval: {
        type: OptionType.NUMBER,
        displayName: "Intervalo de progreso de vídeo (s)",
        description: "Cada cuántos segundos se envía el progreso de las misiones de vídeo. Discord recomienda intervalos de 10 a 15 segundos. Recomendado: 10.",
        default: 10,
        min: 5,
        max: 60
    },
    jitter: {
        type: OptionType.BOOLEAN,
        displayName: "Añadir aleatoriedad (jitter)",
        description: "Añade ±20 % aleatorio a las esperas entre peticiones para que el patrón sea menos regular. Recomendado: activado.",
        default: true
    },
    actionDelay: {
        type: OptionType.NUMBER,
        displayName: "Pausa tras inscribirse (s)",
        description: "Espera en segundos después de inscribirse en una misión antes de empezar a enviar progreso. Recomendado: 3.",
        default: 3,
        min: 0,
        max: 30
    },
    attemptOnAnyPlatform: {
        type: OptionType.BOOLEAN,
        displayName: "Intentar tareas de escritorio en cualquier plataforma",
        description: "Permite intentar misiones de juego, transmisión, consola y logros también en navegador, móvil o clientes alternativos usando heartbeats directos por API. Discord puede rechazar algunas peticiones según el cliente.",
        default: true
    },
    playMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para jugar en PC",
        description: "Cómo completar PLAY_ON_DESKTOP y PLAY_ON_DESKTOP_V2. El modo directo funciona con cualquier juego y plataforma; el simulado inyecta un proceso falso en el cliente.",
        options: [
            { label: "Automático (directo y, si falla, simulación local)", value: "auto", default: true },
            { label: "Solo heartbeat directo (cualquier plataforma)", value: "direct" },
            { label: "Solo simulación local (cliente de escritorio)", value: "spoof" }
        ]
    },
    streamMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para transmitir en PC",
        description: "Cómo completar STREAM_ON_DESKTOP. El modo automático intenta el heartbeat directo con una clave de voz y, si Discord lo rechaza, mantiene la simulación local para una transmisión real.",
        options: [
            { label: "Automático (directo y respaldo local)", value: "auto", default: true },
            { label: "Solo heartbeat directo (API)", value: "direct" },
            { label: "Solo simulación local (requiere Go Live real)", value: "spoof" }
        ]
    },
    consoleMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para consolas",
        description: "Cómo intentar PLAY_ON_XBOX y PLAY_ON_PLAYSTATION. Discord puede exigir una cuenta de consola vinculada aunque se use el heartbeat directo.",
        options: [
            { label: "Automático (directo y, si falla, seguimiento de consola)", value: "auto", default: true },
            { label: "Solo heartbeat directo (API)", value: "direct" },
            { label: "Solo seguimiento de consola de Discord", value: "console" }
        ]
    },
    achievementBypass: {
        type: OptionType.BOOLEAN,
        displayName: "Permitir bypass de logros por OAuth (riesgo alto)",
        description: "Autoriza temporalmente la aplicación de la misión con tu cuenta y envía el progreso al backend de la actividad (discordsays.com) para ACHIEVEMENT_IN_ACTIVITY. Es la parte más arriesgada para tu cuenta; desactivado por defecto.",
        default: false
    },
    achievementMode: {
        type: OptionType.SELECT,
        displayName: "Estrategia para logros",
        description: "Cómo completar ACHIEVEMENT_IN_ACTIVITY. El bypass por OAuth solo se usa si «Permitir bypass de logros por OAuth» está activado.",
        options: [
            { label: "Automático (heartbeat y, si se permite, OAuth)", value: "auto", default: true },
            { label: "Solo heartbeat", value: "heartbeat" },
            { label: "Solo OAuth (Discord Says)", value: "discordsays" }
        ]
    },
    playSessionTail: {
        type: OptionType.NUMBER,
        displayName: "Cola de sesión tras completar (min)",
        description: "Minutos que se mantiene el proceso simulado después de completar una misión de juego. Se elige un valor aleatorio entre el 40 % y el 100 % de este máximo. 0 lo desactiva.",
        default: 2,
        min: 0,
        max: 30
    },
    taskOrder: {
        type: OptionType.STRING,
        displayName: "Prioridad de tipos de tarea",
        description: "Lista separada por comas con el orden en que se eligen las tareas compatibles cuando una misión ofrece varias.",
        default: "PLAY_ON_DESKTOP,PLAY_ON_DESKTOP_V2,PLAY_ACTIVITY,WATCH_VIDEO,WATCH_VIDEO_ON_MOBILE,STREAM_ON_DESKTOP,ACHIEVEMENT_IN_ACTIVITY,PLAY_ON_XBOX,PLAY_ON_PLAYSTATION,ACHIEVEMENT_IN_GAME"
    },
    showUnsupported: {
        type: OptionType.BOOLEAN,
        displayName: "Mostrar misiones sin tareas ejecutables",
        description: "Muestra también misiones que no tienen ninguna tarea que Cordy pueda intentar.",
        default: true
    },

    // ─── Activación de add-ons comunitarias ──────────────────────────────
    enableFakeDeafen: {
        type: OptionType.BOOLEAN,
        displayName: "Activar FakeDeafen (sordera simulada)",
        description: "Permite aparentar estar sordo o silenciado ante los demás sin dejar de oír realmente. Empieza desactivado para no alterar tu estado de voz sin permiso.",
        default: false
    },
    enableVoiceChatUtilities: {
        type: OptionType.BOOLEAN,
        displayName: "Activar VoiceChatUtilities (acciones masivas en canales de voz)",
        description: "Añade al menú contextual de canales de voz opciones para silenciar, ensordecer, mover o desconectar a todos sus miembros. Empieza desactivado por sus efectos sobre terceros.",
        default: false
    },
    enableBetterActivities: {
        type: OptionType.BOOLEAN,
        displayName: "Activar BetterActivities (actividades mejoradas)",
        description: "Muestra iconos de actividad en la lista de miembros, un carrusel de todas las actividades en perfiles y el panel de actividades de la cuenta.",
        default: false
    },
    enableFollowUser: {
        type: OptionType.BOOLEAN,
        displayName: "Activar FollowUser (seguir a un usuario en voz)",
        description: "Añade al menú contextual de usuario la opción de seguir a esa persona y entrar en su mismo canal de voz.",
        default: false
    },
    enableNotifyUserChanges: {
        type: OptionType.BOOLEAN,
        displayName: "Activar NotifyUserChanges (avisos de cambios de usuarios)",
        description: "Vigila los cambios de estado, voz, perfil, apodo y actividad de las personas que elijas y muestra notificaciones e historial.",
        default: false
    },
    enableChannelTabs: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ChannelTabs (pestañas de canales)",
        description: "Añade una barra de pestañas para cambiar rápidamente entre canales y mensajes directos.",
        default: false
    },
    enableHotkeyNav: {
        type: OptionType.BOOLEAN,
        displayName: "Activar HotkeyNav (navegación por atajos)",
        description: "Permite saltar a notificaciones, mensajes directos, servidores y canales con atajos de teclado y pistas visuales.",
        default: false
    },
    enableMinimalCallBar: {
        type: OptionType.BOOLEAN,
        displayName: "Activar MinimalCallBar (barra de llamada compacta)",
        description: "Sustituye el panel grande de llamadas por una barra compacta para llamadas privadas y canales de voz de servidores.",
        default: false
    },
    enableBetterBlockIgnore: {
        type: OptionType.BOOLEAN,
        displayName: "Activar BetterBlockIgnore (bloqueo e ignorados más completos)",
        description: "Oculta de forma más completa los mensajes, respuestas, menciones y reacciones de usuarios bloqueados o ignorados.",
        default: false
    },
    enableCompactDMBar: {
        type: OptionType.BOOLEAN,
        displayName: "Activar CompactDMBar (barra de MD compacta)",
        description: "Permite alternar la barra lateral de Inicio/Mensajes directos entre el diseño normal y una barra compacta solo con iconos.",
        default: false
    },
    enableEntranceSounds: {
        type: OptionType.BOOLEAN,
        displayName: "Activar EntranceSounds (sonidos de entrada)",
        description: "Desbloquea el selector nativo de sonidos de entrada de Discord y reproduce sonidos entre servidores a través de la voz.",
        default: false
    },
    enableAntiRickroll: {
        type: OptionType.BOOLEAN,
        displayName: "Activar AntiRickroll (aviso de enlaces engañosos)",
        description: "Muestra un aviso en los mensajes que contienen enlaces de Rickroll conocidos, enmascarados o añadidos por ti.",
        default: false
    },

    // ─── FakeDeafen ──────────────────────────────────────────────────────
    fakeMute: {
        type: OptionType.BOOLEAN,
        displayName: "FakeDeafen: simular silencio",
        description: "Aparece como silenciado ante los demás cuando la sordera simulada está activada.",
        default: true
    },
    fakeDeafen: {
        type: OptionType.BOOLEAN,
        displayName: "FakeDeafen: simular sordera",
        description: "Aparece como sordo ante los demás cuando la sordera simulada está activada.",
        default: true
    },
    showButton: {
        type: OptionType.BOOLEAN,
        displayName: "FakeDeafen: mostrar botón",
        description: "Muestra el botón de sordera simulada en la zona de la cuenta.",
        default: true
    },
    enableKeybind: {
        type: OptionType.BOOLEAN,
        displayName: "FakeDeafen: usar atajo Ctrl+Mayús+Q",
        description: "Activa el atajo Ctrl+Mayús+Q para alternar la sordera simulada.",
        default: true
    },

    // ─── VoiceChatUtilities ──────────────────────────────────────────────
    waitAfter: {
        type: OptionType.SLIDER,
        displayName: "VoiceChatUtilities: acciones antes de esperar",
        description: "Número de acciones de API que se realizan antes de hacer una pausa para evitar límites de velocidad.",
        default: 5,
        markers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
        stickToMarkers: true
    },
    waitSeconds: {
        type: OptionType.SLIDER,
        displayName: "VoiceChatUtilities: espera entre pausas (s)",
        description: "Tiempo en segundos que se espera entre cada grupo de acciones.",
        default: 2,
        markers: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10],
        stickToMarkers: false
    },

    // ─── BetterActivities ────────────────────────────────────────────────
    memberList: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: iconos en la lista de miembros",
        description: "Muestra iconos de actividad en la lista de miembros.",
        default: true
    },
    betterActivitiesIconSize: {
        type: OptionType.SLIDER,
        displayName: "BetterActivities: tamaño de iconos",
        description: "Tamaño en píxeles de los iconos de actividad.",
        markers: [10, 15, 20],
        default: 15,
        stickToMarkers: false
    },
    specialFirst: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: destacar Spotify y Twitch",
        description: "Muestra primero las actividades especiales (Spotify y Twitch).",
        default: true
    },
    renderGifs: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: permitir GIF",
        description: "Permite renderizar GIF como iconos de actividad.",
        default: true
    },
    removeGameActivityStatus: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: ocultar estado de actividad de juego",
        description: "Elimina el icono y el estado de actividad de juego del perfil. Puede requerir reiniciar Discord.",
        default: false
    },
    userPopout: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: todas las actividades en el perfil",
        description: "Muestra todas las actividades en el perfil emergente y en la barra lateral del perfil. Puede requerir reiniciar Discord.",
        default: true
    },
    hideTooltip: {
        type: OptionType.BOOLEAN,
        displayName: "BetterActivities: ocultar actividades en tooltips",
        description: "Oculta las actividades en varios lugares cuando el tooltip ya está desactivado.",
        default: true
    },
    allActivitiesStyle: {
        type: OptionType.SELECT,
        displayName: "BetterActivities: estilo de todas las actividades",
        description: "Cómo mostrar todas las actividades en el perfil.",
        options: [
            { label: "Carrusel", value: "carousel", default: true },
            { label: "Lista", value: "list" }
        ]
    },

    // ─── FollowUser ──────────────────────────────────────────────────────
    executeOnFollow: {
        type: OptionType.BOOLEAN,
        displayName: "FollowUser: entrar al canal al seguir",
        description: "Hace que entres en el mismo canal de voz en cuanto empiezas a seguir a un usuario.",
        default: true
    },
    onlyManualTrigger: {
        type: OptionType.BOOLEAN,
        displayName: "FollowUser: solo activar manualmente",
        description: "Solo sigue al usuario cuando pulsas el indicador, sin reaccionar automáticamente a sus cambios de voz.",
        default: false
    },
    followLeave: {
        type: OptionType.BOOLEAN,
        displayName: "FollowUser: salir cuando el usuario salga",
        description: "También te desconecta del canal de voz cuando el usuario seguido se va.",
        default: false
    },
    autoMoveBack: {
        type: OptionType.BOOLEAN,
        displayName: "FollowUser: volver si te mueven",
        description: "Vuelve automáticamente al canal de voz del usuario seguido si te mueven a otro.",
        default: false
    },
    followUserId: {
        type: OptionType.STRING,
        displayName: "FollowUser: ID del usuario seguido",
        description: "ID del usuario seguido. Se gestiona desde el menú contextual y el indicador.",
        default: "",
        hidden: true
    },
    channelFull: {
        type: OptionType.BOOLEAN,
        displayName: "FollowUser: esperar si el canal está lleno",
        description: "Intenta moverte al canal cuando vuelve a haber sitio.",
        default: true
    },

    // ─── NotifyUserChanges ───────────────────────────────────────────────
    accounts: {
        type: OptionType.CUSTOM,
        displayName: "NotifyUserChanges: cuentas vigiladas",
        description: "Datos internos de las personas vigiladas y su historial.",
        default: {} as Record<string, unknown>,
        hidden: true
    },
    migrated: {
        type: OptionType.CUSTOM,
        displayName: "NotifyUserChanges: migración realizada",
        description: "Marcador interno de migración de ajustes.",
        default: false,
        hidden: true
    },
    userIds: {
        type: OptionType.CUSTOM,
        displayName: "NotifyUserChanges: IDs heredados",
        description: "Lista heredada de IDs de usuarios a migrar.",
        default: "",
        hidden: true
    },
    notifyStatus: {
        type: OptionType.CUSTOM,
        displayName: "NotifyUserChanges: avisar de estado heredado",
        description: "Valor inicial para avisos de estado al migrar.",
        default: true,
        hidden: true
    },
    notifyVoice: {
        type: OptionType.CUSTOM,
        displayName: "NotifyUserChanges: avisar de voz heredado",
        description: "Valor inicial para avisos de voz al migrar.",
        default: false,
        hidden: true
    },

    // ─── ChannelTabs ─────────────────────────────────────────────────────
    tabBarPosition: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: posición de la barra",
        description: "Coloca la barra de pestañas arriba o abajo del área de contenido.",
        options: [
            { label: "Arriba", value: "top", default: true },
            { label: "Abajo", value: "bottom" }
        ]
    },
    showServerIcon: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: mostrar icono del servidor o usuario",
        description: "Muestra el icono del servidor o del usuario en las etiquetas de pestaña.",
        default: true
    },
    autoOpenDMs: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: abrir mensajes directos nuevos",
        description: "Abre automáticamente pestañas para mensajes directos nuevos en segundo plano.",
        default: false
    },
    autoOpenMentions: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: abrir menciones nuevas",
        description: "Abre automáticamente pestañas para menciones en segundo plano.",
        default: false
    },
    restoreTabs: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: restaurar pestañas",
        description: "Restaura las pestañas al reiniciar Discord.",
        default: true
    },
    tabOverflowMode: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: modo de desbordamiento",
        description: "Cómo gestionar demasiadas pestañas.",
        options: [
            { label: "Desplazamiento", value: "scroll", default: true },
            { label: "Comprimir", value: "compress" },
            { label: "Menú desplegable", value: "dropdown" }
        ]
    },
    fontSize: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: tamaño de fuente (px)",
        description: "Tamaño de fuente de las pestañas en píxeles.",
        default: 12
    },
    tabHeight: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: altura de pestaña (px)",
        description: "Altura de las pestañas en píxeles.",
        default: 26
    },
    iconSize: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: tamaño de icono (px)",
        description: "Tamaño de los iconos de pestaña en píxeles.",
        default: 16
    },
    tabGap: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: separación entre pestañas (px)",
        description: "Espacio horizontal entre pestañas en píxeles.",
        default: 2
    },
    tabPadding: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: relleno horizontal (px)",
        description: "Relleno horizontal de cada pestaña en píxeles.",
        default: 8
    },
    tabRadius: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: radio de esquinas (px)",
        description: "Radio de las esquinas de las pestañas en píxeles.",
        default: 4
    },
    bottomMargin: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: margen inferior (px)",
        description: "Separación debajo de la barra de pestañas en píxeles.",
        default: 4
    },
    animationSpeed: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: velocidad de animación (ms)",
        description: "Velocidad de animación en milisegundos (0 la desactiva).",
        default: 150
    },
    tabMaxWidth: {
        type: OptionType.NUMBER,
        displayName: "ChannelTabs: anchura máxima (px)",
        description: "Anchura máxima de cada pestaña en píxeles (0 = sin límite).",
        default: 0
    },
    closeButtonVisibility: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: botón de cerrar",
        description: "Cuándo mostrar el botón de cerrar de la pestaña.",
        options: [
            { label: "Siempre", value: "always", default: true },
            { label: "Al pasar el cursor", value: "hover" },
            { label: "Nunca", value: "never" }
        ]
    },
    activeTabStyle: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: estilo de pestaña activa",
        description: "Aspecto visual de la pestaña activa.",
        options: [
            { label: "Fondo sólido", value: "solid", default: true },
            { label: "Subrayado inferior", value: "underline" },
            { label: "Forma de píldora", value: "pill" }
        ]
    },
    doubleClickAction: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: acción al hacer doble clic",
        description: "Qué hace un doble clic sobre una pestaña.",
        options: [
            { label: "Fijar o desfijar", value: "pin", default: true },
            { label: "Cerrar pestaña", value: "close" },
            { label: "Ninguna", value: "none" }
        ]
    },
    contextMenuMode: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: posición en menú contextual",
        description: "Dónde colocar las acciones de pestañas en el menú contextual.",
        options: [
            { label: "Arriba (sobre las opciones de Discord)", value: "top" },
            { label: "Abajo (bajo las opciones de Discord)", value: "bottom" },
            { label: "Híbrido (por acción)", value: "hybrid", default: true }
        ]
    },
    tabActionConfigs: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: configuración de acciones",
        description: "Posiciones por acción del menú contextual (JSON interno).",
        default: "",
        hidden: true
    },
    tabsSubmenuPosition: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: posición del submenú",
        description: "Posición del submenú de pestañas cuando las acciones están ocultas.",
        options: [
            { label: "Encima de las opciones de Discord", value: "above" },
            { label: "Debajo de las opciones de Discord", value: "below", default: true }
        ]
    },
    pinIconOpacity: {
        type: OptionType.SLIDER,
        displayName: "ChannelTabs: opacidad del icono de fijar",
        description: "Opacidad del icono de fijar (0 = oculto, 1 = totalmente visible).",
        default: 0.4,
        markers: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        stickToMarkers: false
    },
    closeIconOpacity: {
        type: OptionType.SLIDER,
        displayName: "ChannelTabs: opacidad del botón de cerrar",
        description: "Opacidad del botón de cerrar (0 = oculto, 1 = totalmente visible).",
        default: 0,
        markers: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        stickToMarkers: false
    },
    maxGroupIcons: {
        type: OptionType.SLIDER,
        displayName: "ChannelTabs: iconos máximos de grupo",
        description: "Número máximo de iconos hijos mostrados en una ficha de grupo contraída.",
        default: 3,
        markers: [1, 2, 3, 4, 5, 6, 7, 8],
        stickToMarkers: true
    },
    groupChipStyle: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: estilo de ficha de grupo",
        description: "Aspecto de la ficha de grupo contraída.",
        options: [
            { label: "Compacta (nombre + iconos)", value: "compact", default: true },
            { label: "Minimalista (solo nombre)", value: "minimal" }
        ]
    },
    emptyGroupBehavior: {
        type: OptionType.SELECT,
        displayName: "ChannelTabs: grupos vacíos",
        description: "Qué ocurre cuando se quita la última pestaña de un grupo.",
        options: [
            { label: "Disolver el grupo", value: "dissolve", default: true },
            { label: "Mantener el grupo vacío", value: "keep" }
        ]
    },
    savedTabs: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: pestañas guardadas",
        description: "Pestañas guardadas (interno).",
        default: "",
        hidden: true
    },
    keybind_nextTab: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de pestaña siguiente",
        description: "Atajo para ir a la pestaña siguiente.",
        default: "ctrl+Tab"
    },
    keybind_nextTab_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de pestaña siguiente",
        description: "Activa el atajo para ir a la pestaña siguiente.",
        default: true
    },
    keybind_prevTab: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de pestaña anterior",
        description: "Atajo para ir a la pestaña anterior.",
        default: "ctrl+shift+Tab"
    },
    keybind_prevTab_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de pestaña anterior",
        description: "Activa el atajo para ir a la pestaña anterior.",
        default: true
    },
    keybind_closeTab: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de cerrar pestaña",
        description: "Atajo para cerrar la pestaña activa.",
        default: "ctrl+KeyW"
    },
    keybind_closeTab_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de cerrar pestaña",
        description: "Activa el atajo para cerrar la pestaña activa.",
        default: true
    },
    keybind_nextTabBracket: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de pestaña siguiente (corchete)",
        description: "Atajo alternativo para ir a la pestaña siguiente.",
        default: "ctrl+shift+BracketRight"
    },
    keybind_nextTabBracket_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de pestaña siguiente (corchete)",
        description: "Activa el atajo alternativo para ir a la pestaña siguiente.",
        default: false
    },
    keybind_prevTabBracket: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de pestaña anterior (corchete)",
        description: "Atajo alternativo para ir a la pestaña anterior.",
        default: "ctrl+shift+BracketLeft"
    },
    keybind_prevTabBracket_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de pestaña anterior (corchete)",
        description: "Activa el atajo alternativo para ir a la pestaña anterior.",
        default: false
    },
    keybind_tabByNumber: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de pestaña por número",
        description: "Atajo para activar una pestaña por número (1-9).",
        default: "ctrl+shift"
    },
    keybind_tabByNumber_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de pestaña por número",
        description: "Activa los atajos para activar pestañas por número.",
        default: false
    },
    keybind_groupTabs: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de agrupar pestañas",
        description: "Atajo para agrupar las pestañas seleccionadas.",
        default: "ctrl+KeyG"
    },
    keybind_groupTabs_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de agrupar pestañas",
        description: "Activa el atajo para agrupar pestañas.",
        default: true
    },
    keybind_ungroupTabs: {
        type: OptionType.STRING,
        displayName: "ChannelTabs: atajo de desagrupar pestañas",
        description: "Atajo para deshacer el grupo de pestañas seleccionado.",
        default: "ctrl+shift+KeyG"
    },
    keybind_ungroupTabs_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "ChannelTabs: activar atajo de desagrupar pestañas",
        description: "Activa el atajo para desagrupar pestañas.",
        default: true
    },

    // ─── HotkeyNav ───────────────────────────────────────────────────────
    keybind_notificationLayer: {
        type: OptionType.STRING,
        displayName: "HotkeyNav: modificadores de notificaciones",
        description: "Teclas modificadoras para saltar a notificaciones (por ejemplo, alt o ctrl+alt).",
        default: "ctrl+alt"
    },
    keybind_dmPositionalLayer: {
        type: OptionType.STRING,
        displayName: "HotkeyNav: modificadores de mensajes directos",
        description: "Teclas modificadoras para saltar a un mensaje directo por posición.",
        default: "alt"
    },
    keybind_serverPositionalLayer: {
        type: OptionType.STRING,
        displayName: "HotkeyNav: modificadores de servidores",
        description: "Teclas modificadoras para saltar a un servidor por posición.",
        default: "alt+shift"
    },
    keybind_notificationLayer_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: activar atajos de notificaciones",
        description: "Activa los atajos para saltar a notificaciones.",
        default: true
    },
    keybind_dmPositionalLayer_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: activar atajos de mensajes directos",
        description: "Activa los atajos posicionales de mensajes directos.",
        default: true
    },
    keybind_serverPositionalLayer_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: activar atajos de servidores",
        description: "Activa los atajos posicionales de servidores.",
        default: true
    },
    trackDms: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: seguir mensajes directos sin leer",
        description: "Incluye los mensajes directos sin leer en la capa de notificaciones.",
        default: true
    },
    trackMentions: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: seguir menciones",
        description: "Incluye las menciones en la capa de notificaciones.",
        default: true
    },
    trackRolePings: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: seguir pings de rol",
        description: "Incluye los pings de rol en la capa de notificaciones (agrupados con menciones).",
        default: true
    },
    trackEveryone: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: seguir @everyone y @here",
        description: "Incluye @everyone y @here en la capa de notificaciones (agrupados con menciones).",
        default: true
    },
    priorityOrder: {
        type: OptionType.STRING,
        displayName: "HotkeyNav: prioridad de notificaciones",
        description: "Orden de prioridad separado por comas: dm, mention, role, everyone.",
        default: "dm,mention,role,everyone"
    },
    keybind_channelNav_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: activar atajos de canales",
        description: "Activa los atajos para navegar de categoría a canal.",
        default: true
    },
    keybind_channelNav: {
        type: OptionType.STRING,
        displayName: "HotkeyNav: modificadores de canales",
        description: "Teclas modificadoras para navegar por canales.",
        default: "ctrl"
    },
    channelNavMode: {
        type: OptionType.SELECT,
        displayName: "HotkeyNav: modo de navegación de canales",
        description: "Cómo elegir categoría y canal.",
        options: [
            { label: "Con estado: entra en la categoría y luego elige canal", value: "stateful", default: true },
            { label: "Acorde: secuencia rápida de dos teclas", value: "chord" }
        ]
    },
    channelTimeout: {
        type: OptionType.NUMBER,
        displayName: "HotkeyNav: tiempo de espera (ms)",
        description: "Tiempo de espera en milisegundos para el estado de categoría o el acorde.",
        default: 3000
    },
    includeCollapsedCategories: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: incluir categorías contraídas",
        description: "Incluye los canales de categorías contraídas.",
        default: true
    },
    treatFavoritesAsCategory: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: favoritos como categoría",
        description: "Trata los canales fijados o favoritos como una categoría propia (Ctrl+1).",
        default: true
    },
    alwaysShowHints: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: mostrar pistas siempre",
        description: "Muestra siempre las pistas de teclas, incluso cuando no hay notificaciones.",
        default: true
    },
    showHintsOnModHold: {
        type: OptionType.BOOLEAN,
        displayName: "HotkeyNav: pistas al mantener modificadores",
        description: "Muestra las pistas relevantes al mantener una tecla modificadora cuando «mostrar siempre» está desactivado.",
        default: true
    },
    keycapSide: {
        type: OptionType.SELECT,
        displayName: "HotkeyNav: lado de las pistas",
        description: "A qué lado del avatar se muestran las pistas de teclas.",
        options: [
            { label: "Izquierda", value: "left", default: true },
            { label: "Derecha", value: "right" }
        ]
    },
    keycapStyle: {
        type: OptionType.SELECT,
        displayName: "HotkeyNav: estilo de las pistas",
        description: "Estilo visual de las pistas de teclas.",
        options: [
            { label: "Contorno", value: "outlined", default: true },
            { label: "Relleno", value: "filled" },
            { label: "Minimalista", value: "minimal" }
        ]
    },
    keycapSize: {
        type: OptionType.NUMBER,
        displayName: "HotkeyNav: tamaño de las pistas (px)",
        description: "Tamaño de las pistas de teclas en píxeles.",
        default: 18
    },
    hintOpacity: {
        type: OptionType.NUMBER,
        displayName: "HotkeyNav: opacidad de las pistas",
        description: "Opacidad de las pistas de teclas (0,1 a 1,0).",
        default: 1.0
    },

    // ─── MinimalCallBar ──────────────────────────────────────────────────
    displayMode: {
        type: OptionType.SELECT,
        displayName: "MinimalCallBar: modo de visualización",
        description: "Dónde aparece la barra de llamada compacta (se puede cambiar con un atajo).",
        options: [
            { label: "Franja integrada (bajo las pestañas)", value: "strip", default: true },
            { label: "Integrada en las pestañas", value: "tab" },
            { label: "Franja inferior (sobre la entrada de texto)", value: "bottom" }
        ]
    },
    showMic: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar micrófono",
        description: "Muestra el botón para activar o desactivar el micrófono.",
        default: true
    },
    showDeafen: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar auriculares",
        description: "Muestra el botón para ensordecer o recuperar el audio.",
        default: true
    },
    showCamera: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar cámara",
        description: "Muestra el botón de la cámara.",
        default: true
    },
    showScreenshare: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar compartir pantalla",
        description: "Muestra el botón de compartir pantalla.",
        default: true
    },
    showOverflow: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar menú adicional",
        description: "Muestra el botón del menú de opciones adicionales.",
        default: true
    },
    responsiveAvatars: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: avatares adaptativos",
        description: "Muestra tantos avatares como quepan en la barra e ignora el máximo configurado.",
        default: true
    },
    maxVisibleAvatars: {
        type: OptionType.NUMBER,
        displayName: "MinimalCallBar: máximo de avatares",
        description: "Número máximo de avatares antes de mostrar el contador +N cuando los adaptativos están desactivados.",
        default: 3
    },
    tooltipUsers: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: usuarios en tooltip",
        description: "Muestra la lista de usuarios al pasar el cursor por la barra.",
        default: true
    },
    tooltipDuration: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: duración en tooltip",
        description: "Muestra la duración de la llamada al pasar el cursor por la barra.",
        default: true
    },
    tooltipChannel: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: canal en tooltip",
        description: "Muestra la información del canal al pasar el cursor por la barra.",
        default: true
    },
    hoverDelay: {
        type: OptionType.NUMBER,
        displayName: "MinimalCallBar: retraso del tooltip (ms)",
        description: "Milisegundos de espera antes de mostrar el tooltip.",
        default: 300
    },
    clickAction: {
        type: OptionType.SELECT,
        displayName: "MinimalCallBar: acción al clic",
        description: "Qué hace pulsar la barra.",
        options: [
            { label: "Alternar panel completo", value: "toggleOverlay", default: true },
            { label: "Ir a la llamada", value: "navigate" }
        ]
    },
    expandWhenViewing: {
        type: OptionType.SELECT,
        displayName: "MinimalCallBar: expandir al ver el canal",
        description: "Muestra el panel completo mientras estás viendo el propio canal de la llamada.",
        options: [
            { label: "Solo canales de voz de servidor", value: "guild", default: true },
            { label: "Nunca (siempre compacta)", value: "never" },
            { label: "Siempre (también llamadas privadas)", value: "always" }
        ]
    },
    showVoiceTextChat: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mostrar chat de texto del canal de voz",
        description: "Muestra el chat de texto del canal de voz en lugar de una página vacía cuando la vista de llamada está contraída.",
        default: true
    },
    keepBarWhenExpanded: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: mantener barra al expandir",
        description: "Mantiene visible la barra compacta mientras se muestra la vista completa de la llamada.",
        default: false
    },
    keybind_cycleMode: {
        type: OptionType.STRING,
        displayName: "MinimalCallBar: atajo de cambiar modo",
        description: "Atajo para cambiar el modo de visualización.",
        default: "ctrl+shift+KeyM"
    },
    keybind_cycleMode_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: activar atajo de cambiar modo",
        description: "Activa el atajo para cambiar el modo de visualización.",
        default: true
    },
    keybind_expandCollapse: {
        type: OptionType.STRING,
        displayName: "MinimalCallBar: atajo de expandir o contraer",
        description: "Atajo para expandir o contraer la llamada.",
        default: ""
    },
    keybind_expandCollapse_enabled: {
        type: OptionType.BOOLEAN,
        displayName: "MinimalCallBar: activar atajo de expandir o contraer",
        description: "Activa el atajo para expandir o contraer la llamada.",
        default: false
    },

    // ─── BetterBlockIgnore ───────────────────────────────────────────────
    hideBlockedMessages: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ocultar grupos bloqueados",
        description: "Oculta los grupos de mensajes bloqueados en lugar de mostrar el marcador contraído de Discord.",
        default: true
    },
    ignoreMessages: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ignorar mensajes entrantes",
        description: "Descarta por completo los mensajes entrantes escritos por usuarios bloqueados o ignorados.",
        default: false
    },
    applyToIgnoredUsers: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: aplicar a ignorados",
        description: "Aplica también los filtros a usuarios ignorados.",
        default: true
    },
    hideReactionsFromBlockedUsers: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ocultar reacciones",
        description: "Oculta las reacciones nuevas y a los usuarios bloqueados o ignorados en la lista de reacciones.",
        default: true
    },
    hideRepliesToBlockedUsers: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ocultar respuestas",
        description: "Oculta las respuestas directas a mensajes de usuarios bloqueados o ignorados.",
        default: true
    },
    hideMentionsOfBlockedUsers: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ocultar menciones",
        description: "Oculta los mensajes que mencionan a usuarios bloqueados o ignorados.",
        default: true
    },
    hideSidebarMembers: {
        type: OptionType.BOOLEAN,
        displayName: "BetterBlockIgnore: ocultar miembros de la lista",
        description: "Quita a los usuarios bloqueados o ignorados de la lista de miembros del canal.",
        default: true
    },

    // ─── CompactDMBar ────────────────────────────────────────────────────
    compactMode: {
        type: OptionType.BOOLEAN,
        displayName: "CompactDMBar: modo compacto",
        description: "Recuerda si la barra lateral de mensajes directos está compacta o con anchura normal.",
        default: true,
        hidden: true
    },
    homeWidth: {
        type: OptionType.NUMBER,
        displayName: "CompactDMBar: anchura de Inicio",
        description: "Recuerda la anchura de la barra lateral de Inicio/Friends por separado.",
        default: 0,
        hidden: true
    },
    guildWidth: {
        type: OptionType.NUMBER,
        displayName: "CompactDMBar: anchura de servidor",
        description: "Recuerda la anchura de la barra lateral de canales de servidor por separado.",
        default: 0,
        hidden: true
    },

    // ─── AntiRickroll ────────────────────────────────────────────────────
    customLinks: {
        type: OptionType.STRING,
        displayName: "AntiRickroll: enlaces personalizados",
        description: "Enlaces adicionales que se comprobarán como Rickroll, separados por comas.",
        default: ""
    },
    customVideoIds: {
        type: OptionType.STRING,
        displayName: "AntiRickroll: vídeos personalizados",
        description: "IDs de vídeos de YouTube que se comprobarán como Rickroll, separados por comas.",
        default: ""
    },

    // ─── Add-ons portadas de Equicord y otras fuentes ────────────────────
    enableBetterPollDetails: {
        type: OptionType.BOOLEAN,
        displayName: "Activar BetterPollDetails (detalles de encuestas)",
        description: "Muestra porcentajes y recuentos de votos en las encuestas antes de votar o de que caduquen, sin impedir votar.",
        default: false
    },
    enableUnreadCountBadge: {
        type: OptionType.BOOLEAN,
        displayName: "Activar UnreadCountBadge (contador de no leídos)",
        description: "Muestra insignias con el número de mensajes sin leer en canales e hilos de la lista de canales.",
        default: false
    },
    unreadShowOnMutedChannels: {
        type: OptionType.BOOLEAN,
        displayName: "UnreadCountBadge: mostrar en canales silenciados",
        description: "Muestra el contador de no leídos también en canales e hilos silenciados.",
        default: false
    },
    unreadNotificationCountLimit: {
        type: OptionType.BOOLEAN,
        displayName: "UnreadCountBadge: limitar a +99",
        description: "Muestra «+99» en lugar de la cifra real cuando hay más de 99 mensajes sin leer.",
        default: false
    },
    enableMediaPlaybackSpeed: {
        type: OptionType.BOOLEAN,
        displayName: "Activar MediaPlaybackSpeed (velocidad de reproducción)",
        description: "Permite cambiar la velocidad de mensajes de voz, audios y vídeos, y fijar una velocidad inicial.",
        default: false
    },
    mediaDefaultVoiceMessageSpeed: {
        type: OptionType.SLIDER,
        displayName: "MediaPlaybackSpeed: velocidad de mensajes de voz",
        description: "Velocidad inicial aplicada al reproducir un mensaje de voz.",
        default: 1,
        markers: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5],
        stickToMarkers: true
    },
    mediaDefaultVideoSpeed: {
        type: OptionType.SLIDER,
        displayName: "MediaPlaybackSpeed: velocidad de vídeos",
        description: "Velocidad inicial aplicada a los vídeos.",
        default: 1,
        markers: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5],
        stickToMarkers: true
    },
    mediaDefaultAudioSpeed: {
        type: OptionType.SLIDER,
        displayName: "MediaPlaybackSpeed: velocidad de audios",
        description: "Velocidad inicial aplicada a los audios.",
        default: 1,
        markers: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5],
        stickToMarkers: true
    },
    enableReplyPingControl: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ReplyPingControl (ping en respuestas)",
        description: "Controla cuándo recibes un ping al responder a tus mensajes, con listas de permitidos y bloqueados.",
        default: false
    },
    replyPingAlwaysOnReply: {
        type: OptionType.BOOLEAN,
        displayName: "ReplyPingControl: avisar siempre en respuestas",
        description: "Recibe siempre un ping cuando alguien responda a un mensaje tuyo, salvo que esté en la lista de bloqueados.",
        default: false
    },
    replyPingWhitelist: {
        type: OptionType.STRING,
        displayName: "ReplyPingControl: lista de permitidos",
        description: "IDs de usuario separados por comas de quienes siempre quieres recibir ping al responder.",
        default: ""
    },
    replyPingBlacklist: {
        type: OptionType.STRING,
        displayName: "ReplyPingControl: lista de bloqueados",
        description: "IDs de usuario separados por comas de quienes nunca quieres recibir ping al responder.",
        default: ""
    },
    enableFindReply: {
        type: OptionType.BOOLEAN,
        displayName: "Activar FindReply (buscar respuestas)",
        description: "Añade al menú del mensaje un botón para saltar a la primera respuesta y recorrer las demás.",
        default: false
    },
    findReplyIncludePings: {
        type: OptionType.BOOLEAN,
        displayName: "FindReply: incluir menciones",
        description: "Considera también respuestas los mensajes posteriores que mencionan directamente al autor.",
        default: false
    },
    findReplyIncludeAuthor: {
        type: OptionType.BOOLEAN,
        displayName: "FindReply: incluir respuestas al autor",
        description: "Considera también respuestas los mensajes posteriores que responden a cualquier mensaje del mismo autor.",
        default: false
    },
    findReplyHideButtonIfNoReply: {
        type: OptionType.BOOLEAN,
        displayName: "FindReply: ocultar botón sin respuestas",
        description: "Oculta el botón del menú cuando no se encuentra ninguna respuesta para el mensaje.",
        default: true
    },
    enableBetterInvites: {
        type: OptionType.BOOLEAN,
        displayName: "Activar BetterInvites (invitaciones mejoradas)",
        description: "Muestra la caducidad y quién envió una invitación, su perfil y permite explorar servidores descubribles antes de unirte.",
        default: false
    },
    enableMessageLinkTooltip: {
        type: OptionType.BOOLEAN,
        displayName: "Activar MessageLinkTooltip (vista previa de mensajes)",
        description: "Muestra una vista previa del mensaje al pasar el ratón por enlaces a mensajes, respuestas y mensajes reenviados.",
        default: false
    },
    messageLinkOnLink: {
        type: OptionType.BOOLEAN,
        displayName: "MessageLinkTooltip: enlaces a mensajes",
        description: "Muestra la vista previa al pasar el ratón por enlaces a mensajes.",
        default: true
    },
    messageLinkOnReply: {
        type: OptionType.BOOLEAN,
        displayName: "MessageLinkTooltip: respuestas",
        description: "Muestra la vista previa al pasar el ratón por las respuestas.",
        default: true
    },
    messageLinkOnForward: {
        type: OptionType.BOOLEAN,
        displayName: "MessageLinkTooltip: reenvíos",
        description: "Muestra la vista previa al pasar el ratón por los mensajes reenviados.",
        default: true
    },
    messageLinkDisplay: {
        type: OptionType.SELECT,
        displayName: "MessageLinkTooltip: estilo de vista previa",
        description: "Estilo de visualización del mensaje en la vista previa.",
        options: [
            { label: "Igual que el mensaje", value: "auto", default: true },
            { label: "Compacto", value: "compact" },
            { label: "Cómodo", value: "cozy" }
        ]
    },
    enableExportMessages: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ExportMessages (exportar mensajes)",
        description: "Añade al menú contextual de los mensajes la opción de exportarlos a un archivo de texto.",
        default: false
    },
    exportMessagesOpenFileAfterExport: {
        type: OptionType.BOOLEAN,
        displayName: "ExportMessages: mostrar archivo exportado",
        description: "Intenta abrir la carpeta del archivo exportado al terminar, en la versión de escritorio.",
        default: true
    },
    exportMessagesExportContacts: {
        type: OptionType.BOOLEAN,
        displayName: "ExportMessages: exportar contactos",
        description: "Añade un botón en la pestaña Amigos para copiar tu lista de amigos y solicitudes. Requiere recargar Discord.",
        default: false
    },
    enableDownloadAllAttachments: {
        type: OptionType.BOOLEAN,
        displayName: "Activar DownloadAllAttachments (descargar adjuntos)",
        description: "Añade un botón al menú del mensaje para descargar todos sus adjuntos en un ZIP.",
        default: false
    },
    downloadAllFileTypes: {
        type: OptionType.BOOLEAN,
        displayName: "DownloadAllAttachments: incluir archivos no multimedia",
        description: "Añade la URL original del adjunto como alternativa cuando falla el proxy de Discord, necesaria para algunos archivos que no son imágenes, vídeos ni audio. Actívalo solo si confías en el remitente.",
        default: false
    },
    enableSplitLargeMessages: {
        type: OptionType.BOOLEAN,
        displayName: "Activar SplitLargeMessages (dividir mensajes largos)",
        description: "Divide automáticamente los mensajes que superan el límite de Discord en varios mensajes.",
        default: false
    },
    splitSendDelay: {
        type: OptionType.SLIDER,
        displayName: "SplitLargeMessages: retraso entre partes (s)",
        description: "Retraso mínimo entre cada fragmento enviado.",
        default: 1,
        markers: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10],
        stickToMarkers: true
    },
    splitMode: {
        type: OptionType.SELECT,
        displayName: "SplitLargeMessages: punto de corte preferido",
        description: "Preferencia al dividir un mensaje en varios fragmentos.",
        options: [
            { label: "Saltos de línea", value: "newlines", default: true },
            { label: "Espacios", value: "spaces" },
            { label: "Carácter estricto", value: "characters" }
        ]
    },
    splitInSlowmode: {
        type: OptionType.BOOLEAN,
        displayName: "SplitLargeMessages: dividir en modo lento",
        description: "Permite dividir mensajes en canales con modo lento si su duración no supera el máximo configurado.",
        default: false
    },
    slowmodeMax: {
        type: OptionType.SLIDER,
        displayName: "SplitLargeMessages: modo lento máximo (s)",
        description: "Duración máxima del modo lento permitida para dividir mensajes.",
        default: 5,
        markers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
        stickToMarkers: true
    },
    enableRecentDMSwitcher: {
        type: OptionType.BOOLEAN,
        displayName: "Activar RecentDMSwitcher (cambiar entre MD recientes)",
        description: "Permite alternar con Ctrl+Tab entre los mensajes directos usados recientemente (Ctrl+Mayús+Tab al revés).",
        default: false
    },
    rdmsVisualStyle: {
        type: OptionType.SELECT,
        displayName: "RecentDMSwitcher: indicador visual",
        description: "Cómo se muestra el indicador mientras cambias entre conversaciones.",
        options: [
            { label: "Superposición (estilo Alt+Tab)", value: "overlay", default: true },
            { label: "Aviso emergente", value: "toast" },
            { label: "Desactivado", value: "off" }
        ]
    },
    rdmsOverlayMode: {
        type: OptionType.SELECT,
        displayName: "RecentDMSwitcher: contenido de la superposición",
        description: "Qué muestra la superposición al cambiar de conversación.",
        options: [
            { label: "Fila de recientes", value: "row", default: true },
            { label: "Solo el actual", value: "current" }
        ]
    },
    rdmsAmountOfUsers: {
        type: OptionType.SLIDER,
        displayName: "RecentDMSwitcher: cantidad de usuarios",
        description: "Número máximo de conversaciones recientes que se guardan.",
        default: 20,
        markers: [10, 20, 30, 40, 50],
        stickToMarkers: true
    },
    rdmsOverlayRowLength: {
        type: OptionType.SLIDER,
        displayName: "RecentDMSwitcher: longitud de la fila",
        description: "Número de conversaciones recientes visibles en la fila de la superposición.",
        default: 5,
        markers: [3, 4, 5, 6, 7],
        stickToMarkers: true
    },
    rdmsOverlayShowAvatars: {
        type: OptionType.BOOLEAN,
        displayName: "RecentDMSwitcher: mostrar avatares",
        description: "Muestra los avatares en la superposición.",
        default: true
    },
    rdmsToastDurationMs: {
        type: OptionType.SLIDER,
        displayName: "RecentDMSwitcher: duración del aviso (ms)",
        description: "Tiempo que permanece visible el aviso emergente.",
        default: 600,
        markers: [300, 500, 600, 800, 1000, 1500, 2000],
        stickToMarkers: true
    },
    enableVoiceRejoin: {
        type: OptionType.BOOLEAN,
        displayName: "Activar VoiceRejoin (reconectar a voz)",
        description: "Vuelve a entrar automáticamente en la llamada o canal de voz anterior al reiniciar Discord.",
        default: false
    },
    voiceRejoinDelay: {
        type: OptionType.SLIDER,
        displayName: "VoiceRejoin: retraso antes de reconectar (s)",
        description: "Segundos de espera antes de intentar volver al canal de voz.",
        default: 2,
        markers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        stickToMarkers: true
    },
    voiceRejoinTimeout: {
        type: OptionType.SLIDER,
        displayName: "VoiceRejoin: caducidad del intento (s)",
        description: "No intenta reconectar si han pasado más segundos desde la desconexión.",
        default: 30,
        markers: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120],
        stickToMarkers: true
    },
    voiceRejoinPreventMode: {
        type: OptionType.SELECT,
        displayName: "VoiceRejoin: evitar llamadas terminadas",
        description: "Evita reconectar si la llamada terminó o el canal ya no existe, según el tipo de conversación.",
        options: [
            { label: "Nunca", value: "none" },
            { label: "Solo MD", value: "dms" },
            { label: "Solo servidores", value: "servers" },
            { label: "MD y servidores", value: "both", default: true }
        ]
    },
    voiceRejoinApplyOnlyToDms: {
        type: OptionType.BOOLEAN,
        displayName: "VoiceRejoin: solo mensajes directos",
        description: "Aplica la reconexión automática solo a llamadas privadas y grupos.",
        default: false
    },
    enableIgnoreCalls: {
        type: OptionType.BOOLEAN,
        displayName: "Activar IgnoreCalls (ignorar llamadas)",
        description: "Permite ignorar temporal o permanentemente llamadas de usuarios concretos o grupos.",
        default: false
    },
    ignoreCallsPermanentlyIgnoredUsers: {
        type: OptionType.STRING,
        displayName: "IgnoreCalls: canales ignorados permanentemente",
        description: "IDs de usuario o de grupo separados por comas cuyas llamadas se ignorarán siempre.",
        default: ""
    },
    enableContentWarning: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ContentWarning (aviso de contenido)",
        description: "Difumina los mensajes que contienen palabras o frases configuradas hasta que pasas el ratón o haces clic.",
        default: false
    },
    contentWarningWords: {
        type: OptionType.STRING,
        displayName: "ContentWarning: palabras o frases",
        description: "Palabras o frases que activan el difuminado, separadas por comas.",
        default: ""
    },
    contentWarningOnClick: {
        type: OptionType.BOOLEAN,
        displayName: "ContentWarning: revelar solo con clic",
        description: "Muestra el contenido oculto solo al hacer clic en lugar de al pasar el ratón.",
        default: false
    },
    enableZipPreview: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ZipPreview (vista previa de ZIP)",
        description: "Muestra el contenido de los archivos ZIP adjuntos en los mensajes.",
        default: false
    },
    enableGlobalSearch: {
        type: OptionType.BOOLEAN,
        displayName: "Activar Global Search (búsqueda global)",
        description: "Añade un botón en la barra del chat para buscar mensajes en todos tus MD, grupos o servidores.",
        default: false
    },
    enableFocusMode: {
        type: OptionType.BOOLEAN,
        displayName: "Activar FocusMode (modo concentración)",
        description: "Oculta y silencia todos los servidores y mensajes directos excepto los incluidos en las listas blancas.",
        default: false
    },
    focusModeServerWhitelist: {
        type: OptionType.STRING,
        displayName: "FocusMode: servidores permitidos",
        description: "IDs de servidor separados por comas que se mantienen visibles en modo concentración.",
        default: ""
    },
    focusModeDmWhitelist: {
        type: OptionType.STRING,
        displayName: "FocusMode: canales privados permitidos",
        description: "IDs de MD o grupos separados por comas que se mantienen visibles en modo concentración.",
        default: ""
    },
    enableTransmisiones: {
        type: OptionType.BOOLEAN,
        displayName: "Activar Transmisiones (calidad sin límites)",
        description: "Quita el límite de bitrate en navegador y Vesktop, desbloquea las opciones de calidad Nitro de transmisión y elimina los requisitos de mejora del servidor.",
        default: false
    },
    transmisionesCalidadNitro: {
        type: OptionType.BOOLEAN,
        displayName: "Transmisiones: desbloquear calidad Nitro y requisitos de mejora",
        description: "Permite elegir las calidades de transmisión reservadas a Nitro y elimina los requisitos de nivel de mejora del servidor. Requiere recargar Discord.",
        default: true
    },
    transmisionesQuitarLimite: {
        type: OptionType.BOOLEAN,
        displayName: "Transmisiones: quitar límite de bitrate y mejorar WebRTC",
        description: "Elimina el tope de 2500 kbps, activa audio estéreo con más bitrate, mejora el arranque de la imagen, prefiere H264 por hardware y corrige las vistas previas en navegador y Vesktop. Requiere recargar Discord.",
        default: true
    },
    transmisionesAv1: {
        type: OptionType.BOOLEAN,
        displayName: "Transmisiones: ofrecer códec AV1",
        description: "Ofrece AV1 como códec preferido cuando el equipo puede codificarlo por hardware. Puede mejorar la calidad, pero en equipos sin AV1 por hardware puede dejar transmisiones cargando indefinidamente. Requiere recargar Discord.",
        default: false
    },
    enableExportToMarkdown: {
        type: OptionType.BOOLEAN,
        displayName: "Activar ExportToMarkdown (exportar a Markdown)",
        description: "Exporta todo el historial de un canal a un archivo Markdown desde su menú contextual.",
        default: false
    },
    exportMarkdownIncludeEmbeds: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: incluir embeds",
        description: "Incluye el contenido de los embeds en la exportación.",
        default: true
    },
    exportMarkdownIncludeReactions: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: incluir reacciones",
        description: "Incluye las reacciones de cada mensaje en la exportación.",
        default: true
    },
    exportMarkdownIncludeAttachments: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: incluir adjuntos",
        description: "Incluye las URL de los adjuntos en la exportación.",
        default: true
    },
    exportMarkdownIncludeEditHistory: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: incluir historial de ediciones",
        description: "Incluye el historial de ediciones si está disponible localmente mediante MessageLogger.",
        default: true
    },
    exportMarkdownIncludePinIndicator: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: marcar mensajes fijados",
        description: "Marca con un indicador los mensajes fijados.",
        default: true
    },
    exportMarkdownIncludeSystemMessages: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: incluir mensajes del sistema",
        description: "Incluye mensajes de unión, mejoras, fijados y otros mensajes del sistema.",
        default: true
    },
    exportMarkdownBatchDelay: {
        type: OptionType.SLIDER,
        displayName: "ExportToMarkdown: retraso entre peticiones (ms)",
        description: "Retraso entre lotes al pedir mensajes a Discord. Valores menores son más rápidos pero con más riesgo de límite.",
        default: 600,
        markers: [200, 400, 600, 800, 1000, 1500, 2000],
        stickToMarkers: true
    },
    exportMarkdownDebugMode: {
        type: OptionType.BOOLEAN,
        displayName: "ExportToMarkdown: registro de depuración",
        description: "Escribe registros de depuración en un archivo local para diagnosticar problemas.",
        default: false
    }
});

// Oculta los controles crudos de Vencord (se editan en el panel de Cordy) y
// propaga todos los cambios de ajustes a los módulos y a la activación general.
for (const [key, definition] of Object.entries(baseSettings.def)) {
    const configurable = definition as {
        hidden?: boolean;
        onChange?: (value: unknown) => void;
    };
    if (key !== "panelAnchor") configurable.hidden = true;

    const original = configurable.onChange;
    configurable.onChange = (value: unknown) => {
        original?.(value);
        notifySettingChange(key, value);
    };
}

export const settings = baseSettings;
