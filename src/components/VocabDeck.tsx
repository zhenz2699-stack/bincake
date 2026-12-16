import React, { useState } from 'react';
import { BookOpen, Check, RotateCw, Trash2, Volume2 } from 'lucide-react';
import { TONE_COLORS } from '../data/curriculum';
import { SavedVocabItem } from '../types/mandarin';
import { playMandarinAudio } from '../utils/audioEngine';

interface VocabDeckProps {
  vocab: SavedVocabItem[];
  stats: {
    linesShadowed: number;
    booksCompleted: number;
    streakDays: number;
    lastPracticeDate: string;
  };
  onRemoveVocab: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  voiceName?: string;
}

export const VocabDeck: React.FC<VocabDeckProps> = ({
  vocab,
  onRemoveVocab,
  onMarkReviewed,
  voiceName = 'Kore',
}) => {
  const [viewMode, setViewMode] = useState<'flashcards' | 'list'>('flashcards');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const handlePlay = async (text: string, id: string) => {
    setPlayingId(id);
    await playMandarinAudio({
      text,
      rate: 0.85,
      voiceName,
      onEnd: () => setPlayingId(null),
      onError: () => setPlayingId(null),
    });
  };

  const activeCard = vocab.length > 0 ? vocab[cardIndex % vocab.length] : null;

  const advanceCard = (markDone: boolean) => {
    if (!activeCard) return;
    if (markDone) {
      onMarkReviewed(activeCard.id);
    }
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1) % Math.max(1, vocab.length));
  };

  if (vocab.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
        <BookOpen className="w-7 h-7 text-[#A1A1AA] mx-auto" />
        <p className="mt-3 text-sm font-semibold text-[#18181B]">No saved words yet</p>
        <p className="mt-1 text-xs text-[#71717A]">
          Tap any Chinese word while reading to look up its tones and save it with sentence context.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#71717A] font-mono-tabular">
          {vocab.length} words saved with context
        </span>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFECE6]">
          <button
            type="button"
            onClick={() => setViewMode('flashcards')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'flashcards'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            Spaced Flashcards
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            All Words
          </button>
        </div>
      </div>

      {viewMode === 'flashcards' && activeCard ? (
        <div className="max-w-lg mx-auto">
          <div className="rounded-3xl bg-white p-6 min-h-[260px] shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-[#71717A]">
              <span className="font-mono-tabular">
                Card {(cardIndex % vocab.length) + 1} of {vocab.length} · Reviewed {activeCard.reviewCount}×
              </span>
              <button
                type="button"
                onClick={() => handlePlay(activeCard.hanzi, activeCard.id)}
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  playingId === activeCard.id
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#FAF8F5] text-[#18181B] hover:bg-[#EFECE6]'
                }`}
                aria-label="Hear word"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="py-5 text-center space-y-3">
              <div className="font-hanzi text-4xl font-bold text-[#18181B]">
                {Array.from(activeCard.hanzi).map((ch, i) => {
                  const t = activeCard.toneNumbers[i] ?? activeCard.toneNumbers[0] ?? 5;
                  return (
                    <span key={i} className={TONE_COLORS[t]?.text ?? 'text-[#18181B]'}>
                      {ch}
                    </span>
                  );
                })}
              </div>

              {!isFlipped ? (
                <p className="text-xs text-[#71717A] font-hanzi">{activeCard.exampleHanzi}</p>
              ) : (
                <div className="space-y-2 pt-3 border-t border-[#F4EFEA]">
                  <div className="text-base font-semibold text-[#18181B]">
                    {activeCard.pinyin} — <span className="font-normal">{activeCard.meaning}</span>
                  </div>
                  {activeCard.literal && (
                    <div className="text-xs text-[#71717A]">Literal: {activeCard.literal}</div>
                  )}
                  <div className="text-xs text-[#52525B] font-hanzi pt-1">
                    {activeCard.exampleHanzi}
                  </div>
                  <div className="text-xs text-[#71717A]">{activeCard.exampleEnglish}</div>
                </div>
              )}
            </div>

            {!isFlipped ? (
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#18181B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#27272A] cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>Flip to Reveal Pinyin & Meaning</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => advanceCard(false)}
                  className="min-h-[46px] rounded-2xl bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-[#EFECE6] cursor-pointer"
                >
                  Review Again
                </button>
                <button
                  type="button"
                  onClick={() => advanceCard(true)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#EA580C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Got It</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {vocab.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-hanzi text-2xl font-bold text-[#18181B]">
                      {Array.from(item.hanzi).map((ch, i) => {
                        const t = item.toneNumbers[i] ?? item.toneNumbers[0] ?? 5;
                        return (
                          <span key={i} className={TONE_COLORS[t]?.text ?? 'text-[#18181B]'}>
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                    <span className="text-sm font-medium text-[#3F3F46]">{item.pinyin}</span>
                  </div>
                  <div className="mt-1 text-sm text-[#18181B]">{item.meaning}</div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePlay(item.hanzi, item.id)}
                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      playingId === item.id
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-[#FAF8F5] text-[#18181B] hover:bg-[#EFECE6]'
                    }`}
                    aria-label={`Listen to ${item.hanzi}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveVocab(item.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#71717A] hover:text-[#DC2626]"
                    aria-label={`Remove ${item.hanzi}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#F4EFEA] space-y-0.5 text-xs">
                <div className="font-hanzi text-[#3F3F46]">{item.exampleHanzi}</div>
                <div className="text-[#71717A]">{item.exampleEnglish}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
