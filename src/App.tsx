import { useEffect, useState } from 'react';
import { BookOpen, Compass, Globe, Lock, Sun, User, X } from 'lucide-react';
import { BILINGUAL_LIBRARY, INITIAL_CIRCLE_POSTS, VOICE_OPTIONS } from './data/curriculum';
import { BilingualReaderStudio } from './components/BilingualReaderStudio';
import { ExploreView } from './components/ExploreView';
import { MeView } from './components/MeView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { TodayView } from './components/TodayView';
import {
  BilingualBook,
  MissedWordItem,
  PracticeStats,
  ReadingCirclePost,
  ReaderPreferences,
  SavedRecordingItem,
  SavedVocabItem,
  TopicTag,
  UserProfile,
  WordSegment,
} from './types/mandarin';
import { stopAllAudio } from './utils/audioEngine';

type AppTab = 'today' | 'explore' | 'me';

const KEYS = {
  PROFILE: 'momo_profile_v1',
  PREFS: 'momo_prefs_v1',
  STATS: 'momo_stats_v1',
  PRACTICED: 'momo_practiced_v1',
  LISTENED_BOOKS: 'momo_listened_books_v1',
  VOCAB: 'momo_vocab_v1',
  MISSED: 'momo_missed_v1',
  BOOKMARKS: 'momo_bookmarks_v1',
  RECORDINGS: 'momo_recordings_v1',
  CIRCLE: 'momo_circle_v1',
  ACTIVE_BOOK: 'momo_active_book_v1',
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_PROFILE: UserProfile = {
  nickname: 'Alex',
  level: 'Beginner',
  followedTopics: ['Daily Life', 'Food & Café', 'Culture & People'],
  dailyGoalLines: 5,
  reminderEnabled: true,
  reminderTime: '08:30',
  isPlusMember: false,
  inviteCode: 'MOMO88',
  redeemedInvite: false,
};

const DEFAULT_PREFS: ReaderPreferences = {
  displayMode: 'bilingual',
  fontSize: 'md',
  speed: 0.9,
  shadowGapMs: 1500,
  playbackMode: 'sequential',
  voiceId: 'long-anlang',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

function loadArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [readerOpen, setReaderOpen] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [paywallBookId, setPaywallBookId] = useState<string | null>(null);

  const [activeBookId, setActiveBookId] = useState<string>(() => {
    try {
      return localStorage.getItem(KEYS.ACTIVE_BOOK) || BILINGUAL_LIBRARY[0].id;
    } catch {
      return BILINGUAL_LIBRARY[0].id;
    }
  });

  const [profile, setProfile] = useState<UserProfile>(() =>
    loadJson(KEYS.PROFILE, DEFAULT_PROFILE)
  );
  const [prefs, setPrefs] = useState<ReaderPreferences>(() => {
    const loaded = loadJson(KEYS.PREFS, DEFAULT_PREFS);
    const validMode =
      loaded.displayMode === 'bilingual' ||
      loaded.displayMode === 'chinese' ||
      loaded.displayMode === 'pinyin'
        ? loaded.displayMode
        : 'bilingual';
    const validVoice = VOICE_OPTIONS.some((v) => v.id === loaded.voiceId)
      ? loaded.voiceId
      : DEFAULT_PREFS.voiceId;
    return {
      displayMode: validMode,
      fontSize: loaded.fontSize || DEFAULT_PREFS.fontSize,
      speed: loaded.speed || DEFAULT_PREFS.speed,
      shadowGapMs: loaded.shadowGapMs || DEFAULT_PREFS.shadowGapMs,
      playbackMode: loaded.playbackMode || DEFAULT_PREFS.playbackMode,
      voiceId: validVoice,
    };
  });
  const [practicedLineIds, setPracticedLineIds] = useState<Record<string, boolean>>(() =>
    loadJson(KEYS.PRACTICED, {})
  );
  const [listenedBookIds, setListenedBookIds] = useState<Record<string, boolean>>(() =>
    loadJson(KEYS.LISTENED_BOOKS, {})
  );
  const [savedVocab, setSavedVocab] = useState<SavedVocabItem[]>(() =>
    loadArray(KEYS.VOCAB, [])
  );
  const [missedWords, setMissedWords] = useState<MissedWordItem[]>(() =>
    loadArray(KEYS.MISSED, [])
  );
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() =>
    loadArray(KEYS.BOOKMARKS, ['book-roastery'])
  );
  const [recordings, setRecordings] = useState<SavedRecordingItem[]>(() =>
    loadArray(KEYS.RECORDINGS, [])
  );
  const [circlePosts, setCirclePosts] = useState<ReadingCirclePost[]>(() =>
    loadArray(KEYS.CIRCLE, INITIAL_CIRCLE_POSTS)
  );

  const [stats, setStats] = useState<PracticeStats>(() =>
    loadJson(KEYS.STATS, {
      linesShadowed: 0,
      booksCompleted: 0,
      streakDays: 1,
      studyMinutes: 6,
      lastPracticeDate: todayKey(),
      weeklyActiveDays: [todayKey()],
    })
  );

  useEffect(() => {
    try {
      localStorage.setItem(KEYS.ACTIVE_BOOK, activeBookId);
      localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
      localStorage.setItem(KEYS.PREFS, JSON.stringify(prefs));
      localStorage.setItem(KEYS.PRACTICED, JSON.stringify(practicedLineIds));
      localStorage.setItem(KEYS.LISTENED_BOOKS, JSON.stringify(listenedBookIds));
      localStorage.setItem(KEYS.VOCAB, JSON.stringify(savedVocab));
      localStorage.setItem(KEYS.MISSED, JSON.stringify(missedWords));
      localStorage.setItem(KEYS.BOOKMARKS, JSON.stringify(bookmarkedIds));
      localStorage.setItem(KEYS.RECORDINGS, JSON.stringify(recordings));
      localStorage.setItem(KEYS.CIRCLE, JSON.stringify(circlePosts));
      localStorage.setItem(KEYS.STATS, JSON.stringify(stats));
    } catch {
      // ignore storage quota errors
    }
  }, [
    activeBookId,
    profile,
    prefs,
    practicedLineIds,
    listenedBookIds,
    savedVocab,
    missedWords,
    bookmarkedIds,
    recordings,
    circlePosts,
    stats,
  ]);

  const activeBook =
    BILINGUAL_LIBRARY.find((b) => b.id === activeBookId) || BILINGUAL_LIBRARY[0];

  const handleTabChange = (nextTab: AppTab) => {
    stopAllAudio();
    setReaderOpen(false);
    setActiveTab(nextTab);
  };

  const openBookDirectly = (bookId: string) => {
    stopAllAudio();
    setActiveBookId(bookId);
    const chosen = BILINGUAL_LIBRARY.find((b) => b.id === bookId);
    if (chosen?.channel === 'Slow Chinese' && prefs.speed > 0.85) {
      setPrefs((prev) => ({ ...prev, speed: 0.75 }));
    }
    setReaderOpen(true);
  };

  const handleOpenBook = (bookId: string) => {
    const chosen = BILINGUAL_LIBRARY.find((b) => b.id === bookId);
    if (chosen?.isMagazine && !profile.isPlusMember) {
      setPaywallBookId(bookId);
      return;
    }
    openBookDirectly(bookId);
  };

  const handleActivateMembership = () => {
    setProfile((prev) => ({ ...prev, isPlusMember: true }));
    const pendingBookId = paywallBookId;
    setPaywallBookId(null);
    if (pendingBookId) {
      openBookDirectly(pendingBookId);
    }
  };

  const handleMarkBookListened = (bookId: string) => {
    setListenedBookIds((prev) => (prev[bookId] ? prev : { ...prev, [bookId]: true }));
  };

  const handleMarkLinePracticed = (lineId: string, book: BilingualBook) => {
    const nextMap = { ...practicedLineIds, [lineId]: true };
    const wasDone = !!practicedLineIds[lineId];
    setPracticedLineIds(nextMap);

    const prevComplete = book.lines.every((l) => practicedLineIds[l.id]);
    const nextComplete = book.lines.every((l) => nextMap[l.id]);

    setStats((prev) => {
      const today = todayKey();
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const streakDays =
        prev.lastPracticeDate === today
          ? prev.streakDays
          : prev.lastPracticeDate === yesterday
          ? prev.streakDays + 1
          : 1;
      const weeklyActiveDays = prev.weeklyActiveDays.includes(today)
        ? prev.weeklyActiveDays
        : [...prev.weeklyActiveDays.slice(-6), today];

      return {
        linesShadowed: wasDone ? prev.linesShadowed : prev.linesShadowed + 1,
        booksCompleted:
          !prevComplete && nextComplete ? prev.booksCompleted + 1 : prev.booksCompleted,
        streakDays,
        studyMinutes: prev.studyMinutes + 1,
        lastPracticeDate: today,
        weeklyActiveDays,
      };
    });
  };

  const handleToggleSaveWord = (
    word: WordSegment,
    exampleHanzi: string,
    exampleEnglish: string
  ) => {
    setSavedVocab((prev) => {
      const exists = prev.find((item) => item.hanzi === word.hanzi);
      if (exists) return prev.filter((item) => item.hanzi !== word.hanzi);
      const next: SavedVocabItem = {
        id: `${word.hanzi}-${Date.now()}`,
        hanzi: word.hanzi,
        pinyin: word.pinyin,
        toneNumbers: word.toneNumbers,
        meaning: word.meaning,
        literal: word.literal,
        exampleHanzi,
        exampleEnglish,
        savedAt: Date.now(),
        reviewCount: 0,
      };
      return [next, ...prev];
    });
  };

  const handleToggleFollowTopic = (topic: TopicTag) => {
    setProfile((prev) => {
      const exists = prev.followedTopics.includes(topic);
      return {
        ...prev,
        followedTopics: exists
          ? prev.followedTopics.filter((t) => t !== topic)
          : [...prev.followedTopics, topic],
      };
    });
  };

  const handleSaveRecording = (rec: SavedRecordingItem) => {
    setRecordings((prev) => [rec, ...prev]);
    if (rec.sharedToCircle) {
      const circleItem: ReadingCirclePost = {
        id: `circle-${Date.now()}`,
        authorName: profile.nickname,
        authorLevel: profile.level,
        bookTitle: rec.bookTitle,
        lineHanzi: rec.lineHanzi,
        lineEnglish: rec.lineEnglish,
        likes: 1,
        likedByMe: true,
        timeAgo: 'Just now',
        audioDataUrl: rec.audioDataUrl,
      };
      setCirclePosts((prev) => [circleItem, ...prev]);
    }
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Sun }> = [
    { id: 'today', label: 'Today', icon: Sun },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'me', label: 'Me', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#18181B]">
      <OfflineIndicator />

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pb-24 ${
          readerOpen || activeTab === 'today' ? 'pt-0' : 'pt-4'
        }`}
      >
        {readerOpen ? (
          <BilingualReaderStudio
            book={activeBook}
            prefs={prefs}
            onUpdatePrefs={(patch) => setPrefs((prev) => ({ ...prev, ...patch }))}
            practicedLineIds={practicedLineIds}
            onMarkLinePracticed={handleMarkLinePracticed}
            savedVocab={savedVocab}
            onToggleSaveWord={handleToggleSaveWord}
            isBookmarked={bookmarkedIds.includes(activeBook.id)}
            onToggleBookmark={(id) =>
              setBookmarkedIds((prev) =>
                prev.includes(id) ? prev.filter((b) => b !== id) : [id, ...prev]
              )
            }
            onRecordMissedWords={(items) =>
              setMissedWords((prev) => [...items, ...prev].slice(0, 40))
            }
            onSaveRecording={handleSaveRecording}
            onMarkBookListened={handleMarkBookListened}
            userNickname={profile.nickname}
            onBack={() => setReaderOpen(false)}
          />
        ) : (
          <>
            {activeTab === 'today' && (
              <TodayView
                profile={profile}
                stats={stats}
                activeBookId={activeBook.id}
                practicedLineIds={practicedLineIds}
                listenedBookIds={listenedBookIds}
                onOpenBook={handleOpenBook}
                onOpenStudyReport={() => {
                  setActiveTab('me');
                  setShowReportModal(true);
                }}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreView
                followedTopics={profile.followedTopics}
                onToggleFollowTopic={handleToggleFollowTopic}
                practicedLineIds={practicedLineIds}
                onOpenBook={handleOpenBook}
              />
            )}

            {activeTab === 'me' && (
              <MeView
                profile={profile}
                onUpdateProfile={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
                prefs={prefs}
                onUpdatePrefs={(patch) => setPrefs((prev) => ({ ...prev, ...patch }))}
                stats={stats}
                vocab={savedVocab}
                onRemoveVocab={(id) =>
                  setSavedVocab((prev) => prev.filter((item) => item.id !== id))
                }
                onMarkReviewed={(id) =>
                  setSavedVocab((prev) =>
                    prev.map((item) =>
                      item.id === id ? { ...item, reviewCount: item.reviewCount + 1 } : item
                    )
                  )
                }
                missedWords={missedWords}
                onClearMissedWord={(id) =>
                  setMissedWords((prev) => prev.filter((item) => item.id !== id))
                }
                bookmarkedBookIds={bookmarkedIds}
                onOpenBook={handleOpenBook}
                recordings={recordings}
                onDeleteRecording={(id) =>
                  setRecordings((prev) => prev.filter((r) => r.id !== id))
                }
                circlePosts={circlePosts}
                onToggleLikeCircle={(id) =>
                  setCirclePosts((prev) =>
                    prev.map((post) =>
                      post.id === id
                        ? {
                            ...post,
                            likedByMe: !post.likedByMe,
                            likes: post.likedByMe ? post.likes - 1 : post.likes + 1,
                          }
                        : post
                    )
                  )
                }
                showReportModal={showReportModal}
                onSetShowReportModal={setShowReportModal}
              />
            )}
          </>
        )}
      </main>

      {/* Fixed Bottom Thumb-Zone Navigation (Today · Explore · Me) — hidden inside articles */}
      {!readerOpen && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#EDE7DF]"
          aria-label="Primary navigation"
        >
          <div className="grid grid-cols-3 items-center h-16 pb-safe max-w-lg mx-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  className={`min-h-[44px] flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    active ? 'text-[#EA580C]' : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.8} />
                  <span className="text-[11px] font-semibold tracking-tight mt-0.5 whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Magazine Membership Paywall Modal */}
      {paywallBookId && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setPaywallBookId(null)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl px-6 pt-6 pb-8 space-y-6 relative"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="开通会员解锁外刊"
          >
            <button
              type="button"
              onClick={() => setPaywallBookId(null)}
              className="absolute top-4 right-4 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full bg-[#F4F4F5] text-[#52525B] hover:text-[#18181B] cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center space-y-2.5 pt-2">
              <div className="w-12 h-12 rounded-full bg-[#FEE2E2] flex items-center justify-center text-[#DC2626]">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold text-[#18181B]">解锁本篇及未来一年外刊精读</h2>
              <p className="text-xs text-[#71717A]">加入会员，坚持阅读，量变引起质变</p>
            </div>

            <div className="space-y-4 px-1">
              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#FFF4ED] flex items-center justify-center text-[#EA580C] shrink-0 mt-0.5">
                  <Globe className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-[#18181B]">拓宽视野</div>
                  <p className="text-xs text-[#71717A] leading-relaxed">
                    发现全球热点，洞悉时代脉搏，读懂真实鲜活的中文深度长文。
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-xl bg-[#FFF4ED] flex items-center justify-center text-[#EA580C] shrink-0 mt-0.5">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-[#18181B]">精选外刊双语精读</div>
                  <p className="text-xs text-[#71717A] leading-relaxed">
                    逐句原生双语伴读、原声点播跟读与 AI 声调评测，每周持续更新。
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#F4EFEA] text-center">
              <div className="text-sm font-bold text-[#DC2626]">
                <span className="text-xl">¥128</span>/年{' '}
                <span className="text-xs font-medium text-[#71717A] ml-1">每天仅需 0.35 元</span>
              </div>

              <button
                type="button"
                onClick={handleActivateMembership}
                className="w-full min-h-[48px] rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-sm font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                立即开通会员
              </button>

              <p className="text-[11px] text-[#A1A1AA]">开通后即可畅读全部外刊精读内容</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
