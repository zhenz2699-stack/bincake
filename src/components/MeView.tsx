import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  Check,
  Crown,
  Edit3,
  Heart,
  Mic,
  Play,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { BILINGUAL_LIBRARY, VOICE_OPTIONS } from '../data/curriculum';
import {
  DifficultyGroup,
  MissedWordItem,
  PracticeStats,
  ReadingCirclePost,
  ReaderPreferences,
  SavedRecordingItem,
  SavedVocabItem,
  TopicTag,
  UserProfile,
} from '../types/mandarin';
import { playMandarinAudio } from '../utils/audioEngine';
import { VocabDeck } from './VocabDeck';

interface MeViewProps {
  profile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  prefs: ReaderPreferences;
  onUpdatePrefs: (patch: Partial<ReaderPreferences>) => void;
  stats: PracticeStats;
  vocab: SavedVocabItem[];
  onRemoveVocab: (id: string) => void;
  onMarkReviewed: (id: string) => void;
  missedWords: MissedWordItem[];
  onClearMissedWord: (id: string) => void;
  bookmarkedBookIds: string[];
  onOpenBook: (bookId: string) => void;
  recordings: SavedRecordingItem[];
  onDeleteRecording: (id: string) => void;
  circlePosts: ReadingCirclePost[];
  onToggleLikeCircle: (id: string) => void;
  showReportModal: boolean;
  onSetShowReportModal: (v: boolean) => void;
}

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

export const MeView: React.FC<MeViewProps> = ({
  profile,
  onUpdateProfile,
  prefs,
  onUpdatePrefs,
  stats,
  vocab,
  onRemoveVocab,
  onMarkReviewed,
  missedWords,
  onClearMissedWord,
  bookmarkedBookIds,
  onOpenBook,
  recordings,
  onDeleteRecording,
  circlePosts,
  onToggleLikeCircle,
  showReportModal,
  onSetShowReportModal,
}) => {
  const [section, setSection] = useState<'review' | 'library' | 'settings'>('review');
  const [reviewSub, setReviewSub] = useState<'vocab' | 'missed'>('vocab');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.nickname);
  const [showPlusModal, setShowPlusModal] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const handleSaveNickname = () => {
    const clean = draftName.trim();
    if (clean) onUpdateProfile({ nickname: clean });
    setEditingName(false);
  };

  const activeVoice =
    VOICE_OPTIONS.find((v) => v.id === prefs.voiceId) || VOICE_OPTIONS[0];

  const handlePlayAudioUrlOrTts = async (id: string, text: string, audioDataUrl?: string) => {
    setPlayingId(id);
    if (audioDataUrl) {
      const audio = new Audio(audioDataUrl);
      audio.onended = () => setPlayingId(null);
      audio.onerror = () => setPlayingId(null);
      await audio.play().catch(() => setPlayingId(null));
      return;
    }
    await playMandarinAudio({
      text,
      rate: 0.9,
      voiceName: activeVoice.geminiVoice,
      onEnd: () => setPlayingId(null),
      onError: () => setPlayingId(null),
    });
  };

  const handleRedeemInvite = () => {
    const code = inviteInput.trim().toUpperCase();
    if (!code || code.length < 4) {
      setInviteMsg('Enter a valid friend invite code (at least 4 characters).');
      return;
    }
    if (code === profile.inviteCode) {
      setInviteMsg('You cannot redeem your own invite code.');
      return;
    }
    if (profile.redeemedInvite) {
      setInviteMsg('Each account can redeem one friend invite code.');
      return;
    }
    onUpdateProfile({ redeemedInvite: true, isPlusMember: true });
    setInviteMsg('Invite redeemed — 3 days of Momo Plus preview unlocked.');
  };

  const bookmarkedBooks = BILINGUAL_LIBRARY.filter((b) => bookmarkedBookIds.includes(b.id));

  return (
    <div className="space-y-6">
      {/* Profile Header + VIP Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 rounded-3xl bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-[#18181B] text-white flex items-center justify-center text-lg font-bold shrink-0">
                {profile.nickname.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      maxLength={24}
                      className="rounded-xl bg-[#FAF8F5] px-2.5 py-1 text-sm font-bold text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#EA580C]/40"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNickname}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-[#18181B] text-white"
                      aria-label="Save nickname"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-lg font-bold text-[#18181B] truncate">
                      {profile.nickname}
                    </h1>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftName(profile.nickname);
                        setEditingName(true);
                      }}
                      className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#71717A] hover:text-[#18181B] cursor-pointer"
                      aria-label="Edit nickname"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <div className="text-xs text-[#71717A] mt-0.5">
                  {profile.level} · {profile.isPlusMember ? 'Momo Plus' : 'Free Plan'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSetShowReportModal(true)}
              className="rounded-2xl bg-[#FAF8F5] px-4 py-2.5 text-right hover:bg-[#FFF4ED] transition-colors cursor-pointer shrink-0"
            >
              <div className="text-lg font-bold text-[#18181B] font-mono-tabular">
                {stats.streakDays} days
              </div>
              <div className="text-[11px] font-medium text-[#EA580C] inline-flex items-center gap-1">
                <BarChart3 className="w-3 h-3" />
                <span>Study Report</span>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#F4EFEA] text-center sm:text-left">
            <div>
              <div className="text-xl font-bold text-[#18181B] font-mono-tabular">
                {stats.linesShadowed}
              </div>
              <div className="text-[11px] text-[#71717A]">Lines shadowed</div>
            </div>
            <div>
              <div className="text-xl font-bold text-[#18181B] font-mono-tabular">
                {vocab.length}
              </div>
              <div className="text-[11px] text-[#71717A]">Saved words</div>
            </div>
            <div>
              <div className="text-xl font-bold text-[#18181B] font-mono-tabular">
                {stats.studyMinutes}m
              </div>
              <div className="text-[11px] text-[#71717A]">Study time</div>
            </div>
          </div>
        </div>

        {/* VIP / Momo Plus Card */}
        <div className="lg:col-span-5 rounded-3xl bg-[#18181B] text-white p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FB923C]">
              <Crown className="w-4 h-4" />
              <span>{profile.isPlusMember ? 'Momo Plus Active' : 'VIP · Momo Plus'}</span>
            </div>
            <h2 className="text-lg font-bold leading-snug">
              Join Plus, read daily, let volume become fluency.
            </h2>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Unlimited article translations, unlimited AI pronunciation checks, and 6 extra narrator voices.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowPlusModal(true)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{profile.isPlusMember ? 'Manage Plan' : 'View Momo Plus'}</span>
            </button>
            <span className="text-xs text-[#A1A1AA] font-mono-tabular">$6.99/mo · $49.99/yr</span>
          </div>
        </div>
      </section>

      {/* Me Section Switcher: Review · My Library · Settings */}
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#EFECE6]">
        {(
          [
            { id: 'review', label: 'Review' },
            { id: 'library', label: 'My Library' },
            { id: 'settings', label: 'Settings' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              section === tab.id
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#52525B] hover:text-[#18181B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SECTION 1: REVIEW (Vocab Flashcards + Missed/Drifted Words) */}
      {section === 'review' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReviewSub('vocab')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                reviewSub === 'vocab'
                  ? 'bg-[#FFEAD5] text-[#9A3412]'
                  : 'bg-white text-[#52525B]'
              }`}
            >
              Saved Words & Flashcards ({vocab.length})
            </button>
            <button
              type="button"
              onClick={() => setReviewSub('missed')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                reviewSub === 'missed'
                  ? 'bg-[#FFEAD5] text-[#9A3412]'
                  : 'bg-white text-[#52525B]'
              }`}
            >
              Tone Focus / Missed ({missedWords.length})
            </button>
          </div>

          {reviewSub === 'vocab' ? (
            <VocabDeck
              vocab={vocab}
              stats={{
                linesShadowed: stats.linesShadowed,
                booksCompleted: stats.booksCompleted,
                streakDays: stats.streakDays,
                lastPracticeDate: stats.lastPracticeDate,
              }}
              onRemoveVocab={onRemoveVocab}
              onMarkReviewed={onMarkReviewed}
              voiceName={activeVoice.geminiVoice}
            />
          ) : missedWords.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
              <AlertTriangle className="w-6 h-6 text-[#A1A1AA] mx-auto" />
              <p className="mt-2.5 text-sm font-semibold text-[#18181B]">No missed tones logged yet</p>
              <p className="mt-1 text-xs text-[#71717A]">
                When AI Tone Check spots a tone or sound drift during shadowing, it automatically saves here for targeted review.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {missedWords.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-hanzi text-xl font-bold text-[#18181B]">
                        {item.hanzi}
                      </span>
                      <span className="text-xs font-semibold text-[#EA580C]">
                        {item.expectedPinyin}
                      </span>
                      <span className="text-[11px] text-[#71717A]">
                        · {item.issueType === 'tone_drift' ? 'Tone drift' : 'Consonant/Vowel'}
                      </span>
                    </div>
                    <p className="text-xs text-[#52525B]">{item.note}</p>
                    <div className="font-hanzi text-xs text-[#71717A] pt-1">
                      From: {item.sentenceHanzi}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePlayAudioUrlOrTts(item.id, item.hanzi)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#FAF8F5] text-[#18181B] hover:bg-[#EFECE6]"
                      aria-label="Hear word"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearMissedWord(item.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#71717A] hover:text-[#059669]"
                      aria-label="Mark mastered"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: MY LIBRARY (Bookmarks, My Recordings, Reading Circle) */}
      {section === 'library' && (
        <div className="space-y-6">
          {/* Bookmarked Articles */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
              <Bookmark className="w-4 h-4 text-[#EA580C]" />
              <span>Bookmarked Units ({bookmarkedBooks.length})</span>
            </div>
            {bookmarkedBooks.length === 0 ? (
              <div className="rounded-2xl bg-white p-5 text-xs text-[#71717A] shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
                Tap the bookmark icon inside the Reader to save your favorite units here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bookmarkedBooks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onOpenBook(b.id)}
                    className="text-left rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] hover:shadow-md transition-all cursor-pointer"
                  >
                    <div className="text-[11px] text-[#71717A]">
                      {b.channel} · {b.hskLevel}
                    </div>
                    <div className="font-hanzi text-base font-bold text-[#18181B] mt-0.5">
                      {b.title}
                    </div>
                    <div className="text-xs text-[#52525B]">{b.englishTitle}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* My Recordings */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
              <Mic className="w-4 h-4 text-[#EA580C]" />
              <span>My Recordings ({recordings.length})</span>
            </div>
            {recordings.length === 0 ? (
              <div className="rounded-2xl bg-white p-5 text-xs text-[#71717A] shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
                Record any line in the Reader and tap “Save to My Recordings” to keep your voice progress.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recordings.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-[#71717A]">
                        {rec.bookTitle} {rec.toneAccuracy ? `· ${rec.toneAccuracy}` : ''}
                      </div>
                      <div className="font-hanzi text-sm font-semibold text-[#18181B] truncate">
                        {rec.lineHanzi}
                      </div>
                      <div className="text-xs text-[#71717A] truncate">{rec.lineEnglish}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handlePlayAudioUrlOrTts(rec.id, rec.lineHanzi, rec.audioDataUrl)
                        }
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl ${
                          playingId === rec.id
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-[#FAF8F5] text-[#18181B]'
                        }`}
                        aria-label="Play recording"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecording(rec.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#71717A] hover:text-[#DC2626]"
                        aria-label="Delete recording"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reading Circle Community */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
              <Users className="w-4 h-4 text-[#EA580C]" />
              <span>Reading Circle</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {circlePosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-[#71717A]">
                      <span className="font-semibold text-[#18181B]">
                        {post.authorName} · {post.authorLevel}
                      </span>
                      <span>{post.timeAgo}</span>
                    </div>
                    <div className="text-[11px] text-[#EA580C] font-hanzi">{post.bookTitle}</div>
                    <div className="font-hanzi text-sm font-medium text-[#18181B]">
                      {post.lineHanzi}
                    </div>
                    <div className="text-xs text-[#71717A]">{post.lineEnglish}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F4EFEA]">
                    <button
                      type="button"
                      onClick={() =>
                        handlePlayAudioUrlOrTts(post.id, post.lineHanzi, post.audioDataUrl)
                      }
                      className={`inline-flex items-center gap-1.5 text-xs font-medium min-h-[36px] px-2.5 rounded-xl cursor-pointer ${
                        playingId === post.id
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-[#FAF8F5] text-[#18181B]'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{playingId === post.id ? 'Playing' : 'Listen'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleLikeCircle(post.id)}
                      className={`inline-flex items-center gap-1 text-xs font-mono-tabular min-h-[36px] px-2.5 rounded-xl cursor-pointer ${
                        post.likedByMe ? 'text-[#EA580C] font-semibold' : 'text-[#71717A]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-[#EA580C]' : ''}`} />
                      <span>{post.likes}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SETTINGS */}
      {section === 'settings' && (
        <div className="rounded-3xl bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(24,24,27,0.05)] space-y-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#18181B]">
            <Settings className="w-4 h-4 text-[#EA580C]" />
            <span>Learning & Audio Preferences</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#52525B]">Current Mandarin Level</div>
              <div className="grid grid-cols-3 gap-2">
                {(['Beginner', 'Intermediate', 'Advanced'] as DifficultyGroup[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateProfile({ level: lvl })}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      profile.level === lvl
                        ? 'bg-[#18181B] text-white'
                        : 'bg-[#FAF8F5] text-[#52525B] hover:text-[#18181B]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#52525B]">Default Narrator Voice</div>
              <select
                value={prefs.voiceId}
                onChange={(e) => onUpdatePrefs({ voiceId: e.target.value })}
                className="w-full min-h-[42px] rounded-xl bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#18181B]"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.chineseName} ({v.englishName}) — {v.descriptor}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#52525B]">Daily Shadowing Goal</div>
              <div className="grid grid-cols-3 gap-2">
                {[3, 5, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onUpdateProfile({ dailyGoalLines: num })}
                    className={`min-h-[42px] rounded-xl text-xs font-mono-tabular font-semibold cursor-pointer ${
                      profile.dailyGoalLines === num
                        ? 'bg-[#18181B] text-white'
                        : 'bg-[#FAF8F5] text-[#52525B]'
                    }`}
                  >
                    {num} lines / day
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#52525B]">Daily Study Reminder</div>
              <div className="flex items-center justify-between rounded-xl bg-[#FAF8F5] px-3.5 py-2.5">
                <span className="text-xs text-[#18181B]">
                  Remind me daily at <strong>{profile.reminderTime}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({ reminderEnabled: !profile.reminderEnabled })
                  }
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    profile.reminderEnabled
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-white text-[#52525B]'
                  }`}
                >
                  {profile.reminderEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#F4EFEA]">
            <div className="text-xs font-semibold text-[#52525B]">
              Followed Interests (drives Today Daily Picks)
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_TOPICS.map((topic) => {
                const active = profile.followedTopics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? profile.followedTopics.filter((t) => t !== topic)
                        : [...profile.followedTopics, topic];
                      onUpdateProfile({ followedTopics: next });
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-[#FFEAD5] text-[#9A3412] font-semibold'
                        : 'bg-[#FAF8F5] text-[#52525B]'
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Study Report Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => onSetShowReportModal(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#18181B]">Study Report</h3>
              <button
                type="button"
                onClick={() => onSetShowReportModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#71717A] hover:bg-[#FAF8F5]"
                aria-label="Close study report"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#FAF8F5] p-4">
                <div className="text-2xl font-bold font-mono-tabular text-[#EA580C]">
                  {stats.streakDays}d
                </div>
                <div className="text-xs text-[#52525B] mt-0.5">Active study streak</div>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] p-4">
                <div className="text-2xl font-bold font-mono-tabular text-[#18181B]">
                  {stats.studyMinutes} min
                </div>
                <div className="text-xs text-[#52525B] mt-0.5">Listening & speaking</div>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] p-4">
                <div className="text-2xl font-bold font-mono-tabular text-[#18181B]">
                  {stats.linesShadowed}
                </div>
                <div className="text-xs text-[#52525B] mt-0.5">Lines shadowed aloud</div>
              </div>
              <div className="rounded-2xl bg-[#FAF8F5] p-4">
                <div className="text-2xl font-bold font-mono-tabular text-[#18181B]">
                  {vocab.filter((v) => v.reviewCount > 0).length}/{vocab.length}
                </div>
                <div className="text-xs text-[#52525B] mt-0.5">Words reviewed</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Momo Plus Modal */}
      {showPlusModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-4"
          onClick={() => setShowPlusModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#EA580C]">Momo Plus</div>
                <h3 className="text-lg font-bold text-[#18181B]">
                  Join Plus, read daily, let volume become fluency.
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPlusModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#71717A] hover:bg-[#FAF8F5]"
                aria-label="Close Momo Plus"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] p-4 space-y-2 text-xs">
              <div className="grid grid-cols-3 font-semibold text-[#18181B] pb-2 border-b border-[#EDE7DF]">
                <span>Feature</span>
                <span>Free</span>
                <span className="text-[#EA580C]">Momo Plus</span>
              </div>
              {[
                ['Chinese text & audio', 'Unlimited', 'Unlimited'],
                ['Short-passage English', '5 units', 'All included'],
                ['Long-article English', '1 / day', 'Unlimited'],
                ['AI tone checks', '1 / day', 'Unlimited'],
                ['Narrator voices', '2 voices', '8 voices'],
              ].map(([feat, freeVal, plusVal]) => (
                <div key={feat} className="grid grid-cols-3 py-1.5 text-[#52525B]">
                  <span className="text-[#18181B] font-medium">{feat}</span>
                  <span>{freeVal}</span>
                  <span className="font-semibold text-[#18181B]">{plusVal}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#EDE7DF] p-3.5">
                <div className="text-xs font-medium text-[#71717A]">Monthly</div>
                <div className="text-lg font-bold font-mono-tabular text-[#18181B] mt-0.5">
                  $6.99 / mo
                </div>
              </div>
              <div className="rounded-2xl border-2 border-[#EA580C] bg-[#FFF4ED] p-3.5">
                <div className="text-xs font-semibold text-[#C2410C]">Annual · Save 52%</div>
                <div className="text-lg font-bold font-mono-tabular text-[#18181B] mt-0.5">
                  $49.99 / yr
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onUpdateProfile({ isPlusMember: !profile.isPlusMember });
              }}
              className="w-full min-h-[46px] rounded-2xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] cursor-pointer"
            >
              {profile.isPlusMember
                ? 'Active: 7-Day Free Trial (No Card Required)'
                : 'Start 7-Day Free Trial (No Card Required)'}
            </button>

            <div className="pt-2 border-t border-[#F4EFEA] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#52525B]">Your invite code (+3 days each):</span>
                <span className="font-mono-tabular font-bold text-[#18181B]">
                  {profile.inviteCode}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="Redeem friend’s invite code"
                  className="flex-1 min-h-[40px] rounded-xl bg-[#FAF8F5] px-3 text-xs text-[#18181B]"
                />
                <button
                  type="button"
                  onClick={handleRedeemInvite}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#18181B] text-white text-xs font-semibold cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {inviteMsg && <p className="text-[11px] text-[#059669]">{inviteMsg}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
