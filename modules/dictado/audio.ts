/*
 * Cordy, una suite de add-ons para Vencord
 * Módulo Dictado: conversión del audio grabado a WAV mono de 16 kHz.
 * Copyright (c) 2026 Chico-Estudioso y colaboradores
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const TARGET_SAMPLE_RATE = 16_000;
const MAX_AUDIO_SECONDS = 660;

function writeAscii(view: DataView, offset: number, value: string): void {
    for (let index = 0; index < value.length; index++) {
        view.setUint8(offset + index, value.charCodeAt(index));
    }
}

export function encodeWavPcm16(samples: Float32Array, sampleRate = TARGET_SAMPLE_RATE): Uint8Array {
    const dataSize = samples.length * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    writeAscii(view, 0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeAscii(view, 8, "WAVE");
    writeAscii(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, "data");
    view.setUint32(40, dataSize, true);

    let offset = 44;
    for (let index = 0; index < samples.length; index++) {
        const sample = Math.max(-1, Math.min(1, samples[index]));
        const pcm = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        view.setInt16(offset, Math.round(pcm), true);
        offset += 2;
    }

    return new Uint8Array(buffer);
}

/**
 * Decodifica la grabación del navegador (normalmente WebM/Opus) y la convierte
 * en un WAV mono de 16 kHz, el formato más compatible con los servicios de voz a texto.
 */
export async function convertBlobToWav16kMono(blob: Blob): Promise<Uint8Array> {
    const encoded = await blob.arrayBuffer();
    const context = new AudioContext();
    let decoded: AudioBuffer;
    try {
        decoded = await context.decodeAudioData(encoded);
    } finally {
        void context.close().catch(() => { });
    }

    if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0) {
        throw new Error("La grabación no contiene audio utilizable.");
    }
    if (decoded.duration > MAX_AUDIO_SECONDS) {
        throw new Error("La grabación es demasiado larga para convertirla.");
    }

    const frameCount = Math.max(1, Math.ceil(decoded.duration * TARGET_SAMPLE_RATE));
    const offline = new OfflineAudioContext(1, frameCount, TARGET_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    return encodeWavPcm16(rendered.getChannelData(0), TARGET_SAMPLE_RATE);
}
