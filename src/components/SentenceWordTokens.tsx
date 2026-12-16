import React, { useMemo } from 'react';
import { TONE_COLORS } from '../data/curriculum';
import { ReaderFontSize, WordAssessment, WordSegment } from '../types/mandarin';

interface SentenceWordTokensProps {
  segments: WordSegment[];
  showPinyin: boolean;
  showToneColors: boolean;
  activeSegmentIndex: number | null;
  selectedSegmentIndex?: number | null;
  onSelectWord?: (segment: WordSegment, index: number) => void;
  fontSize?: ReaderFontSize;
  wordFeedback?: WordAssessment[];
  fallbackScore?: number;
}

type EvalStatus = 'accurate' | 'tone_drift' | 'sound_drift';

function resolveCharStatuses(
  segments: WordSegment[],
  wordFeedback?: WordAssessment[],
  fallbackScore?: number
): (EvalStatus | null)[][] | null {
  if (!wordFeedback || wordFeedback.length === 0) return null;

  const flatQueue: Array<{ ch: string; status: EvalStatus }> = [];
  for (const wf of wordFeedback) {
    for (const ch of Array.from(wf.hanzi || '')) {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        flatQueue.push({ ch, status: wf.status });
      }
    }
  }

  let cursor = 0;
  const defaultStatus: EvalStatus = (fallbackScore ?? 75) < 25 ? 'sound_drift' : 'accurate';

  return segments.map((seg) => {
    if (seg.isPunctuation) return [];
    const chars = Array.from(seg.hanzi);
    const exactWordMatch = wordFeedback.find((w) => w.hanzi === seg.hanzi);

    return chars.map((ch) => {
      for (let look = 0; look < 4 && cursor + look < flatQueue.length; look++) {
        if (flatQueue[cursor + look].ch === ch) {
          const matched = flatQueue[cursor + look].status;
          cursor = cursor + look + 1;
          return matched;
        }
      }
      if (exactWordMatch) return exactWordMatch.status;
      const charEntry = wordFeedback.find((w) => w.hanzi.includes(ch));
      if (charEntry) return charEntry.status;
      return defaultStatus;
    });
  });
}

export const SentenceWordTokens: React.FC<SentenceWordTokensProps> = ({
  segments,
  showPinyin,
  showToneColors,
  activeSegmentIndex,
  selectedSegmentIndex = null,
  onSelectWord,
  fontSize = 'md',
  wordFeedback,
  fallbackScore,
}) => {
  const hanziSize =
    fontSize === 'lg'
      ? 'text-[23px] sm:text-[26px]'
      : fontSize === 'sm'
      ? 'text-[17px] sm:text-[19px]'
      : 'text-[20px] sm:text-[22px]';

  const pinyinSize =
    fontSize === 'lg' ? 'text-[12px]' : fontSize === 'sm' ? 'text-[10.5px]' : 'text-[11px]';

  const evalCharStatuses = useMemo(
    () => resolveCharStatuses(segments, wordFeedback, fallbackScore),
    [segments, wordFeedback, fallbackScore]
  );

  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.isPunctuation) {
          return (
            <span
              key={`${seg.hanzi}-${idx}`}
              className={`font-hanzi text-[#52525B] select-none inline-block align-baseline mr-0.5 ${
                fontSize === 'lg' ? 'text-2xl' : fontSize === 'sm' ? 'text-lg' : 'text-xl'
              }`}
            >
              {seg.hanzi}
            </span>
          );
        }

        const isActive = activeSegmentIndex === idx;
        const isSelected = selectedSegmentIndex === idx;
        const chars = Array.from(seg.hanzi);
        const segEval = evalCharStatuses?.[idx];

        return (
          <button
            key={`${seg.hanzi}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectWord?.(seg, idx);
            }}
            className={`inline-flex flex-col items-center justify-end align-bottom rounded-lg transition-colors cursor-pointer ${
              showPinyin ? 'px-1 py-0.5 mx-0.5 my-0.5' : 'px-0.5 py-0.5'
            } ${
              isActive
                ? 'bg-[#18181B]/10 ring-1 ring-[#18181B]/20'
                : isSelected
                ? 'bg-[#18181B]/8 ring-1 ring-[#18181B]/20'
                : 'hover:bg-[#18181B]/5'
            }`}
          >
            {showPinyin && (
              <span
                className={`${pinyinSize} font-medium tracking-tight leading-none mb-1 ${
                  showToneColors && seg.toneNumbers.length === 1
                    ? TONE_COLORS[seg.toneNumbers[0]]?.text ?? 'text-[#71717A]'
                    : 'text-[#71717A]'
                }`}
              >
                {seg.pinyin}
              </span>
            )}
            <span className={`font-hanzi font-medium leading-snug ${hanziSize}`}>
              {chars.map((ch, charIdx) => {
                const evalStatus = segEval?.[charIdx];
                if (evalStatus) {
                  return (
                    <span
                      key={`${ch}-${charIdx}`}
                      className={
                        evalStatus === 'accurate' ? 'text-[#059669]' : 'text-[#DC2626]'
                      }
                    >
                      {ch}
                    </span>
                  );
                }

                const tone = seg.toneNumbers[charIdx] ?? seg.toneNumbers[0] ?? 5;
                const colorClass = showToneColors
                  ? TONE_COLORS[tone]?.text ?? 'text-[#18181B]'
                  : 'text-[#18181B]';
                return (
                  <span key={`${ch}-${charIdx}`} className={colorClass}>
                    {ch}
                  </span>
                );
              })}
            </span>
          </button>
        );
      })}
    </>
  );
};
