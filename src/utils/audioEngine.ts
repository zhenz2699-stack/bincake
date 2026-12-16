import { ToneNumber, WordSegment } from '../types/mandarin';

const clientTtsUrlCache = new Map<string, string>();

let activeAudioEl: HTMLAudioElement | null = null;
let wordTimerIds: number[] = [];
let activeResolve: (() => void) | null = null;
let playbackEpoch = 0;

export function setLivePlaybackRate(rate: number) {
  if (activeAudioEl) {
    activeAudioEl.playbackRate = rate;
  }
}

export function seekActiveAudio(rawTimeSec: number) {
  if (activeAudioEl && Number.isFinite(activeAudioEl.duration)) {
    activeAudioEl.currentTime = Math.max(
      0,
      Math.min(rawTimeSec, Math.max(0, activeAudioEl.duration - 0.05))
    );
  }
}

export function stopAllAudio() {
  playbackEpoch++;
  if (activeAudioEl) {
    activeAudioEl.ontimeupdate = null;
    activeAudioEl.onloadedmetadata = null;
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  for (const id of wordTimerIds) {
    window.clearTimeout(id);
  }
  wordTimerIds = [];
  if (activeResolve) {
    const resolve = activeResolve;
    activeResolve = null;
    resolve();
  }
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
  return URL.createObjectURL(blob);
}

export async function playMandarinAudio(options: {
  text: string;
  segments?: WordSegment[];
  rate?: number;
  voiceName?: string;
  startTimeSec?: number;
  onProgress?: (rawCurrentSec: number, rawDurationSec: number) => void;
  onWordIndex?: (idx: number | null) => void;
  onEngineUsed?: (engine: 'gemini-tts' | 'browser-speech') => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): Promise<void> {
  const {
    text,
    segments = [],
    rate = 1,
    voiceName = 'Kore',
    startTimeSec = 0,
    onProgress,
    onWordIndex,
    onEngineUsed,
    onEnd,
    onError,
  } = options;

  stopAllAudio();
  const myEpoch = playbackEpoch;

  const cacheKey = `${voiceName}:${text}`;

  const scheduleWordHighlight = (totalMs: number, offsetMs = 0) => {
    const speakableIndices = segments
      .map((s, idx) => (s.isPunctuation ? -1 : idx))
      .filter((idx) => idx >= 0);

    if (speakableIndices.length === 0) return;

    const totalChars = speakableIndices.reduce(
      (sum, idx) => sum + Math.max(1, segments[idx].hanzi.length),
      0
    );

    let elapsed = 0;
    speakableIndices.forEach((segIdx, pos) => {
      const charWeight = Math.max(1, segments[segIdx].hanzi.length) / totalChars;
      const sliceMs = totalMs * charWeight;
      const segEnd = elapsed + sliceMs;
      if (segEnd > offsetMs) {
        const delay = Math.max(0, elapsed - offsetMs);
        const startTimer = window.setTimeout(() => {
          if (playbackEpoch === myEpoch) onWordIndex?.(segIdx);
        }, delay);
        wordTimerIds.push(startTimer);
      }
      elapsed = segEnd;

      if (pos === speakableIndices.length - 1) {
        const endDelay = Math.max(80, totalMs + 120 - offsetMs);
        const endTimer = window.setTimeout(() => {
          if (playbackEpoch === myEpoch) onWordIndex?.(null);
        }, endDelay);
        wordTimerIds.push(endTimer);
      }
    });
  };

  try {
    let blobUrl = clientTtsUrlCache.get(cacheKey);
    if (!blobUrl) {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voiceName }),
      });

      if (playbackEpoch !== myEpoch) return;

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `TTS HTTP ${res.status}`);
      }

      const data = (await res.json()) as { audioBase64: string; mimeType: string };
      if (playbackEpoch !== myEpoch) return;
      blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      clientTtsUrlCache.set(cacheKey, blobUrl);
    }

    if (playbackEpoch !== myEpoch) return;

    const audio = new Audio(blobUrl);
    audio.playbackRate = rate;
    activeAudioEl = audio;
    onEngineUsed?.('gemini-tts');

    await new Promise<void>((resolve, reject) => {
      activeResolve = resolve;
      audio.onloadedmetadata = () => {
        if (playbackEpoch !== myEpoch) return;
        const rawDur = audio.duration || 2.2;
        const safeStart = startTimeSec > 0 ? Math.min(startTimeSec, Math.max(0, rawDur - 0.1)) : 0;
        if (safeStart > 0) {
          audio.currentTime = safeStart;
        }
        onProgress?.(safeStart, rawDur);
        const durationMs = (rawDur * 1000) / rate;
        const offsetMs = (safeStart * 1000) / rate;
        scheduleWordHighlight(Math.max(400, durationMs - 140), offsetMs);
      };
      audio.ontimeupdate = () => {
        if (playbackEpoch !== myEpoch) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          onProgress?.(audio.currentTime, audio.duration);
        }
      };
      audio.onended = () => {
        if (activeResolve === resolve) activeResolve = null;
        onWordIndex?.(null);
        onEnd?.();
        resolve();
      };
      audio.onerror = () => {
        if (activeResolve === resolve) activeResolve = null;
        reject(new Error('Audio element playback failed.'));
      };
      audio.play().catch((err) => {
        if (activeResolve === resolve) activeResolve = null;
        reject(err);
      });
    });
    return;
  } catch (ttsErr) {
    if (playbackEpoch !== myEpoch) return;
    onWordIndex?.(null);
    onError?.(ttsErr instanceof Error ? ttsErr.message : 'Unable to play Mandarin audio.');
  }
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Generates normalized pitch points (0 to 1 height) representing the canonical
 * Mandarin Chao tone contour across all syllables of the target segments.
 */
export function generateExpectedToneContour(segments: WordSegment[]): number[] {
  const points: number[] = [];

  const toneCurveMap: Record<ToneNumber, number[]> = {
    1: [0.85, 0.85, 0.85, 0.85], // High flat 55
    2: [0.42, 0.56, 0.72, 0.88], // Rising 35
    3: [0.35, 0.16, 0.14, 0.34], // Dipping 214
    4: [0.9, 0.65, 0.38, 0.15], // Sharp falling 51
    5: [0.48, 0.46, 0.45, 0.44], // Neutral
  };

  for (const seg of segments) {
    if (seg.isPunctuation || seg.toneNumbers.length === 0) continue;
    for (const t of seg.toneNumbers) {
      points.push(...(toneCurveMap[t] || toneCurveMap[5]));
    }
  }

  return points;
}

/**
 * Extracts normalized fundamental frequency (F0) pitch contour points from
 * a recorded audio Blob using frame-level autocorrelation.
 */
export async function extractPitchContour(blob: Blob, targetSamples = 40): Promise<number[]> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    await ctx.close();

    // Trim leading/trailing silence
    let startIdx = 0;
    let endIdx = channelData.length - 1;
    const silenceThresh = 0.015;
    while (startIdx < endIdx && Math.abs(channelData[startIdx]) < silenceThresh) startIdx++;
    while (endIdx > startIdx && Math.abs(channelData[endIdx]) < silenceThresh) endIdx--;

    const activeLength = Math.max(2048, endIdx - startIdx);
    const frameSize = Math.min(2048, Math.floor(activeLength / 4));
    const step = Math.max(1, Math.floor((activeLength - frameSize) / targetSamples));
    const rawFreqs: Array<number | null> = [];

    for (let i = 0; i < targetSamples; i++) {
      const offset = startIdx + i * step;
      if (offset + frameSize >= channelData.length) {
        rawFreqs.push(null);
        continue;
      }

      // RMS check for voiced frame
      let rms = 0;
      for (let j = 0; j < frameSize; j++) {
        const v = channelData[offset + j];
        rms += v * v;
      }
      rms = Math.sqrt(rms / frameSize);
      if (rms < 0.012) {
        rawFreqs.push(null);
        continue;
      }

      // Autocorrelation pitch estimation (75Hz - 380Hz human speech range)
      const minLag = Math.floor(sampleRate / 380);
      const maxLag = Math.min(frameSize - 1, Math.floor(sampleRate / 75));
      let bestLag = -1;
      let bestCorr = 0;

      for (let lag = minLag; lag <= maxLag; lag++) {
        let corr = 0;
        let energyA = 0;
        let energyB = 0;
        for (let j = 0; j < frameSize - lag; j++) {
          const a = channelData[offset + j];
          const b = channelData[offset + j + lag];
          corr += a * b;
          energyA += a * a;
          energyB += b * b;
        }
        const norm = corr / (Math.sqrt(energyA * energyB) + 1e-9);
        if (norm > bestCorr) {
          bestCorr = norm;
          bestLag = lag;
        }
      }

      if (bestCorr > 0.45 && bestLag > 0) {
        rawFreqs.push(sampleRate / bestLag);
      } else {
        rawFreqs.push(null);
      }
    }

    const valid = rawFreqs.filter((f): f is number => f !== null);
    if (valid.length < 3) return [];

    const minF = Math.min(...valid);
    const maxF = Math.max(...valid);
    const span = Math.max(35, maxF - minF);

    // Interpolate gaps and normalize to 0.1 - 0.92
    let lastVal = 0.5;
    return rawFreqs.map((f) => {
      if (f === null) return lastVal;
      const norm = 0.15 + ((f - minF) / span) * 0.75;
      lastVal = norm;
      return Number(norm.toFixed(3));
    });
  } catch {
    return [];
  }
}
