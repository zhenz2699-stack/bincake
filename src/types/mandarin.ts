export type ToneNumber = 1 | 2 | 3 | 4 | 5;

export interface WordSegment {
  hanzi: string;
  pinyin: string;
  toneNumbers: ToneNumber[];
  meaning: string;
  literal?: string;
  isPunctuation?: boolean;
}

export interface BilingualLine {
  id: string;
  hanzi: string;
  english: string;
  coachNote?: string;
  segments: WordSegment[];
}

export interface ComprehensionQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type ExploreChannel = 'For You' | 'Slow Chinese' | 'Natural Chinese' | 'Exam Prep';
export type DifficultyGroup = 'Beginner' | 'Intermediate' | 'Advanced';
export type TopicTag =
  | 'Daily Life'
  | 'Food & Café'
  | 'Travel'
  | 'Culture & People'
  | 'Workplace'
  | 'Core'
  | 'HSK'
  | 'AP / IB';

export interface BilingualBook {
  id: string;
  kind: 'sentences' | 'passage';
  channel: 'Slow Chinese' | 'Natural Chinese' | 'Exam Prep';
  topic: TopicTag;
  levelGroup: DifficultyGroup;
  hskLevel: 'HSK 1' | 'HSK 2' | 'HSK 3' | 'HSK 4' | 'HSK 5';
  estimatedMinutes: number;
  title: string;
  englishTitle: string;
  description: string;
  accentTint: 'apricot' | 'butter' | 'sky' | 'sage';
  isMorningPick?: boolean;
  isMagazine?: boolean;
  isDailyPick?: boolean;
  publishedLabel?: string;
  publishedOrder?: number;
  readersCount?: number;
  checkedInCount?: number;
  bannerImage?: string;
  lines: BilingualLine[];
  quiz?: ComprehensionQuiz;
}

export type BilingualDisplayMode = 'bilingual' | 'chinese' | 'pinyin';
export type ReaderFontSize = 'sm' | 'md' | 'lg';
export type PlaybackMode = 'sequential' | 'single_loop' | 'article_loop';

export interface VoiceOption {
  id: string;
  chineseName: string;
  englishName: string;
  geminiVoice: 'Kore' | 'Charon' | 'Zephyr' | 'Puck' | 'Fenrir';
  tier: 'free' | 'plus';
  descriptor: string;
}

export interface ReaderPreferences {
  displayMode: BilingualDisplayMode;
  fontSize: ReaderFontSize;
  speed: number;
  shadowGapMs: number;
  playbackMode: PlaybackMode;
  voiceId: string;
}

export interface WordAssessment {
  hanzi: string;
  expectedPinyin: string;
  status: 'accurate' | 'tone_drift' | 'sound_drift';
  note: string;
}

export interface PronunciationAssessment {
  score?: number;
  heardText: string;
  toneAccuracy: 'Strong' | 'Developing' | 'Needs Focus';
  summaryFeedback: string;
  coachingTip: string;
  wordFeedback: WordAssessment[];
}

export interface SavedVocabItem {
  id: string;
  hanzi: string;
  pinyin: string;
  toneNumbers: ToneNumber[];
  meaning: string;
  literal?: string;
  exampleHanzi: string;
  exampleEnglish: string;
  savedAt: number;
  reviewCount: number;
}

export interface MissedWordItem {
  id: string;
  hanzi: string;
  expectedPinyin: string;
  issueType: 'tone_drift' | 'sound_drift';
  note: string;
  sentenceHanzi: string;
  recordedAt: number;
}

export interface SavedRecordingItem {
  id: string;
  bookId: string;
  bookTitle: string;
  lineHanzi: string;
  lineEnglish: string;
  toneAccuracy?: string;
  createdAt: number;
  sharedToCircle: boolean;
  audioDataUrl?: string;
}

export interface ReadingCirclePost {
  id: string;
  authorName: string;
  authorLevel: DifficultyGroup;
  bookTitle: string;
  lineHanzi: string;
  lineEnglish: string;
  likes: number;
  likedByMe: boolean;
  timeAgo: string;
  audioDataUrl?: string;
}

export interface UserProfile {
  nickname: string;
  level: DifficultyGroup;
  followedTopics: TopicTag[];
  dailyGoalLines: number;
  reminderEnabled: boolean;
  reminderTime: string;
  isPlusMember: boolean;
  inviteCode: string;
  redeemedInvite: boolean;
}

export interface PracticeStats {
  linesShadowed: number;
  booksCompleted: number;
  streakDays: number;
  studyMinutes: number;
  lastPracticeDate: string;
  weeklyActiveDays: string[];
}
