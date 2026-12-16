import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Flame, Headphones, Lock, Mic } from 'lucide-react';
import { BILINGUAL_LIBRARY } from '../data/curriculum';
import { BilingualBook, PracticeStats, UserProfile } from '../types/mandarin';
import { EditorialThumb, ProgressRing } from './EditorialIllustrations';

type TodaySubTab = 'today' | 'morning' | 'magazine' | 'daily';

interface TodayViewProps {
  profile: UserProfile;
  stats: PracticeStats;
  activeBookId: string;
  practicedLineIds: Record<string, boolean>;
  listenedBookIds: Record<string, boolean>;
  onOpenBook: (bookId: string) => void;
  onOpenStudyReport: () => void;
}

function getWeekDays() {
  const now = new Date();
  const day = now.getDay(); // 0 Sun .. 6 Sat
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);

  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return labels.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const iso = d.toISOString().slice(0, 10);
    return {
      label,
      dateNum: d.getDate(),
      iso,
      isToday: iso === now.toISOString().slice(0, 10),
    };
  });
}

function thumbVariant(book: BilingualBook): 'coffee' | 'story' | 'exam' | 'transit' {
  if (book.topic === 'Food & Café') return 'coffee';
  if (book.topic === 'Travel') return 'transit';
  if (book.channel === 'Exam Prep') return 'exam';
  return 'story';
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  stats,
  activeBookId,
  practicedLineIds,
  listenedBookIds,
  onOpenBook,
  onOpenStudyReport,
}) => {
  const [subTab, setSubTab] = useState<TodaySubTab>('today');
  const weekDays = useMemo(() => getWeekDays(), []);

  const getBookProgress = (book: BilingualBook) => {
    const done = book.lines.filter((l) => practicedLineIds[l.id]).length;
    const pct = book.lines.length > 0 ? Math.round((done / book.lines.length) * 100) : 0;
    return { done, total: book.lines.length, pct };
  };

  const morningBooks = useMemo(
    () =>
      BILINGUAL_LIBRARY.filter((b) => b.isMorningPick).sort(
        (a, b) => (b.publishedOrder ?? 0) - (a.publishedOrder ?? 0)
      ),
    []
  );

  const latestMorning = morningBooks[0] || BILINGUAL_LIBRARY[0];
  const pastMorningBooks = morningBooks.slice(1);

  const resumeBook =
    BILINGUAL_LIBRARY.find((b) => b.id === activeBookId) || latestMorning;
  const resumeProg = getBookProgress(resumeBook);

  const magazineBooks = useMemo(
    () =>
      BILINGUAL_LIBRARY.filter((b) => b.isMagazine).sort(
        (a, b) => (b.publishedOrder ?? 0) - (a.publishedOrder ?? 0)
      ),
    []
  );

  const dailyPicks = useMemo(() => {
    const scored = BILINGUAL_LIBRARY.map((book) => {
      let score = 0;
      if (book.levelGroup === profile.level) score += 3;
      if (profile.followedTopics.includes(book.topic)) score += 2;
      if (book.isDailyPick) score += 1;
      return { book, score };
    });
    scored.sort(
      (a, b) =>
        b.score - a.score || (b.book.publishedOrder ?? 0) - (a.book.publishedOrder ?? 0)
    );
    return scored.slice(0, 4).map((s) => s.book);
  }, [profile.level, profile.followedTopics]);

  const dailyGoalPct = Math.min(
    100,
    Math.round(
      ((stats.linesShadowed % Math.max(1, profile.dailyGoalLines)) /
        Math.max(1, profile.dailyGoalLines)) *
        100
    )
  );
  const completedDailyGoal =
    stats.linesShadowed > 0 && stats.linesShadowed % profile.dailyGoalLines === 0;

  const subTabs: Array<{ id: TodaySubTab; label: string }> = [
    { id: 'today', label: '今天' },
    { id: 'morning', label: '晨读' },
    { id: 'magazine', label: '外刊' },
    { id: 'daily', label: '每日精选' },
  ];

  return (
    <div className="space-y-5">
      {/* Sticky Top 4-Tab Bar: 今天 · 晨读 · 外刊 · 每日精选 */}
      <div className="sticky top-0 z-30 -mx-4 sm:-mx-6 px-4 sm:px-6 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#EDE7DF]">
        <div
          className="max-w-2xl mx-auto grid grid-cols-4 items-center"
          role="tablist"
          aria-label="Today sections"
        >
          {subTabs.map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`relative min-h-[46px] flex items-center justify-center text-sm transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'font-bold text-[#18181B]'
                    : 'font-medium text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                <span>{t.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-full bg-[#EA580C]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: 今天 (Daily Overview) */}
      {subTab === 'today' && (
        <div className="space-y-6">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-7 rounded-3xl bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex flex-col justify-between gap-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-[#71717A]">
                    Read China. Speak Mandarin.
                  </div>
                  <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
                    Morning, {profile.nickname}
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={onOpenStudyReport}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#FFF4ED] px-3.5 py-2 text-xs font-semibold text-[#C2410C] hover:bg-[#FFEDD5] transition-colors cursor-pointer shrink-0"
                >
                  <Flame className="w-4 h-4 text-[#EA580C]" />
                  <span className="font-mono-tabular">{stats.streakDays}d streak</span>
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {weekDays.map((d) => {
                  const wasActive = stats.weeklyActiveDays.includes(d.iso) || d.isToday;
                  return (
                    <div
                      key={d.iso}
                      className={`rounded-2xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                        d.isToday
                          ? 'bg-[#18181B] text-white'
                          : wasActive
                          ? 'bg-[#FFF4ED] text-[#18181B]'
                          : 'bg-[#FAF8F5] text-[#71717A]'
                      }`}
                    >
                      <span className="text-[10px] font-medium opacity-80">{d.label}</span>
                      <span className="text-xs sm:text-sm font-semibold font-mono-tabular">
                        {d.dateNum}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#FAF8F5] p-3.5 sm:p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ProgressRing
                    percent={completedDailyGoal ? 100 : Math.max(resumeProg.pct, dailyGoalPct)}
                    size={46}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#71717A]">
                      Continue Reading · {resumeBook.hskLevel}
                    </div>
                    <div className="font-hanzi text-sm sm:text-base font-bold text-[#18181B] truncate">
                      {resumeBook.title} ·{' '}
                      <span className="font-sans font-medium text-[#52525B]">
                        {resumeBook.englishTitle}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenBook(resumeBook.id)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-[#FFEAD5] p-5 sm:p-6 flex flex-col justify-between gap-4 relative overflow-hidden">
              <div className="space-y-2 relative z-10">
                <div className="text-xs font-semibold text-[#9A3412]">
                  Morning Challenge · {latestMorning.hskLevel}
                </div>
                <h2 className="text-xl font-bold text-[#18181B] leading-snug text-balance">
                  Shadow 4 Café Phrases with Crisp Tones
                </h2>
                <p className="text-xs sm:text-sm text-[#7C2D12] leading-relaxed">
                  Practice Tone 3 sandhi on “一杯冰美式” and compare your vocal pitch curve line by line.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 relative z-10">
                <button
                  type="button"
                  onClick={() => onOpenBook(latestMorning.id)}
                  className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#18181B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#27272A] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  <Mic className="w-4 h-4 text-[#FB923C]" />
                  <span>Start Morning Shadow</span>
                </button>

                <span className="text-xs font-mono-tabular font-medium text-[#9A3412]">
                  {latestMorning.estimatedMinutes} min
                </span>
              </div>
            </div>
          </section>

          {/* Magazine Preview */}
          <section className="space-y-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#18181B]">外刊 · Magazine</h2>
                <p className="text-xs text-[#71717A]">
                  Long-form Mandarin essays and stories on city life, people, and culture
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('magazine')}
                className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
              >
                全部外刊 →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {magazineBooks.slice(0, 3).map((book) => {
                const prog = getBookProgress(book);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="text-left rounded-3xl bg-white p-5 shadow-[0_1px_3px_rgba(24,24,27,0.05)] hover:shadow-[0_4px_12px_rgba(24,24,27,0.08)] transition-all flex flex-col justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <EditorialThumb tint={book.accentTint} variant={thumbVariant(book)} />
                      <div className="flex items-center gap-2">
                        {!profile.isPlusMember && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EA580C]">
                            <Lock className="w-3 h-3" />
                            会员
                          </span>
                        )}
                        <ProgressRing percent={prog.pct} size={42} />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-medium text-[#71717A]">
                        {book.topic} · {book.hskLevel} · {book.estimatedMinutes} min
                      </div>
                      <h3 className="font-hanzi text-lg font-bold text-[#18181B]">{book.title}</h3>
                      <div className="text-sm font-medium text-[#3F3F46]">{book.englishTitle}</div>
                      <p className="text-xs text-[#71717A] leading-relaxed line-clamp-2 pt-0.5">
                        {book.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#F4EFEA] text-xs font-medium text-[#EA580C]">
                      <span>{book.lines.length} sentences + quiz</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daily Picks Preview */}
          <section className="space-y-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#18181B]">
                  每日精选 · Daily Picks for {profile.level}
                </h2>
                <p className="text-xs text-[#71717A]">
                  Tailored to your reading level and interests ({profile.followedTopics.join(' · ')})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('daily')}
                className="text-xs font-semibold text-[#EA580C] hover:text-[#C2410C] cursor-pointer whitespace-nowrap"
              >
                更多精选 →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {dailyPicks.slice(0, 3).map((book) => {
                const prog = getBookProgress(book);
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="text-left rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] hover:shadow-[0_4px_12px_rgba(24,24,27,0.08)] transition-all flex items-center gap-3.5 cursor-pointer"
                  >
                    <EditorialThumb tint={book.accentTint} variant={thumbVariant(book)} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-[#71717A]">
                        {book.channel} · {book.hskLevel}
                      </div>
                      <div className="font-hanzi text-base font-bold text-[#18181B] truncate">
                        {book.title}
                      </div>
                      <div className="text-xs text-[#52525B] truncate">{book.englishTitle}</div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <BookOpen className="w-4 h-4 text-[#EA580C]" />
                      <span className="text-[11px] font-mono-tabular text-[#71717A]">
                        {prog.pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: 晨读 (Latest Banner Hero + Check-in List) */}
      {subTab === 'morning' && latestMorning && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Latest Morning Read Banner Card */}
          <button
            type="button"
            onClick={() => onOpenBook(latestMorning.id)}
            className="w-full text-left rounded-3xl bg-white shadow-[0_1px_3px_rgba(24,24,27,0.06)] hover:shadow-[0_6px_18px_rgba(24,24,27,0.08)] transition-all overflow-hidden cursor-pointer group"
          >
            {/* Top Banner Image with top-right 已打卡 when listened */}
            <div className="relative aspect-[16/9] w-full bg-[#EFECE6] overflow-hidden">
              {latestMorning.bannerImage ? (
                <img
                  src={latestMorning.bannerImage}
                  alt={latestMorning.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#FFEAD5] to-[#FED7AA]" />
              )}

              {listenedBookIds[latestMorning.id] && (
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg bg-[#EA580C] px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>已打卡</span>
                </span>
              )}
            </div>

            {/* Caption & Copy Below Image, Readers Count on Bottom Right */}
            <div className="p-4 sm:p-5 space-y-2.5">
              <div className="space-y-1">
                <h2 className="font-hanzi text-lg sm:text-xl font-bold text-[#18181B] leading-snug">
                  {latestMorning.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  {latestMorning.englishTitle} · {latestMorning.description}
                </p>
              </div>

              <div className="pt-2 border-t border-[#F4EFEA] flex items-center justify-between text-xs text-[#71717A]">
                <span>{latestMorning.publishedLabel || '今天 08:00'}</span>
                <span className="font-medium text-[#52525B] font-mono-tabular">
                  {latestMorning.readersCount ?? 328}人在读
                </span>
              </div>
            </div>
          </button>

          {/* Previous Morning Read Articles (Newest -> Oldest) */}
          {pastMorningBooks.length > 0 && (
            <div className="rounded-3xl bg-white shadow-[0_1px_3px_rgba(24,24,27,0.05)] divide-y divide-[#F4EFEA] overflow-hidden">
              {pastMorningBooks.map((book) => {
                const hasCheckedIn = !!listenedBookIds[book.id];
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => onOpenBook(book.id)}
                    className="w-full text-left px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-hanzi text-[15px] font-semibold text-[#18181B] truncate">
                        {book.title}
                      </div>
                      <div className="text-xs text-[#71717A] mt-0.5">
                        {book.publishedLabel || '往期晨读'}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {hasCheckedIn ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>已打卡</span>
                        </span>
                      ) : (
                        <span className="text-xs text-[#71717A] font-mono-tabular">
                          {book.checkedInCount ?? 150}人已打卡
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 外刊 (Membership-gated Magazine Feed) */}
      {subTab === 'magazine' && (
        <div className="max-w-2xl mx-auto space-y-4">
          {magazineBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onOpenBook(book.id)}
              className="w-full text-left rounded-3xl bg-white shadow-[0_1px_3px_rgba(24,24,27,0.06)] hover:shadow-[0_6px_18px_rgba(24,24,27,0.08)] transition-all overflow-hidden cursor-pointer group"
            >
              <div className="relative aspect-[16/9] w-full bg-[#EFECE6] overflow-hidden">
                {book.bannerImage ? (
                  <img
                    src={book.bannerImage}
                    alt={book.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#FDE68A] to-[#FDBA74]" />
                )}

                {!profile.isPlusMember && (
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg bg-[#18181B]/80 backdrop-blur-sm px-2.5 py-1 text-xs font-semibold text-white">
                    <Lock className="w-3 h-3 text-[#FB923C]" />
                    <span>会员专享</span>
                  </span>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-2">
                <div className="text-[11px] font-medium text-[#71717A]">
                  {book.hskLevel} · {book.topic} · {book.estimatedMinutes} min
                </div>
                <h2 className="font-hanzi text-lg sm:text-xl font-bold text-[#18181B] leading-snug">
                  {book.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  {book.englishTitle} · {book.description}
                </p>

                <div className="pt-2 border-t border-[#F4EFEA] flex items-center justify-between text-xs text-[#71717A]">
                  <span>{book.publishedLabel || '本周精选'}</span>
                  <span className="font-mono-tabular">
                    {book.readersCount ?? 260}阅读
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* TAB 4: 每日精选 (Curated Editorial Feed) */}
      {subTab === 'daily' && (
        <div className="max-w-2xl mx-auto space-y-4">
          {dailyPicks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onOpenBook(book.id)}
              className="w-full text-left rounded-3xl bg-white shadow-[0_1px_3px_rgba(24,24,27,0.06)] hover:shadow-[0_6px_18px_rgba(24,24,27,0.08)] transition-all overflow-hidden cursor-pointer group"
            >
              <div className="relative aspect-[16/9] w-full bg-[#EFECE6] overflow-hidden">
                {book.bannerImage ? (
                  <img
                    src={book.bannerImage}
                    alt={book.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#FFEAD5] to-[#FED7AA]" />
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-2">
                <div className="text-[11px] font-medium text-[#71717A]">
                  {book.hskLevel} · {book.topic} · {book.channel}
                </div>
                <h2 className="font-hanzi text-lg sm:text-xl font-bold text-[#18181B] leading-snug">
                  {book.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  {book.englishTitle} · {book.description}
                </p>

                <div className="pt-2 border-t border-[#F4EFEA] flex items-center justify-between text-xs text-[#71717A]">
                  <span>{book.publishedLabel || '精选推荐'}</span>
                  <span className="font-mono-tabular">
                    {book.readersCount ?? 241}阅读
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
