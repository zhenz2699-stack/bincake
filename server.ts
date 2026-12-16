import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Bounded in-memory TTS cache so sentence & word replays are instant
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 120;

function setTtsCache(key: string, value: string) {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(key, value);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voiceName } = req.body as {
        text?: string;
        voiceName?: string;
      };

      const cleanText = (text ?? '').trim();
      if (!cleanText || cleanText.length > 600) {
        return res.status(400).json({ error: 'Text must be between 1 and 600 characters.' });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      }

      const selectedVoice = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].includes(voiceName ?? '')
        ? (voiceName as string)
        : 'Kore';
      const cacheKey = `${selectedVoice}:${cleanText}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        return res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
      }

      const response = await ttsAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Clear, natural standard Mandarin Chinese speaker with crisp tones and natural phrasing for language learners',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'zh-CN',
              voice: selectedVoice,
            },
          ],
        },
        store: false,
      });

      const base64Audio = response.output_audio?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned from speech model.' });
      }

      setTtsCache(cacheKey, base64Audio);
      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav', cached: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'TTS generation failed.';
      console.error('TTS error:', message);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/assess', async (req, res) => {
    try {
      const { audioBase64, mimeType, targetHanzi, targetPinyin, targetEnglish } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        targetHanzi?: string;
        targetPinyin?: string;
        targetEnglish?: string;
      };

      if (!audioBase64 || !targetHanzi) {
        return res.status(400).json({ error: 'Audio recording and target sentence are required.' });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
      }

      const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: `You are an expert Mandarin Chinese pronunciation coach for native English speakers.
Target Chinese sentence: ${targetHanzi}
Target Pinyin: ${targetPinyin ?? ''}
English meaning: ${targetEnglish ?? ''}

Listen carefully to the learner's Mandarin audio recording above.
Evaluate:
1. Overall numeric score from 0 to 100 based on tone accuracy, pronunciation clarity, and completeness (0-25 if silent/unintelligible).
2. What words/tones you actually heard (in Hanzi + Pinyin).
3. Overall tone accuracy tier: "Strong", "Developing", or "Needs Focus".
4. Feedback for EVERY non-punctuation Chinese word/character in targetHanzi in exact order, marking each as "accurate", "tone_drift", or "sound_drift".
5. One concise, encouraging summary and one practical articulatory tip tailored to an English speaker (e.g., tongue position, pitch start/end).
If the recording is silent or unintelligible, clearly say so in summaryFeedback, set toneAccuracy to "Needs Focus", and score below 20.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: {
                type: Type.INTEGER,
                description: 'Numeric pronunciation score from 0 to 100.',
              },
              heardText: {
                type: Type.STRING,
                description: 'Transcription of what the learner sounded like, with pinyin.',
              },
              toneAccuracy: {
                type: Type.STRING,
                description: 'One of: Strong, Developing, Needs Focus',
              },
              summaryFeedback: {
                type: Type.STRING,
                description: '1-2 sentence plain-English evaluation of clarity and tone contour.',
              },
              coachingTip: {
                type: Type.STRING,
                description: 'One concrete pronunciation tip for an English speaker.',
              },
              wordFeedback: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    hanzi: { type: Type.STRING },
                    expectedPinyin: { type: Type.STRING },
                    status: {
                      type: Type.STRING,
                      description: 'accurate, tone_drift, or sound_drift',
                    },
                    note: {
                      type: Type.STRING,
                      description: 'Short note if drifted, or empty string if accurate.',
                    },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Pronunciation assessment failed.';
      console.error('Assess error:', message);
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShengDiao server running on http://localhost:${PORT}`);
  });
}

startServer();
