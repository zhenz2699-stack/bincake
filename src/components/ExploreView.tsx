import React, { useMemo, useState } from 'react';
import { Check, ChevronRight, Plus, Search, X } from 'lucide-react';
import { BILINGUAL_LIBRARY } from '../data/curriculum';
import {
  BilingualBook,
  DifficultyGroup,
  ExploreChannel,
  TopicTag,
} from '../types/mandarin';
import { EditorialThumb, ProgressRing } from './EditorialIllustrations';

interface ExploreViewProps {
  followedTopics: TopicTag[];
  onToggleFollowTopic: (topic: TopicTag) => void;
  practicedLineIds: Record<string, boolean>;
  onOpenBook: (bookId: string) => void;
}

const CHANNELS: ExploreChannel[] = ['For You', 'Slow Chinese', 'Natural Chinese', 'Exam Prep'];

const SUB_TOPICS: Record<ExploreChannel, string[]> = {
  'For You': ['All', 'Latest', 'Following'],
  'Slow Chinese': ['All', 'Daily Life', 'Food & Café', 'Travel'],
  'Natural Chinese': ['All', 'Culture & People', 'Workplace', 'Daily Life'],
  'Exam Prep': ['All', 'Core', 'HSK', 'AP / IB'],
};

const ALL_TOPICS: TopicTag[] = [
  'Daily Life',
  'Food & Café',
  'Travel',
  'Culture & People',
  'Workplace',
  'Core',
  'HSK',
  'AP / IB',
];

function thumbVariant(book: BilingualBook): 'coffee' | 'story' | 'exam' | 'transit' {
  if (book.topic === 'Food & Café') return 'coffee';
  if (book.topic === 'Travel') return 'transit';
  if (book.channel === 'Exam Prep') return 'exam';
  return 'story';
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  followedTopics,
  onToggleFollowTopic,
  practicedLineIds,
  onOpenBook,
}) => {
  const [channel, setChannel] = useState<ExploreChannel>('For You');
  const [subTopic, setSubTopic] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | DifficultyGroup>('All');
  const [query, setQuery] = useState('');
  const [showManageChannels, setShowManageChannels] = useState(false);

  const handleSelectChannel = (next: ExploreChannel) => {
    setChannel(next);
    setSubTopic('All');
  };

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();

    return BILINGUAL_LIBRARY.filter((book) => {
      if (channel === 'For You') {
        if (subTopic === 'Following' && !followedTopics.includes(book.topic)) {
          return false;
        }
      } else {
        if (book.channel !== channel) return false;
        if (subTopic !== 'All' && book.topic !== subTopic) return false;
      }

      if (levelFilter !== 'All' && book.levelGroup !== levelFilter) {
        return false;
      }

      if (q) {
        const pinyinBlob = book.lines
          .flatMap((l) => l.segments.map((s) => s.pinyin))
          .join(' ')
          .toLowerCase();
        const hanziBlob = book.title + ' ' + book.lines.map((l) => l.hanzi).join(' ');
        const engBlob = (book.englishTitle + ' ' + book.description + ' ' + book.topic).toLowerCase();
        if (!hanziBlob.includes(q) && !engBlob.includes(q) && !pinyinBlob.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [channel, subTopic, levelFilter, query, followedTopics]);

  return (
    <div className="space-y-5">
      {/* Search Bar supporting Chinese, English, or Pinyin */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Chinese, English, or Pinyin (e.g., 咖啡, café, kāfēi)..."
            className="w-full min-h-[46px] rounded-2xl bg-white pl-10 pr-9 py-2.5 text-sm text-[#18181B] placeholder:text-[#A1A1AA] shadow-[0_1px_3px_rgba(24,24,27,0.05)] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-[#71717A] hover:text-[#18181B]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowManageChannels(true)}
          className="min-h-[46px] min-w-[46px] inline-flex items-center justify-center rounded-2xl bg-white text-[#18181B] shadow-[0_1px_3px_rgba(24,24,27,0.05)] hover:bg-[#FFF4ED] hover:text-[#EA580C] transition-colors shrink-0 cursor-pointer"
          aria-label="Follow and manage topics"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Two-level Horizontal Channel Navigation */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CHANNELS.map((ch) => {
            const active = channel === ch;
            return (
              <button
                key={ch}
                type="button"
                onClick={() => handleSelectChannel(ch)}
                className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#18181B] text-white'
                    : 'bg-white text-[#52525B] hover:text-[#18181B] shadow-[0_1px_2px_rgba(24,24,27,0.04)]'
                }`}
              >
                {ch}
                {ch === 'Slow Chinese' ? ' · 0.75×' : ''}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {SUB_TOPICS[channel].map((sub) => {
              const active = subTopic === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSubTopic(sub)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#FFEAD5] text-[#9A3412] font-semibold'
                      : 'text-[#71717A] hover:text-[#18181B]'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFECE6] shrink-0">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  levelFilter === lvl
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results List */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
          <p className="text-sm font-semibold text-[#18181B]">No matching Mandarin units</p>
          <p className="mt-1 text-xs text-[#71717A]">
            Try clearing your search or switching difficulty level.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBooks.map((book) => {
            const done = book.lines.filter((l) => practicedLineIds[l.id]).length;
            const pct = book.lines.length > 0 ? Math.round((done / book.lines.length) * 100) : 0;

            return (
              <button
                key={book.id}
                type="button"
                onClick={() => onOpenBook(book.id)}
                className="text-left rounded-3xl bg-white p-5 shadow-[0_1px_3px_rgba(24,24,27,0.05)] hover:shadow-[0_6px_16px_rgba(24,24,27,0.08)] transition-all flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <EditorialThumb tint={book.accentTint} variant={thumbVariant(book)} />
                  <ProgressRing percent={pct} size={42} />
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] text-[#71717A] font-medium">
                    {book.channel} · {book.topic} · {book.hskLevel}
                  </div>
                  <h3 className="font-hanzi text-lg font-bold text-[#18181B]">{book.title}</h3>
                  <div className="text-sm font-medium text-[#3F3F46]">{book.englishTitle}</div>
                  <p className="text-xs text-[#71717A] leading-relaxed line-clamp-2 pt-0.5">
                    {book.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#F4EFEA] text-xs text-[#52525B]">
                  <span className="font-mono-tabular">
                    {book.kind === 'sentences' ? 'Short Drills' : 'Article'} · {book.estimatedMinutes} min
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-semibold text-[#EA580C]">
                    Open <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Manage Followed Topics Modal */}
      {showManageChannels && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setShowManageChannels(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#18181B]">Follow Topics</h3>
                <p className="text-xs text-[#71717A]">
                  Personalize your “Following” tab and Today Daily Picks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManageChannels(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#71717A] hover:bg-[#FAF8F5]"
                aria-label="Close topic manager"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {ALL_TOPICS.map((topic) => {
                const isFollowed = followedTopics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => onToggleFollowTopic(topic)}
                    className={`min-h-[44px] flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      isFollowed
                        ? 'bg-[#18181B] text-white'
                        : 'bg-[#FAF8F5] text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    <span className="truncate">{topic}</span>
                    {isFollowed ? <Check className="w-3.5 h-3.5 text-[#FB923C] shrink-0" /> : <Plus className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
