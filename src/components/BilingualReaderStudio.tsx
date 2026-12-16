import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  ListOrdered,
  Menu,
  Mic,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { VOICE_OPTIONS } from '../data/curriculum';
import {
  BilingualBook,
  BilingualDisplayMode,
  BilingualLine,
  MissedWordItem,
  PlaybackMode,
  PronunciationAssessment,
  ReaderFontSize,
  ReaderPreferences,
  SavedRecordingItem,
  SavedVocabItem,
  WordSegment,
} from '../types/mandarin';
import {
  blobToBase64,
  extractPitchContour,
  generateExpectedToneContour,
  playMandarinAudio,
  setLivePlaybackRate,
  stopAllAudio,
} from '../utils/audioEngine';
import { SentenceWordTokens } from './SentenceWordTokens';
import { TonePitchChart } from './TonePitchChart';
import { AssessmentFeedbackCard, WordInspector } from './WordInspectorPanel';

interface BilingualReaderStudioProps {
  book: BilingualBook;
  prefs: ReaderPreferences;
  onUpdatePrefs: (patch: Partial<ReaderPreferences>) => void;
  practicedLineIds: Record<string, boolean>;
  onMarkLinePracticed: (lineId: string, book: BilingualBook) => void;
  savedVocab: SavedVocabItem[];
  onToggleSaveWord: (word: WordSegment, exampleHanzi: string, exampleEnglish: string) => void;
  isBookmarked: boolean;
  onToggleBookmark: (bookId: string) => void;
  onRecordMissedWords: (items: MissedWordItem[]) => void;
  onSaveRecording: (rec: SavedRecordingItem) => void;
  onMarkBookListened?: (bookId: string) => void;
  userNickname?: string;
  onBack: () => void;
}

export const BilingualReaderStudio: React.FC<BilingualReaderStudioProps> = ({
  book,
  prefs,
  onUpdatePrefs,
  practicedLineIds: _practicedLineIds,
  onMarkLinePracticed,
  savedVocab,
  onToggleSaveWord,
  isBookmarked,
  onToggleBookmark,
  onRecordMissedWords,
  onSaveRecording,
  onMarkBookListened,
  userNickname = 'Me',
  onBack,
}) => {
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const [activeWordIdx, setActiveWordIdx] = useState<number | null>(null);
  const [selectedWord, setSelectedWord] = useState<{
    word: WordSegment;
    idx: number;
    lineHanzi: string;
    lineEnglish: string;
  } | null>(null);
  const [readerView, setReaderView] = useState<'original' | 'assess'>('original');
  const [showAudioMenu, setShowAudioMenu] = useState(false);

  const [sleepTimerOption, setSleepTimerOption] = useState<number | 'after_line' | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [shadowCueIdx, setShadowCueIdx] = useState<number | null>(null);
  const [centerToast, setCenterToast] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDataUrl, setRecordedDataUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [userContour, setUserContour] = useState<number[]>([]);
  const [isPlayingUser, setIsPlayingUser] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [isAssessing, setIsAssessing] = useState(false);
  const [assessment, setAssessment] = useState<PronunciationAssessment | null>(null);
  const [lineAssessments, setLineAssessments] = useState<Record<string, PronunciationAssessment>>({});
  const [assessError, setAssessError] = useState<string | null>(null);

  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  const estimateLineDurations = (lines: BilingualLine[]) =>
    lines.map((l) => {
      const charCount = l.hanzi.replace(/[^\u4e00-\u9fff]/g, '').length;
      return Math.max(1.8, Number((charCount * 0.24 + 0.55).toFixed(2)));
    });

  const [rawLineDurations, setRawLineDurations] = useState<number[]>(() =>
    estimateLineDurations(book.lines)
  );
  const [rawLineElapsedSec, setRawLineElapsedSec] = useState(0);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);
  const [dragRawSec, setDragRawSec] = useState<number | null>(null);

  const playbackTokenRef = useRef(0);
  const playbackModeRef = useRef<PlaybackMode>(prefs.playbackMode);
  playbackModeRef.current = prefs.playbackMode;

  const activeLine = book.lines[activeLineIdx] || book.lines[0];
  const activeVoice =
    VOICE_OPTIONS.find((v) => v.id === prefs.voiceId) || VOICE_OPTIONS[0];

  const speedRef = useRef(prefs.speed);
  speedRef.current = prefs.speed;
  const voiceRef = useRef(activeVoice.geminiVoice);
  voiceRef.current = activeVoice.geminiVoice;
  const sleepOptionRef = useRef<number | 'after_line' | null>(sleepTimerOption);
  sleepOptionRef.current = sleepTimerOption;

  const lineRefs = useRef<Array<HTMLElement | null>>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const expectedContour = useMemo(
    () => (activeLine ? generateExpectedToneContour(activeLine.segments) : []),
    [activeLine]
  );

  useEffect(() => {
    playbackTokenRef.current++;
    stopAllAudio();
    setIsPlayingAudio(false);
    setReaderView('original');
    setActiveLineIdx(0);
    setActiveWordIdx(null);
    setShadowCueIdx(null);
    setSelectedWord(null);
    setUserContour([]);
    setAssessment(null);
    setLineAssessments({});
    setAssessError(null);
    setAudioError(null);
    setQuizChoice(null);
    setSavedNotice(null);
    setRawLineDurations(estimateLineDurations(book.lines));
    setRawLineElapsedSec(0);
    setIsDraggingSeek(false);
    setDragRawSec(null);
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);
    setRecordedDataUrl(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  useEffect(() => {
    return () => {
      playbackTokenRef.current++;
      stopAllAudio();
    };
  }, []);

  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      playbackTokenRef.current++;
      stopAllAudio();
      setIsPlayingAudio(false);
      setActiveWordIdx(null);
      setShadowCueIdx(null);
      setSleepRemainingSec(null);
      setSleepTimerOption(null);
      setCenterToast('Sleep timer ended');
      window.setTimeout(() => {
        setCenterToast((prev) => (prev === 'Sleep timer ended' ? null : prev));
      }, 1800);
      return;
    }
    const timer = window.setTimeout(() => {
      setSleepRemainingSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepRemainingSec]);

  const showModeToast = (text: string) => {
    setCenterToast(text);
    window.setTimeout(() => {
      setCenterToast((prev) => (prev === text ? null : prev));
    }, 1500);
  };

  const handleShareArticle = async () => {
    const shareTitle = `${book.title} — ${book.englishTitle}`;
    const shareText = `${shareTitle}\n${activeLine?.hanzi ?? ''}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: window.location.href,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${shareTitle} (${window.location.href})`);
        showModeToast('Article link copied');
        return;
      }
    } catch {
      // User cancelled share or clipboard blocked
    }
    showModeToast('Ready to share');
  };

  const handleCyclePlaybackMode = () => {
    const order: PlaybackMode[] = ['article_loop', 'single_loop', 'sequential'];
    const labels: Record<PlaybackMode, string> = {
      article_loop: 'Article Loop',
      single_loop: 'Single Line Loop',
      sequential: 'Sequential Play',
    };
    const next = order[(order.indexOf(prefs.playbackMode) + 1) % order.length];
    onUpdatePrefs({ playbackMode: next });
    showModeToast(labels[next]);
  };

  const handleStopAudio = () => {
    playbackTokenRef.current++;
    stopAllAudio();
    setIsPlayingAudio(false);
    setIsPlayingUser(false);
    setIsComparing(false);
    setActiveWordIdx(null);
    setShadowCueIdx(null);
  };

  const playSingleLineOnce = async (idx: number) => {
    const line = book.lines[idx];
    if (!line) return;

    const myToken = ++playbackTokenRef.current;
    setActiveLineIdx(idx);
    setIsPlayingAudio(true);
    setAudioError(null);
    setShadowCueIdx(null);
    onMarkBookListened?.(book.id);

    await playMandarinAudio({
      text: line.hanzi,
      segments: line.segments,
      rate: speedRef.current,
      voiceName: voiceRef.current,
      onWordIndex: (wIdx) => {
        if (playbackTokenRef.current === myToken) setActiveWordIdx(wIdx);
      },
      onError: (msg) => {
        if (playbackTokenRef.current === myToken) setAudioError(msg);
      },
    });

    if (playbackTokenRef.current === myToken) {
      setIsPlayingAudio(false);
      setActiveWordIdx(null);
    }
  };

  useEffect(() => {
    if (readerView === 'assess') {
      void playSingleLineOnce(activeLineIdx);
    }
    // Auto-play upon entering Assess or tapping a paragraph in Assess
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readerView, activeLineIdx]);

  const handleTapAssessParagraph = (idx: number) => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }
    if (idx === activeLineIdx) {
      if (isPlayingAudio && !isPlayingUser) {
        handleStopAudio();
      } else {
        void playSingleLineOnce(idx);
      }
      return;
    }
    selectLine(idx, false);
  };

  const handlePlayLine = async (idx: number) => {
    if (isPlayingAudio) {
      handleStopAudio();
      if (activeLineIdx === idx) return;
    }

    const line = book.lines[idx];
    if (!line) return;

    const myToken = ++playbackTokenRef.current;
    setActiveLineIdx(idx);
    setIsPlayingAudio(true);
    setAudioError(null);
    onMarkBookListened?.(book.id);

    do {
      if (playbackTokenRef.current !== myToken) break;
      await playMandarinAudio({
        text: line.hanzi,
        segments: line.segments,
        rate: speedRef.current,
        voiceName: voiceRef.current,
        onWordIndex: (wIdx) => {
          if (playbackTokenRef.current === myToken) setActiveWordIdx(wIdx);
        },
        onError: (msg) => {
          if (playbackTokenRef.current === myToken) setAudioError(msg);
        },
      });
      if (playbackTokenRef.current !== myToken) break;
      if (sleepOptionRef.current === 'after_line') {
        setSleepTimerOption(null);
        break;
      }
      if (playbackModeRef.current !== 'single_loop') break;
      await new Promise((r) => setTimeout(r, 600));
    } while (playbackTokenRef.current === myToken && playbackModeRef.current === 'single_loop');

    if (playbackTokenRef.current === myToken) {
      setIsPlayingAudio(false);
      setActiveWordIdx(null);
    }
  };

  const updateLineProgress = (lineIdx: number, rawCurr: number, rawDur: number) => {
    setRawLineElapsedSec(rawCurr);
    if (Number.isFinite(rawDur) && rawDur > 0.2) {
      setRawLineDurations((prev) => {
        if (Math.abs((prev[lineIdx] ?? 0) - rawDur) < 0.08) return prev;
        const next = [...prev];
        next[lineIdx] = rawDur;
        return next;
      });
    }
  };

  const startPlayBook = async (
    withShadowGap: boolean,
    startIdx = activeLineIdx,
    initialOffsetRawSec = 0
  ) => {
    const myToken = ++playbackTokenRef.current;
    setIsPlayingAudio(true);
    setAudioError(null);
    setShadowCueIdx(null);
    onMarkBookListened?.(book.id);

    let loopPass = true;
    let cursor = startIdx >= book.lines.length ? 0 : startIdx;
    let nextStartOffset = Math.max(0, initialOffsetRawSec);

    while (loopPass && playbackTokenRef.current === myToken) {
      for (let i = cursor; i < book.lines.length; i++) {
        if (playbackTokenRef.current !== myToken) break;
        const line = book.lines[i];
        setActiveLineIdx(i);
        setRawLineElapsedSec(nextStartOffset);
        setShadowCueIdx(null);

        const offsetToUse = nextStartOffset;
        nextStartOffset = 0;

        await playMandarinAudio({
          text: line.hanzi,
          segments: line.segments,
          rate: speedRef.current,
          voiceName: voiceRef.current,
          startTimeSec: offsetToUse,
          onProgress: (rawCurr, rawDur) => {
            if (playbackTokenRef.current === myToken) {
              updateLineProgress(i, rawCurr, rawDur);
            }
          },
          onWordIndex: (wIdx) => {
            if (playbackTokenRef.current === myToken) setActiveWordIdx(wIdx);
          },
          onError: (msg) => {
            if (playbackTokenRef.current === myToken) setAudioError(msg);
          },
        });

        if (playbackTokenRef.current !== myToken) break;

        if (sleepOptionRef.current === 'after_line') {
          setSleepTimerOption(null);
          loopPass = false;
          break;
        }

        if (withShadowGap) {
          setShadowCueIdx(i);
          await new Promise((r) => setTimeout(r, prefs.shadowGapMs));
        } else {
          await new Promise((r) => setTimeout(r, 320));
        }

        if (playbackTokenRef.current !== myToken) break;

        if (playbackModeRef.current === 'single_loop') {
          i--;
        }
      }

      if (loopPass && playbackModeRef.current === 'article_loop' && playbackTokenRef.current === myToken) {
        cursor = 0;
        nextStartOffset = 0;
        await new Promise((r) => setTimeout(r, 700));
      } else {
        loopPass = false;
      }
    }

    if (playbackTokenRef.current === myToken) {
      setIsPlayingAudio(false);
      setActiveWordIdx(null);
      setShadowCueIdx(null);
      setRawLineElapsedSec(0);
    }
  };

  const handlePlayBook = async (withShadowGap: boolean, startIdx = activeLineIdx) => {
    if (isPlayingAudio) {
      handleStopAudio();
      return;
    }
    await startPlayBook(withShadowGap, startIdx, rawLineElapsedSec);
  };

  const handleJumpAndPlay = async (
    targetIdx: number,
    scrollBlock: ScrollLogicalPosition = 'center'
  ) => {
    if (book.lines.length === 0) return;
    const clamped = ((targetIdx % book.lines.length) + book.lines.length) % book.lines.length;
    playbackTokenRef.current++;
    stopAllAudio();
    selectLine(clamped, true, scrollBlock);
    setRawLineElapsedSec(0);
    await startPlayBook(false, clamped, 0);
  };

  const handleCommitSeek = (targetRawSec: number) => {
    if (book.lines.length === 0) return;
    let acc = 0;
    let targetIdx = 0;
    let targetOffset = 0;
    for (let i = 0; i < book.lines.length; i++) {
      const dur = rawLineDurations[i] ?? 2.2;
      if (targetRawSec <= acc + dur || i === book.lines.length - 1) {
        targetIdx = i;
        targetOffset = Math.max(0, Math.min(Math.max(0, dur - 0.1), targetRawSec - acc));
        break;
      }
      acc += dur;
    }

    if (isPlayingAudio) {
      lineRefs.current[targetIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      void startPlayBook(false, targetIdx, targetOffset);
    } else {
      selectLine(targetIdx, true, 'nearest');
      setRawLineElapsedSec(targetOffset);
    }
  };

  const handleSelectSleepTimer = (opt: number | 'after_line' | null) => {
    setSleepTimerOption(opt);
    if (typeof opt === 'number') {
      setSleepRemainingSec(opt * 60);
      showModeToast(`Sleep timer · ${opt} min`);
    } else if (opt === 'after_line') {
      setSleepRemainingSec(null);
      showModeToast('Will stop after this sentence');
    } else {
      setSleepRemainingSec(null);
      showModeToast('Sleep timer off');
    }
  };

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      handleStopAudio();
      setAudioError(null);
      setAssessment(null);
      setAssessError(null);
      setSavedNotice(null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      const targetLineSnapshot = activeLine;
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        setRecordedBlob(blob);

        const base64 = await blobToBase64(blob);
        setRecordedDataUrl(`data:${blob.type || 'audio/webm'};base64,${base64}`);

        if (targetLineSnapshot) {
          onMarkLinePracticed(targetLineSnapshot.id, book);
        }

        const contour = await extractPitchContour(blob);
        setUserContour(contour);

        if (targetLineSnapshot) {
          void runAssessForLine(blob, targetLineSnapshot);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setAudioError('Microphone access was blocked. Allow microphone permission to record your voice.');
    }
  };

  const computeAssessmentScore = (data: PronunciationAssessment): number => {
    if (typeof data.score === 'number' && !Number.isNaN(data.score)) {
      return Math.max(0, Math.min(100, Math.round(data.score)));
    }
    const wf = data.wordFeedback || [];
    if (wf.length > 0) {
      const ok = wf.filter((w) => w.status === 'accurate').length;
      return Math.round((ok / wf.length) * 100);
    }
    return data.toneAccuracy === 'Strong' ? 92 : data.toneAccuracy === 'Developing' ? 74 : 48;
  };

  const handlePlayYoursThenOriginal = async () => {
    if (!recordedUrl || !activeLine) return;
    const myToken = ++playbackTokenRef.current;
    stopAllAudio();
    setIsPlayingAudio(false);
    setIsPlayingUser(true);
    setIsComparing(true);

    await new Promise<void>((resolve) => {
      const audio = new Audio(recordedUrl);
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    });

    if (playbackTokenRef.current !== myToken) {
      setIsPlayingUser(false);
      setIsComparing(false);
      return;
    }

    setIsPlayingUser(false);
    await new Promise((r) => setTimeout(r, 350));

    if (playbackTokenRef.current !== myToken) {
      setIsComparing(false);
      return;
    }

    setIsPlayingAudio(true);
    await playMandarinAudio({
      text: activeLine.hanzi,
      segments: activeLine.segments,
      rate: speedRef.current,
      voiceName: voiceRef.current,
      onWordIndex: (wIdx) => {
        if (playbackTokenRef.current === myToken) setActiveWordIdx(wIdx);
      },
      onError: (msg) => {
        if (playbackTokenRef.current === myToken) setAudioError(msg);
      },
    });

    if (playbackTokenRef.current === myToken) {
      setIsPlayingAudio(false);
      setActiveWordIdx(null);
      setIsComparing(false);
    }
  };

  const runAssessForLine = async (blob: Blob, targetLine: BilingualLine) => {
    setIsAssessing(true);
    setAssessError(null);

    try {
      const base64 = await blobToBase64(blob);
      const targetPinyin = targetLine.segments
        .filter((s) => !s.isPunctuation)
        .map((s) => s.pinyin)
        .join(' ');

      const res = await fetch('/api/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
          targetHanzi: targetLine.hanzi,
          targetPinyin,
          targetEnglish: targetLine.english,
        }),
      });

      const data = (await res.json()) as PronunciationAssessment & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Pronunciation check failed.');
      setLineAssessments((prev) => ({ ...prev, [targetLine.id]: data }));
      setAssessment(data);

      const drifted = (data.wordFeedback || [])
        .filter((w) => w.status === 'tone_drift' || w.status === 'sound_drift')
        .map((w, idx) => ({
          id: `${w.hanzi}-${Date.now()}-${idx}`,
          hanzi: w.hanzi,
          expectedPinyin: w.expectedPinyin,
          issueType: w.status as 'tone_drift' | 'sound_drift',
          note: w.note || 'Needs clearer tone or consonant articulation.',
          sentenceHanzi: targetLine.hanzi,
          recordedAt: Date.now(),
        }));
      if (drifted.length > 0) {
        onRecordMissedWords(drifted);
      }
    } catch (err) {
      setAssessError(err instanceof Error ? err.message : 'Unable to analyze pronunciation.');
    } finally {
      setIsAssessing(false);
    }
  };

  const handleRunAIAssess = async () => {
    if (!recordedBlob || !activeLine || isAssessing) return;
    await runAssessForLine(recordedBlob, activeLine);
  };

  const handleSaveRecording = (shareToCircle: boolean) => {
    if (!activeLine || !recordedDataUrl) return;
    onSaveRecording({
      id: `rec-${Date.now()}`,
      bookId: book.id,
      bookTitle: book.title,
      lineHanzi: activeLine.hanzi,
      lineEnglish: activeLine.english,
      toneAccuracy: (lineAssessments[activeLine.id] ?? assessment)?.toneAccuracy,
      createdAt: Date.now(),
      sharedToCircle: shareToCircle,
      audioDataUrl: recordedDataUrl,
    });
    setSavedNotice(shareToCircle ? 'Shared to Reading Circle & saved' : 'Saved to My Recordings');
  };

  const selectLine = (
    idx: number,
    scrollIntoView = false,
    scrollBlock: ScrollLogicalPosition = 'center'
  ) => {
    if (scrollIntoView) {
      lineRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: scrollBlock });
    }
    if (idx === activeLineIdx) return;
    const nextLine = book.lines[idx];
    setActiveLineIdx(idx);
    setRawLineElapsedSec(0);
    setAssessment(nextLine ? lineAssessments[nextLine.id] ?? null : null);
    setAssessError(null);
    setUserContour([]);
    setSavedNotice(null);
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);
    setRecordedDataUrl(null);
  };

  const isSelectedWordSaved = selectedWord
    ? savedVocab.some((v) => v.hanzi === selectedWord.word.hanzi)
    : false;

  const PlaybackIcon =
    prefs.playbackMode === 'single_loop'
      ? Repeat1
      : prefs.playbackMode === 'article_loop'
      ? Repeat
      : ListOrdered;

  const playbackModeShort =
    prefs.playbackMode === 'single_loop'
      ? '1-Line'
      : prefs.playbackMode === 'article_loop'
      ? 'Loop All'
      : 'Sequential';

  const showPinyinLayer = prefs.displayMode === 'pinyin';
  const showToneLayer = prefs.displayMode === 'pinyin';

  const rawTotalSec = useMemo(
    () => rawLineDurations.reduce((sum, d) => sum + d, 0),
    [rawLineDurations]
  );
  const rawBeforeActiveSec = useMemo(
    () => rawLineDurations.slice(0, activeLineIdx).reduce((sum, d) => sum + d, 0),
    [rawLineDurations, activeLineIdx]
  );
  const rawCurrentSec = Math.min(
    rawTotalSec,
    rawBeforeActiveSec + Math.min(rawLineElapsedSec, rawLineDurations[activeLineIdx] ?? 0)
  );
  const shownRawSec = isDraggingSeek && dragRawSec !== null ? dragRawSec : rawCurrentSec;
  const progressPct =
    rawTotalSec > 0 ? Math.min(100, Math.max(0, (shownRawSec / rawTotalSec) * 100)) : 0;

  return (
    <div className={`space-y-4 relative ${readerView === 'original' ? 'pb-28' : 'pb-16'}`}>
      {/* Centered Translucent Mode Toast */}
      {centerToast && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none rounded-2xl bg-[#18181B]/85 backdrop-blur-md px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {centerToast}
        </div>
      )}

      {/* Sticky Reader Top Bar */}
      {readerView === 'original' ? (
        <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 h-12 sm:h-14 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#EDE7DF] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          {/* Left: Back icon */}
          <div className="justify-self-start">
            <button
              type="button"
              onClick={() => {
                handleStopAudio();
                onBack();
              }}
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-full text-[#18181B] hover:bg-white transition-colors shrink-0 cursor-pointer"
              aria-label="Back to articles"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>

          {/* Center: Original · Assess (true centered) */}
          <div className="justify-self-center inline-flex items-center gap-1 p-1 rounded-2xl bg-[#EFECE6]">
            <button
              type="button"
              onClick={() => setReaderView('original')}
              className="min-h-[34px] px-4 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-white text-[#18181B] shadow-xs"
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => setReaderView('assess')}
              className="min-h-[34px] px-4 py-1 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#52525B] hover:text-[#18181B]"
            >
              Assess
            </button>
          </div>

          {/* Right: Bookmark · Share */}
          <div className="justify-self-end flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(book.id)}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                isBookmarked
                  ? 'text-[#EA580C]'
                  : 'text-[#52525B] hover:text-[#18181B] hover:bg-white'
              }`}
              aria-label="Bookmark article"
              title={isBookmarked ? 'Bookmarked' : 'Bookmark'}
            >
              {isBookmarked ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={handleShareArticle}
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-[#52525B] hover:text-[#18181B] hover:bg-white transition-colors shrink-0 cursor-pointer"
              aria-label="Share article"
              title="Share"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 h-12 sm:h-14 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#EDE7DF] grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={() => {
                handleStopAudio();
                if (isRecording) {
                  mediaRecorderRef.current?.stop();
                  setIsRecording(false);
                }
                setReaderView('original');
              }}
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-full text-[#18181B] hover:bg-white transition-colors shrink-0 cursor-pointer"
              aria-label="Back to article"
              title="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          </div>

          <div className="justify-self-center text-sm font-bold text-[#18181B] tracking-tight">
            Assess
          </div>

          <div className="justify-self-end min-w-[44px]" />
        </div>
      )}

      {/* VIEW 1: ORIGINAL ARTICLE */}
      {readerView === 'original' && (
        <div className="max-w-3xl mx-auto space-y-4">
          <article className="rounded-3xl bg-white p-5 sm:p-8 shadow-[0_1px_3px_rgba(24,24,27,0.05)] space-y-6">
            {/* Bilingual / Chinese / Pinyin Switch */}
            <div className="pb-3 border-b border-[#F4EFEA] flex items-center justify-end">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#EFECE6] shrink-0">
                {(
                  [
                    { id: 'bilingual', label: 'Bilingual' },
                    { id: 'chinese', label: 'Chinese' },
                    { id: 'pinyin', label: 'Pinyin' },
                  ] as Array<{ id: BilingualDisplayMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ displayMode: mode.id })}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      prefs.displayMode === mode.id
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {audioError && (
              <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-xs text-[#991B1B]">
                {audioError}
              </div>
            )}

            {/* Article Header (Clean title only — no channel/HSK/time/shadowed clutter) */}
            <header className="space-y-1.5">
              <h1 className="font-hanzi text-2xl sm:text-3xl font-bold text-[#18181B] tracking-tight">
                {book.title}
              </h1>
              <p className="text-sm text-[#71717A]">{book.englishTitle}</p>
            </header>

            {/* Article Body: Bilingual shows each complete Chinese sentence followed directly by its English; Chinese/Pinyin flows continuously */}
            {prefs.displayMode === 'bilingual' ? (
              <div className="space-y-4">
                {book.lines.map((line, idx) => {
                  const isActive = idx === activeLineIdx;
                  const isShadowTurn = shadowCueIdx === idx;
                  return (
                    <div
                      key={line.id}
                      ref={(el) => {
                        lineRefs.current[idx] = el;
                      }}
                      onClick={() => {
                        if (isPlayingAudio) {
                          void handleJumpAndPlay(idx, 'nearest');
                        } else {
                          selectLine(idx, false);
                        }
                      }}
                      className={`rounded-xl px-2.5 py-2 -mx-2.5 transition-colors cursor-pointer ${
                        isShadowTurn
                          ? 'bg-[#FED7AA]/65'
                          : isActive
                          ? 'bg-[#FFF4ED]'
                          : 'hover:bg-[#FAF8F5]/80'
                      }`}
                    >
                      <div className="leading-[1.95] text-[#18181B]">
                        <SentenceWordTokens
                          segments={line.segments}
                          showPinyin={false}
                          showToneColors={false}
                          activeSegmentIndex={isActive ? activeWordIdx : null}
                          selectedSegmentIndex={
                            selectedWord && selectedWord.lineHanzi === line.hanzi
                              ? selectedWord.idx
                              : null
                          }
                          onSelectWord={(word, wIdx) => {
                            selectLine(idx, false);
                            setSelectedWord({
                              word,
                              idx: wIdx,
                              lineHanzi: line.hanzi,
                              lineEnglish: line.english,
                            });
                          }}
                          fontSize={prefs.fontSize}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleJumpAndPlay(idx, 'nearest');
                        }}
                        className={`mt-1 block w-full text-left text-[14.5px] leading-[1.6] transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#18181B] font-medium'
                            : 'text-[#71717A] hover:text-[#18181B]'
                        }`}
                      >
                        {line.english}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="leading-[2.1] text-[#18181B]">
                <div className="block">
                  {book.lines.map((line, idx) => {
                    const isActive = idx === activeLineIdx;
                    const isShadowTurn = shadowCueIdx === idx;
                    return (
                      <span
                        key={line.id}
                        ref={(el) => {
                          lineRefs.current[idx] = el;
                        }}
                        onClick={() => {
                          if (isPlayingAudio) {
                            void handleJumpAndPlay(idx, 'nearest');
                          } else {
                            selectLine(idx, false);
                          }
                        }}
                        className={`inline transition-colors rounded-xl px-1 py-0.5 cursor-pointer ${
                          isShadowTurn
                            ? 'bg-[#FED7AA]/70 ring-1 ring-[#EA580C]/40'
                            : isActive
                            ? 'bg-[#FFEAD5]/80'
                            : 'hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <SentenceWordTokens
                          segments={line.segments}
                          showPinyin={showPinyinLayer}
                          showToneColors={showToneLayer}
                          activeSegmentIndex={isActive ? activeWordIdx : null}
                          selectedSegmentIndex={
                            selectedWord && selectedWord.lineHanzi === line.hanzi
                              ? selectedWord.idx
                              : null
                          }
                          onSelectWord={(word, wIdx) => {
                            selectLine(idx, false);
                            setSelectedWord({
                              word,
                              idx: wIdx,
                              lineHanzi: line.hanzi,
                              lineEnglish: line.english,
                            });
                          }}
                          fontSize={prefs.fontSize}
                        />{' '}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reading Comprehension Check */}
            {book.quiz && (
              <div className="pt-5 border-t border-[#F4EFEA] space-y-3">
                <div className="text-xs font-semibold text-[#71717A]">
                  Reading Comprehension Check
                </div>
                <p className="text-sm font-semibold text-[#18181B]">{book.quiz.question}</p>
                <div className="space-y-2">
                  {book.quiz.options.map((opt, idx) => {
                    const picked = quizChoice === idx;
                    const isCorrect = idx === book.quiz!.correctIndex;
                    const showResult = quizChoice !== null;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setQuizChoice(idx)}
                        className={`w-full text-left min-h-[42px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          showResult && isCorrect
                            ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                            : showResult && picked && !isCorrect
                            ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                            : 'border-[#EDE7DF] text-[#18181B] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {quizChoice !== null && (
                  <p className="text-xs leading-relaxed text-[#71717A]">
                    {book.quiz.explanation}
                  </p>
                )}
              </div>
            )}
          </article>

          {/* Desktop Floating Word Dictionary Card when reading in Original mode */}
          {selectedWord && (
            <div className="hidden lg:block fixed bottom-20 right-8 w-80 z-40">
              <WordInspector
                word={selectedWord.word}
                isSaved={isSelectedWordSaved}
                onToggleSave={() =>
                  onToggleSaveWord(
                    selectedWord.word,
                    selectedWord.lineHanzi,
                    selectedWord.lineEnglish
                  )
                }
                onClose={() => setSelectedWord(null)}
                variant="card"
                voiceName={activeVoice.geminiVoice}
              />
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: FULL-ARTICLE CENTERED PRONUNCIATION & SHADOWING ASSESSMENT */}
      {readerView === 'assess' && (
        <div className="max-w-2xl mx-auto pt-1">
          <article className="rounded-3xl bg-white px-4 py-4 sm:px-7 sm:py-5 shadow-[0_1px_3px_rgba(24,24,27,0.05)] space-y-2">
            {audioError && (
              <div className="w-full rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2 text-xs text-[#991B1B] text-center">
                {audioError}
              </div>
            )}

            {/* Compact Continuous Downward Article Paragraphs (no title, no orange box, no colored tones) */}
            <div className="divide-y divide-[#F4EFEA]">
              {book.lines.map((line, idx) => {
                const isActive = idx === activeLineIdx;
                const lineEval = lineAssessments[line.id];
                const lineScore = lineEval ? computeAssessmentScore(lineEval) : null;

                return (
                  <div
                    key={line.id}
                    ref={(el) => {
                      lineRefs.current[idx] = el;
                    }}
                    onClick={() => handleTapAssessParagraph(idx)}
                    className={`relative py-3 px-2 sm:px-3 text-center transition-opacity cursor-pointer ${
                      isActive
                        ? 'opacity-100'
                        : lineEval
                        ? 'opacity-55 hover:opacity-85'
                        : 'opacity-40 hover:opacity-75'
                    }`}
                  >
                    {/* Top-right Score Badge for Tested Paragraph */}
                    {isActive && isAssessing ? (
                      <span className="absolute top-3 right-1 sm:right-2 text-[11px] font-medium text-[#71717A] tabular-nums">
                        评分中…
                      </span>
                    ) : lineScore !== null ? (
                      <span
                        className={`absolute top-3 right-1 sm:right-2 text-xs font-mono-tabular font-bold ${
                          lineScore >= 80
                            ? 'text-[#059669]'
                            : lineScore >= 60
                            ? 'text-[#D97706]'
                            : 'text-[#DC2626]'
                        }`}
                      >
                        {lineScore}分
                      </span>
                    ) : null}

                    {/* Centered Chinese Sentence + English */}
                    <div className="space-y-1 max-w-lg mx-auto px-8 sm:px-10">
                      <div className="flex flex-wrap items-end justify-center leading-[1.9]">
                        <SentenceWordTokens
                          segments={line.segments}
                          showPinyin={isActive}
                          showToneColors={false}
                          activeSegmentIndex={isActive ? activeWordIdx : null}
                          selectedSegmentIndex={
                            isActive && selectedWord && selectedWord.lineHanzi === line.hanzi
                              ? selectedWord.idx
                              : null
                          }
                          wordFeedback={lineEval?.wordFeedback}
                          fallbackScore={lineScore ?? undefined}
                          onSelectWord={(word, wIdx) => {
                            if (!isActive) {
                              handleTapAssessParagraph(idx);
                              return;
                            }
                            setSelectedWord({
                              word,
                              idx: wIdx,
                              lineHanzi: line.hanzi,
                              lineEnglish: line.english,
                            });
                          }}
                          fontSize={prefs.fontSize}
                        />
                      </div>

                      <p
                        className={`text-[13.5px] sm:text-sm leading-snug max-w-md mx-auto ${
                          isActive ? 'text-[#52525B]' : 'text-[#71717A]'
                        }`}
                      >
                        {line.english}
                      </p>

                      {isActive && line.coachNote && (
                        <p className="text-[11.5px] leading-snug text-[#71717A] max-w-md mx-auto pt-0.5">
                          {line.coachNote}
                        </p>
                      )}
                    </div>

                    {/* Active Paragraph Compact Centered 3-Button Dock & Feedback */}
                    {isActive && (
                      <div
                        className="mt-3.5 space-y-3 flex flex-col items-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-6 sm:gap-8">
                          {/* Left: Play Original Audio */}
                          <div className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePlayLine(idx)}
                              className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                                isPlayingAudio && !isPlayingUser
                                  ? 'bg-[#18181B] text-white shadow-xs'
                                  : 'bg-[#FAF8F5] text-[#18181B] hover:bg-[#EFECE6] border border-[#EDE7DF]'
                              }`}
                              aria-label={isPlayingAudio ? 'Stop audio' : 'Play standard audio'}
                            >
                              {isPlayingAudio && !isPlayingUser ? (
                                <Square className="w-3.5 h-3.5 fill-current" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>
                            <span className="text-[10.5px] font-medium text-[#71717A] whitespace-nowrap">
                              Listen
                            </span>
                          </div>

                          {/* Center: Slightly Larger Shadow / Record Button */}
                          <div className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={handleToggleRecording}
                              className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-sm transition-all active:scale-95 cursor-pointer ${
                                isRecording
                                  ? 'bg-[#18181B] ring-4 ring-[#EA580C]/25'
                                  : 'bg-[#EA580C] hover:bg-[#C2410C]'
                              }`}
                              aria-label={isRecording ? 'Stop recording' : 'Record your voice'}
                            >
                              {isRecording ? (
                                <Square className="w-4.5 h-4.5 fill-current" />
                              ) : (
                                <Mic className="w-5 h-5" />
                              )}
                            </button>
                            <span className="text-[10.5px] font-semibold text-[#18181B] whitespace-nowrap">
                              {isRecording ? 'Stop' : 'Shadow'}
                            </span>
                          </div>

                          {/* Right: Play Your Recording (subtle faded avatar underneath) -> Auto Play Original */}
                          <div className="flex flex-col items-center gap-1">
                            <button
                              type="button"
                              onClick={handlePlayYoursThenOriginal}
                              disabled={!recordedUrl || isPlayingUser || isComparing}
                              className={`relative w-11 h-11 rounded-full overflow-hidden flex items-center justify-center border transition-all ${
                                recordedUrl
                                  ? isPlayingUser || isComparing
                                    ? 'border-[#EA580C] ring-2 ring-[#EA580C]/25 cursor-pointer'
                                    : 'border-[#EDE7DF] hover:border-[#EA580C]/50 active:scale-95 cursor-pointer'
                                  : 'border-[#EDE7DF] cursor-not-allowed'
                              }`}
                              aria-label="Play your recording then original audio"
                              title={
                                recordedUrl
                                  ? 'Play yours, then auto-play standard audio'
                                  : 'Record first to hear yourself'
                              }
                            >
                              {/* Subtle Avatar Background Layer */}
                              <span
                                aria-hidden="true"
                                className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#FFEAD5] to-[#FED7AA] transition-opacity ${
                                  recordedUrl ? 'opacity-85' : 'opacity-25'
                                }`}
                              >
                                <svg
                                  viewBox="0 0 48 48"
                                  className="w-9 h-9 text-[#C2410C]/45 translate-y-1"
                                  fill="currentColor"
                                >
                                  <circle cx="24" cy="17" r="7.5" />
                                  <path d="M10 41c0-7.5 6.3-13 14-13s14 5.5 14 13" />
                                </svg>
                                <span className="absolute text-[9px] font-bold text-[#9A3412]/70 top-1 right-1.5">
                                  {userNickname.slice(0, 1).toUpperCase()}
                                </span>
                              </span>

                              {/* Subtle Play Icon Overlay */}
                              <span
                                className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center backdrop-blur-[2px] transition-colors ${
                                  isPlayingUser
                                    ? 'bg-[#EA580C] text-white'
                                    : recordedUrl
                                    ? 'bg-white/80 text-[#18181B]'
                                    : 'bg-white/55 text-[#A1A1AA]'
                                }`}
                              >
                                <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
                              </span>
                            </button>
                            <span className="text-[10.5px] font-medium text-[#71717A] whitespace-nowrap">
                              {isPlayingUser ? 'Yours' : isComparing ? 'Original' : 'Replay'}
                            </span>
                          </div>
                        </div>

                        {/* Post-Recording Secondary Actions (AI Check / Save / Share) */}
                        {recordedUrl && (
                          <div className="pt-2.5 border-t border-[#F4EFEA] w-full flex flex-wrap items-center justify-center gap-2.5">
                            <button
                              type="button"
                              onClick={handleRunAIAssess}
                              disabled={isAssessing}
                              className="min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#27272A] disabled:opacity-60 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#FB923C]" />
                              <span>{isAssessing ? 'Checking' : lineEval ? 'Re-check' : 'AI Check'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSaveRecording(false)}
                              className="min-h-[36px] inline-flex items-center justify-center rounded-xl border border-[#EDE7DF] bg-white px-3 py-1.5 text-xs font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#FAF8F5] cursor-pointer"
                            >
                              Save
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSaveRecording(true)}
                              className="min-h-[36px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EDE7DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#EA580C] hover:bg-[#FFF4ED] cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Share</span>
                            </button>
                          </div>
                        )}

                        {savedNotice && (
                          <div className="text-xs font-medium text-[#059669]">{savedNotice}</div>
                        )}

                        {/* Pitch Contour & AI Feedback anchored directly under the active paragraph */}
                        {(recordedUrl || isRecording || lineEval || assessment || isAssessing || assessError) && (
                          <div className="w-full pt-2 space-y-2.5 text-left">
                            {(recordedUrl || isRecording) && (
                              <TonePitchChart
                                expectedContour={expectedContour}
                                userContour={userContour}
                                isRecording={isRecording}
                              />
                            )}
                            <AssessmentFeedbackCard
                              assessment={lineEval ?? assessment}
                              isAssessing={isAssessing}
                              error={assessError}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </article>

          {selectedWord && (
            <div className="hidden lg:block fixed bottom-6 right-8 w-80 z-40">
              <WordInspector
                word={selectedWord.word}
                isSaved={isSelectedWordSaved}
                onToggleSave={() =>
                  onToggleSaveWord(
                    selectedWord.word,
                    selectedWord.lineHanzi,
                    selectedWord.lineEnglish
                  )
                }
                onClose={() => setSelectedWord(null)}
                variant="card"
                voiceName={activeVoice.geminiVoice}
              />
            </div>
          )}
        </div>
      )}

      {/* Mobile Bottom Sheet Popup Dictionary */}
      {selectedWord && (
        <WordInspector
          word={selectedWord.word}
          isSaved={isSelectedWordSaved}
          onToggleSave={() =>
            onToggleSaveWord(
              selectedWord.word,
              selectedWord.lineHanzi,
              selectedWord.lineEnglish
            )
          }
          onClose={() => setSelectedWord(null)}
          variant="sheet"
          voiceName={activeVoice.geminiVoice}
        />
      )}

      {/* Fixed Bottom Audio Player Bar (Original article mode only) */}
      {readerView === 'original' && (
      <div
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EDE7DF]"
        role="region"
        aria-label="Article audio player"
      >
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-2 pb-1 pb-safe space-y-1">
          {/* Draggable Time Progress Bar */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-mono-tabular text-[#71717A] w-9 text-left shrink-0">
              {formatCountdown(Math.round(shownRawSec / prefs.speed))}
            </span>

            <div className="relative flex-1 h-6 flex items-center">
              <div className="w-full h-1 rounded-full bg-[#E4E4E7] overflow-hidden">
                <div
                  className="h-full bg-[#EA580C] rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div
                className={`absolute -translate-x-1/2 rounded-full bg-[#EA580C] shadow-xs pointer-events-none transition-transform ${
                  isDraggingSeek ? 'w-3.5 h-3.5 scale-110' : 'w-3 h-3'
                }`}
                style={{ left: `${progressPct}%` }}
              />
              <input
                type="range"
                min={0}
                max={Math.max(0.1, rawTotalSec)}
                step={0.05}
                value={shownRawSec}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setIsDraggingSeek(true);
                  setDragRawSec(val);
                }}
                onPointerUp={(e) => {
                  const val = Number((e.currentTarget as HTMLInputElement).value);
                  setIsDraggingSeek(false);
                  setDragRawSec(null);
                  handleCommitSeek(val);
                }}
                onPointerCancel={() => {
                  setIsDraggingSeek(false);
                  setDragRawSec(null);
                }}
                onKeyUp={(e) => {
                  const val = Number((e.currentTarget as HTMLInputElement).value);
                  setIsDraggingSeek(false);
                  setDragRawSec(null);
                  handleCommitSeek(val);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
                aria-label="Audio time progress"
              />
            </div>

            <span className="text-[11px] font-mono-tabular text-[#71717A] w-9 text-right shrink-0">
              {formatCountdown(Math.round(rawTotalSec / prefs.speed))}
            </span>
          </div>

          <div className="h-14 flex items-center justify-between gap-2">
          {/* Far Left: Loop Mode (Article Loop · Single Line Loop · Sequential Play) */}
          <button
            type="button"
            onClick={handleCyclePlaybackMode}
            className="min-w-[56px] min-h-[44px] flex flex-col items-center justify-center rounded-xl text-[#52525B] hover:text-[#18181B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
            aria-label={`Playback mode: ${playbackModeShort}`}
            title="Switch loop mode"
          >
            <PlaybackIcon
              className={`w-5 h-5 ${
                prefs.playbackMode !== 'sequential' ? 'text-[#EA580C]' : 'text-[#52525B]'
              }`}
            />
            <span className="text-[10px] font-medium tracking-tight mt-0.5 whitespace-nowrap">
              {playbackModeShort}
            </span>
          </button>

          {/* Center: Previous Segment · Play/Pause · Next Segment */}
          <div className="flex items-center gap-4 sm:gap-7">
            <button
              type="button"
              onClick={() => handleJumpAndPlay(activeLineIdx - 1)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#18181B] hover:bg-[#FAF8F5] active:scale-95 transition-all cursor-pointer"
              aria-label="Play previous segment"
              title="Previous segment"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={() => handlePlayBook(false, activeLineIdx)}
              className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer ${
                isPlayingAudio
                  ? 'bg-[#EA580C] text-white'
                  : 'bg-[#18181B] text-white hover:bg-[#27272A]'
              }`}
              aria-label={isPlayingAudio ? 'Pause playback' : 'Play article'}
            >
              {isPlayingAudio ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleJumpAndPlay(activeLineIdx + 1)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#18181B] hover:bg-[#FAF8F5] active:scale-95 transition-all cursor-pointer"
              aria-label="Play next segment"
              title="Next segment"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>
          </div>

          {/* Far Right: Three Horizontal Lines (Aa Size · Voice · Sleep Timer · Speed) */}
          <button
            type="button"
            onClick={() => setShowAudioMenu(true)}
            className="min-w-[56px] min-h-[44px] flex flex-col items-center justify-center rounded-xl text-[#52525B] hover:text-[#18181B] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
            aria-label="Reader and audio settings"
            title="Text Size, Voice, Sleep Timer & Speed"
          >
            <Menu
              className={`w-5 h-5 ${
                sleepRemainingSec !== null || sleepTimerOption === 'after_line'
                  ? 'text-[#EA580C]'
                  : 'text-[#18181B]'
              }`}
            />
            <span className="text-[10px] font-mono-tabular font-medium tracking-tight mt-0.5 whitespace-nowrap">
              {sleepRemainingSec !== null
                ? formatCountdown(sleepRemainingSec)
                : sleepTimerOption === 'after_line'
                ? '1 Line'
                : `${prefs.speed === 1 ? '1.0' : prefs.speed}×`}
            </span>
          </button>
          </div>
        </div>
      </div>
      )}

      {/* Audio & Reader Settings Drawer (Aa Text Size · Speed · Sleep Timer · Voice Settings) */}
      {showAudioMenu && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setShowAudioMenu(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Reader and audio settings"
          >
            <div className="sm:hidden w-10 h-1 bg-[#E4E4E7] rounded-full mx-auto -mt-1 mb-1" />

            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#18181B]">Reading & Audio</h2>
              <button
                type="button"
                onClick={() => setShowAudioMenu(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-[#71717A] hover:bg-[#FAF8F5] hover:text-[#18181B] cursor-pointer"
                aria-label="Close settings"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. Aa Text Size */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#52525B]">Aa · Text Size</span>
                <span className="text-xs font-semibold uppercase text-[#EA580C]">
                  {prefs.fontSize}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#FAF8F5]">
                {(['sm', 'md', 'lg'] as ReaderFontSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onUpdatePrefs({ fontSize: sz })}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold uppercase transition-colors cursor-pointer ${
                      prefs.fontSize === sz
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {sz === 'sm' ? 'Aa Small' : sz === 'md' ? 'Aa Medium' : 'Aa Large'}
                  </button>
                ))}
              </div>
            </div>

            {/* 1. Speed */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#52525B]">Playback Speed</span>
                <span className="text-xs font-mono-tabular font-semibold text-[#EA580C]">
                  {prefs.speed === 1 ? '1.0×' : `${prefs.speed}×`}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 p-1 rounded-2xl bg-[#FAF8F5]">
                {[0.6, 0.75, 0.9, 1.0, 1.2].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => {
                      onUpdatePrefs({ speed: spd });
                      setLivePlaybackRate(spd);
                    }}
                    className={`min-h-[38px] rounded-xl text-xs font-mono-tabular font-semibold transition-colors cursor-pointer ${
                      prefs.speed === spd
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {spd === 1 ? '1.0×' : `${spd}×`}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Sleep Timer */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#52525B] inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5" />
                  Sleep Timer
                </span>
                <span className="text-xs font-mono-tabular text-[#EA580C] font-semibold">
                  {sleepRemainingSec !== null
                    ? formatCountdown(sleepRemainingSec)
                    : sleepTimerOption === 'after_line'
                    ? 'After this sentence'
                    : 'Off'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 p-1 rounded-2xl bg-[#FAF8F5]">
                {(
                  [
                    { value: null, label: 'Off' },
                    { value: 5, label: '5m' },
                    { value: 15, label: '15m' },
                    { value: 30, label: '30m' },
                    { value: 'after_line', label: '1 Line' },
                  ] as Array<{ value: number | 'after_line' | null; label: string }>
                ).map((item) => {
                  const active = sleepTimerOption === item.value;
                  return (
                    <button
                      key={String(item.value)}
                      type="button"
                      onClick={() => handleSelectSleepTimer(item.value)}
                      className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-[#18181B] shadow-xs'
                          : 'text-[#52525B] hover:text-[#18181B]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Voice Settings */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#52525B]">Voice Settings</div>
              <div className="divide-y divide-[#F4EFEA] rounded-2xl border border-[#EDE7DF] overflow-hidden">
                {VOICE_OPTIONS.map((v) => {
                  const selected = prefs.voiceId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ voiceId: v.id })}
                      className={`w-full px-4 py-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                        selected ? 'bg-[#FFF4ED]' : 'bg-white hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <div className="min-w-0 pr-3">
                        <div className="text-sm font-semibold text-[#18181B]">
                          {v.chineseName}{' '}
                          <span className="font-normal text-xs text-[#71717A]">
                            ({v.englishName})
                          </span>
                        </div>
                        <div className="text-xs text-[#71717A] truncate mt-0.5">
                          {v.descriptor}
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#EA580C] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
