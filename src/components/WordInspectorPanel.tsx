import React, { useState } from 'react';
import { Bookmark, BookmarkCheck, CheckCircle2, AlertCircle, Volume2, X } from 'lucide-react';
import { TONE_COLORS } from '../data/curriculum';
import { PronunciationAssessment, WordSegment } from '../types/mandarin';
import { playMandarinAudio } from '../utils/audioEngine';

interface WordInspectorProps {
  word: WordSegment;
  isSaved: boolean;
  onToggleSave: () => void;
  onClose: () => void;
  variant: 'sheet' | 'card';
  voiceName?: string;
}

export const WordInspector: React.FC<WordInspectorProps> = ({
  word,
  isSaved,
  onToggleSave,
  onClose,
  variant,
  voiceName = 'Kore',
}) => {
  const [isPlayingWord, setIsPlayingWord] = useState(false);

  const handlePlayWord = async () => {
    setIsPlayingWord(true);
    await playMandarinAudio({
      text: word.hanzi,
      rate: 0.8,
      voiceName,
      onEnd: () => setIsPlayingWord(false),
      onError: () => setIsPlayingWord(false),
    });
  };

  const inner = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#525866]">Word Breakdown</div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="font-hanzi text-3xl font-semibold text-[#111827]">
              {Array.from(word.hanzi).map((ch, idx) => {
                const t = word.toneNumbers[idx] ?? word.toneNumbers[0] ?? 5;
                return (
                  <span key={idx} className={TONE_COLORS[t]?.text ?? 'text-[#111827]'}>
                    {ch}
                  </span>
                );
              })}
            </span>
            <span className="text-base font-medium text-[#374151]">{word.pinyin}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#525866] hover:bg-[#F3F4F6] transition-colors"
          aria-label="Close word details"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-1.5 border-t border-[#F1F3F5] pt-3">
        <div className="text-sm font-medium text-[#111827]">{word.meaning}</div>
        {word.literal && (
          <div className="text-xs text-[#525866]">Literal: {word.literal}</div>
        )}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#525866] pt-1">
          {word.toneNumbers.map((tone, i) => (
            <span key={i} className={`font-medium ${TONE_COLORS[tone]?.text ?? 'text-[#525866]'}`}>
              Syllable {i + 1}: {TONE_COLORS[tone]?.label ?? 'Neutral'} ({TONE_COLORS[tone]?.contour ?? '33'})
            </span>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={handlePlayWord}
          className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-2xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            isPlayingWord
              ? 'bg-[#EA580C] text-white'
              : 'bg-[#FAF8F5] text-[#18181B] hover:bg-[#EFECE6]'
          }`}
        >
          <Volume2 className="w-4 h-4" />
          <span>{isPlayingWord ? 'Playing…' : 'Hear Word (0.8×)'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSave}
          className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] rounded-2xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            isSaved
              ? 'bg-[#18181B] text-white hover:bg-[#27272A]'
              : 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
          }`}
        >
          {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          <span>{isSaved ? 'Saved in Review' : 'Save Word'}</span>
        </button>
      </div>
    </div>
  );

  if (variant === 'sheet') {
    return (
      <div className="fixed inset-0 z-50 flex items-end bg-black/40 backdrop-blur-xs lg:hidden" onClick={onClose}>
        <div
          className="w-full rounded-t-3xl bg-white p-5 pb-8 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto mb-4" />
          {inner}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
      {inner}
    </div>
  );
};

export const AssessmentFeedbackCard: React.FC<{
  assessment: PronunciationAssessment | null;
  isAssessing: boolean;
  error: string | null;
}> = ({ assessment, isAssessing, error }) => {
  if (isAssessing) {
    return (
      <div className="rounded-3xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
        <div className="text-sm font-semibold text-[#18181B]">Analyzing Tones & Articulation…</div>
        <p className="mt-1 text-xs text-[#71717A]">
          Checking syllable contours, aspiration, and Mandarin rhythm.
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-[#FECACA] bg-[#FEF2F2] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Pronunciation Check Unavailable</span>
        </div>
        <p className="mt-1 text-xs text-[#7F1D1D]">{error}</p>
      </div>
    );
  }

  if (!assessment) return null;

  const accuracyColor =
    assessment.toneAccuracy === 'Strong'
      ? 'text-[#059669]'
      : assessment.toneAccuracy === 'Developing'
      ? 'text-[#D97706]'
      : 'text-[#DC2626]';

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#18181B]">AI Tone Coach</span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${accuracyColor}`}>
          <CheckCircle2 className="w-3.5 h-3.5" />
          {assessment.toneAccuracy}
        </span>
      </div>

      <div className="text-xs text-[#71717A]">
        Heard: <span className="font-hanzi text-[#18181B] font-medium">{assessment.heardText}</span>
      </div>

      <p className="text-sm text-[#3F3F46] leading-relaxed">{assessment.summaryFeedback}</p>

      <div className="rounded-2xl bg-[#FAF8F5] p-3 text-xs text-[#3F3F46] leading-relaxed">
        <strong className="text-[#18181B]">Tip for English speakers:</strong> {assessment.coachingTip}
      </div>

      {assessment.wordFeedback && assessment.wordFeedback.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-xs font-medium text-[#525866]">Syllable Breakdown</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {assessment.wordFeedback.map((item, idx) => {
              const isOk = item.status === 'accurate';
              return (
                <div
                  key={`${item.hanzi}-${idx}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[#F1F3F5] bg-[#FCFCFD] px-2.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-hanzi font-semibold text-[#111827] mr-1.5">{item.hanzi}</span>
                    <span className="text-[#525866]">{item.expectedPinyin}</span>
                    {item.note && <div className="text-[11px] text-[#B45309] mt-0.5">{item.note}</div>}
                  </div>
                  <span
                    className={`shrink-0 font-medium ${
                      isOk ? 'text-[#059669]' : 'text-[#D97706]'
                    }`}
                  >
                    {isOk ? 'Clear' : item.status === 'tone_drift' ? 'Tone' : 'Sound'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
