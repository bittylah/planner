export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'CHF'
  | 'SEK'
  | 'NOK'
  | 'INR'
  | 'MAD';

export type DateFormatOption = 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
export type TimeFormatOption = '12h' | '24h';
export type WaterUnitOption = 'glasses' | 'ml';
export type ThemeMode = 'light' | 'dark';

export type MoodType =
  | 'happy'
  | 'calm'
  | 'motivated'
  | 'tired'
  | 'stressed'
  | 'sad'
  | 'grateful';

export type RecipeCategory =
  | 'Breakfast'
  | 'Lunch'
  | 'Dinner'
  | 'Snacks'
  | 'Desserts'
  | 'Drinks';

export type MealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

export type BookStatus = 'want' | 'reading' | 'finished' | 'paused';

export interface BaseRecord {
  id: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserAccount extends BaseRecord {
  displayName: string;
  greetingName: string;
  email?: string;
  bio?: string;
  avatarColor?: string;
  currency: CurrencyCode;
  timezone?: string;
  dateFormat?: DateFormatOption;
  timeFormat?: TimeFormatOption;
  weekStartsOn?: 0 | 1;
  waterUnit?: WaterUnitOption;
  waterGoal?: number;
  waterServingMl?: number;
  readingGoalYearly?: number;
  theme: ThemeMode;
  notificationsEnabled?: boolean;
  hiddenWidgets?: string[];
  seeded?: boolean;
}

export type HabitIconKey =
  | 'water'
  | 'workout'
  | 'sleep'
  | 'meditation'
  | 'book'
  | 'focus'
  | 'skincare-am'
  | 'skincare-pm'
  | 'wallet'
  | 'phone'
  | 'steps'
  | 'journal'
  | 'leaf'
  | 'sun'
  | 'tea'
  | 'language';

export interface Habit extends BaseRecord {
  name: string;
  description?: string;
  icon: HabitIconKey;
  color: string;
  category?: string;
  frequency: 'daily' | 'weekly' | 'custom';
  targetType: 'boolean' | 'numeric';
  targetValue: number;
  unit?: string;
  reminderTime?: string;
  startDate?: string;
  endDate?: string;
  archived: boolean;
  sortOrder?: number;
  xpValue?: number;
}

export interface HabitLog extends BaseRecord {
  habitId: string;
  date: string;
  value: number;
  completed: boolean;
  note?: string;
}

export interface WaterLog extends BaseRecord {
  date: string;
  glasses: number;
  ml: number;
  goalGlasses: number;
}

export interface MoodLog extends BaseRecord {
  date: string;
  mood: MoodType;
  energy: number;
  note?: string;
}

export interface Task extends BaseRecord {
  title: string;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  color?: string;
  completed: boolean;
  isTopThree: boolean;
  linkedGoalId?: string;
  notes?: string;
}

export interface PlannerEvent extends BaseRecord {
  title: string;
  description?: string;
  date: string;
  startHour: number;
  durationHours: number;
  category: string;
  color: string;
  allDay: boolean;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  location?: string;
  reminder?: string;
  notes?: string;
}

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface Goal extends BaseRecord {
  title: string;
  subtitle?: string;
  description?: string;
  category: string;
  color: string;
  targetDate?: string;
  startValue: number;
  targetValue: number;
  currentValue: number;
  unit?: string;
  linkedHabitId?: string;
  status: 'active' | 'completed' | 'archived';
  notes?: string;
  milestones: GoalMilestone[];
}

export interface SleepLog extends BaseRecord {
  date: string;
  bedtime: string;
  wakeTime: string;
  hours: number;
  quality: number;
  note?: string;
}

export interface LifeBalanceLog extends BaseRecord {
  date: string;
  body: number;
  mind: number;
  work: number;
  relationships: number;
  growth: number;
}

export interface JournalEntry extends BaseRecord {
  date: string;
  title: string;
  content: string;
  mood: string;
  prompt?: string;
  tags: string[];
}

export type BuiltInNoteCategory =
  | 'Health & Body'
  | 'Work & Study'
  | 'Books & Relationships'
  | 'Growth'
  | 'Ideas'
  | 'Lists';

export type NoteCategory = string;

export type NoteColorKey =
  | 'sage'
  | 'slate'
  | 'terracotta'
  | 'lavender'
  | 'amber'
  | 'stone'
  | 'rose'
  | 'teal';

export interface CustomNoteCategory extends BaseRecord {
  name: string;
  colorKey: NoteColorKey;
}

export interface NoteItem extends BaseRecord {
  title: string;
  content: string;
  category: NoteCategory;
  pinned: boolean;
  updatedAtMs: number;
}

export interface NoteCategoryMeta {
  bgClass: string;
  textClass: string;
  dotColor: string;
  cardTintClass: string;
}

export const NOTE_CATEGORIES: BuiltInNoteCategory[] = [
  'Health & Body',
  'Work & Study',
  'Books & Relationships',
  'Growth',
  'Ideas',
  'Lists',
];

export const NOTE_COLOR_PALETTE: Array<{
  key: NoteColorKey;
  label: string;
  bgClass: string;
  textClass: string;
  dotColor: string;
  cardTintClass: string;
}> = [
  {
    key: 'sage',
    label: 'Sage',
    bgClass: 'bg-[#DCE8D9] dark:bg-[#2B3B2E]',
    textClass: 'text-[#2F5038] dark:text-[#B4D6BC]',
    dotColor: '#5C7B67',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'slate',
    label: 'Slate',
    bgClass: 'bg-[#DCE7F0] dark:bg-[#263542]',
    textClass: 'text-[#2E4A62] dark:text-[#B5D0E6]',
    dotColor: '#5E7F9E',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'terracotta',
    label: 'Clay',
    bgClass: 'bg-[#F1DCD7] dark:bg-[#422F2C]',
    textClass: 'text-[#693E36] dark:text-[#E9C3BB]',
    dotColor: '#A86D61',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'lavender',
    label: 'Iris',
    bgClass: 'bg-[#E6E1F0] dark:bg-[#352F42]',
    textClass: 'text-[#4A3F66] dark:text-[#D0C6E6]',
    dotColor: '#7D6FA3',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'amber',
    label: 'Ochre',
    bgClass: 'bg-[#F5E3D4] dark:bg-[#423326]',
    textClass: 'text-[#66482E] dark:text-[#E8C9AE]',
    dotColor: '#B07B52',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'stone',
    label: 'Taupe',
    bgClass: 'bg-[#EFEAE0] dark:bg-[#36322A]',
    textClass: 'text-[#594C38] dark:text-[#D6C9B5]',
    dotColor: '#8C7B61',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'rose',
    label: 'Rose',
    bgClass: 'bg-[#F2DFE3] dark:bg-[#402D32]',
    textClass: 'text-[#6E3E4B] dark:text-[#E8C3CD]',
    dotColor: '#A96D7C',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
  {
    key: 'teal',
    label: 'Mist',
    bgClass: 'bg-[#D9EAE8] dark:bg-[#263A38]',
    textClass: 'text-[#2D5552] dark:text-[#B1D6D3]',
    dotColor: '#568581',
    cardTintClass: 'bg-[#FFFEFA] dark:bg-[#262420]',
  },
];

export const NOTE_COLOR_MAP: Record<NoteColorKey, NoteCategoryMeta> =
  NOTE_COLOR_PALETTE.reduce(
    (acc, swatch) => {
      acc[swatch.key] = {
        bgClass: swatch.bgClass,
        textClass: swatch.textClass,
        dotColor: swatch.dotColor,
        cardTintClass: swatch.cardTintClass,
      };
      return acc;
    },
    {} as Record<NoteColorKey, NoteCategoryMeta>,
  );

export const NOTE_CATEGORY_META: Record<BuiltInNoteCategory, NoteCategoryMeta> = {
  'Health & Body': NOTE_COLOR_MAP.sage,
  'Work & Study': NOTE_COLOR_MAP.slate,
  'Books & Relationships': NOTE_COLOR_MAP.terracotta,
  Growth: NOTE_COLOR_MAP.lavender,
  Ideas: NOTE_COLOR_MAP.amber,
  Lists: NOTE_COLOR_MAP.stone,
};

export function getNoteCategoryMeta(
  category: string,
  customCategories?: CustomNoteCategory[],
): NoteCategoryMeta {
  if (category in NOTE_CATEGORY_META) {
    return NOTE_CATEGORY_META[category as BuiltInNoteCategory];
  }
  const custom = customCategories?.find(
    (c) => c.name.toLowerCase() === category.toLowerCase(),
  );
  if (custom && custom.colorKey in NOTE_COLOR_MAP) {
    return NOTE_COLOR_MAP[custom.colorKey];
  }
  return NOTE_COLOR_MAP.stone;
}

export function getAllNoteCategories(
  customCategories?: CustomNoteCategory[],
): string[] {
  const seen = new Set<string>(NOTE_CATEGORIES.map((c) => c.toLowerCase()));
  const extra: string[] = [];
  if (customCategories) {
    for (const c of customCategories) {
      const trimmed = c.name.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      extra.push(trimmed);
    }
  }
  return [...NOTE_CATEGORIES, ...extra];
}

export interface FocusSession extends BaseRecord {
  category: string;
  taskName: string;
  durationMinutes: number;
  durationSeconds: number;
  plannedMinutes: number;
  breakMinutes: number;
  startedAtMs: number;
  endedAtMs: number;
  date: string;
  completed: boolean;
}

export interface WeeklyReset extends BaseRecord {
  weekStart: string;
  weekEnd: string;
  weekNumber: number;
  year: number;
  proudOf?: string;
  feltHeavy?: string;
  doDifferently?: string;
  nextPriorities: string[];
  rating?: number;
  closed: boolean;
  closedAtMs?: number;
  lastStep?: number;
}

export const FOCUS_PRESET_CATEGORIES: { name: string; color: string; bgClass: string; textClass: string }[] = [
  { name: 'Work', color: '#5E7F9E', bgClass: 'bg-[#DCE7F0] dark:bg-[#263542]', textClass: 'text-[#2E4A62] dark:text-[#B5D0E6]' },
  { name: 'Gaming', color: '#7D6FA3', bgClass: 'bg-[#E6E1F0] dark:bg-[#352F42]', textClass: 'text-[#4A3F66] dark:text-[#D0C6E6]' },
  { name: 'Reading', color: '#5C7B67', bgClass: 'bg-[#DCE8D9] dark:bg-[#2B3B2E]', textClass: 'text-[#2F5038] dark:text-[#B4D6BC]' },
  { name: 'Study', color: '#B07B52', bgClass: 'bg-[#F5E3D4] dark:bg-[#423326]', textClass: 'text-[#66482E] dark:text-[#E8C9AE]' },
  { name: 'Creative', color: '#A86D61', bgClass: 'bg-[#F1DCD7] dark:bg-[#422F2C]', textClass: 'text-[#693E36] dark:text-[#E9C3BB]' },
  { name: 'Deep Focus', color: '#5A8C84', bgClass: 'bg-[#DAE8E5] dark:bg-[#243734]', textClass: 'text-[#2B524C] dark:text-[#B2D6D0]' },
];

const CUSTOM_FOCUS_COLORS = ['#5E7F9E', '#7D6FA3', '#5C7B67', '#B07B52', '#A86D61', '#5A8C84', '#8C7B61', '#A88E4A'];

export function getFocusCategoryColor(category: string): string {
  const preset = FOCUS_PRESET_CATEGORIES.find(
    (c) => c.name.toLowerCase() === category.trim().toLowerCase()
  );
  if (preset) return preset.color;
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = (hash * 31 + category.charCodeAt(i)) % CUSTOM_FOCUS_COLORS.length;
  }
  return CUSTOM_FOCUS_COLORS[Math.abs(hash) % CUSTOM_FOCUS_COLORS.length];
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  category: string;
}

export interface Recipe extends BaseRecord {
  name: string;
  description?: string;
  category: RecipeCategory;
  coverColor: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories?: number;
  favorite: boolean;
  ingredients: RecipeIngredient[];
  instructions: string[];
  tags: string[];
  notes?: string;
}

export interface MealPlan extends BaseRecord {
  date: string;
  slot: MealSlot;
  recipeId: string;
  recipeName: string;
  note?: string;
}

export interface ShoppingItem extends BaseRecord {
  name: string;
  quantity: string;
  category: string;
  checked: boolean;
  fromRecipeId?: string;
}

export type TransactionType = 'income' | 'expense' | 'transfer';

export interface FinanceAccount extends BaseRecord {
  name: string;
  color?: string;
  notes?: string;
}

export interface Transaction extends BaseRecord {
  description: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  paymentMethod?: string;
  accountId?: string;
  transferToAccountId?: string;
  notes?: string;
}

export interface Budget extends BaseRecord {
  month: string;
  category: string;
  limitAmount: number;
}

export type SavingsGoalStatus = 'saving' | 'ready' | 'achieved';

export interface SavingsGoal extends BaseRecord {
  name: string;
  targetAmount: number;
  currentAmount: number;
  defaultAddAmount?: number;
  status?: SavingsGoalStatus;
  createdDate?: string;
  deadline?: string;
  color: string;
  notes?: string;
}

export type EtsyEntryType = 'sale' | 'refund' | 'return';

export interface EtsyProduct extends BaseRecord {
  name: string;
  category?: string;
  imageUrl?: string;
  notes?: string;
  createdDate?: string;
}

export interface EtsyEntry extends BaseRecord {
  type: EtsyEntryType;
  date: string;
  productId?: string;
  cost?: number;
  profit?: number;
  amount?: number;
  notes?: string;
}

export type VisionItemType = 'photo' | 'quote';

export interface VisionItem extends BaseRecord {
  type: VisionItemType;
  imageUrl?: string;
  caption?: string;
  subtext?: string;
  cardColor?: string;
  tapeColor?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
}

export const VISION_CARD_COLORS = [
  { name: 'Cream', bg: '#FFFEFA', text: '#3F3C35' },
  { name: 'Butter', bg: '#F7EED6', text: '#4A412C' },
  { name: 'Soft Green', bg: '#DCE8D9', text: '#2F4635' },
  { name: 'Dusty Pink', bg: '#F1DCD7', text: '#4E3530' },
  { name: 'Soft Peach', bg: '#F5E3D4', text: '#4E3929' },
  { name: 'Mist Blue', bg: '#DCE7F0', text: '#2E4354' },
  { name: 'Lavender', bg: '#E6E1F0', text: '#3B344D' },
] as const;

export const VISION_TAPE_COLORS = [
  { name: 'Warm Sand', value: 'rgba(218, 205, 180, 0.72)' },
  { name: 'Sage', value: 'rgba(164, 190, 169, 0.65)' },
  { name: 'Blush', value: 'rgba(225, 186, 179, 0.68)' },
  { name: 'Mist', value: 'rgba(176, 198, 214, 0.65)' },
  { name: 'None', value: 'none' },
] as const;

export interface Book extends BaseRecord {
  title: string;
  author: string;
  category?: string;
  coverColor: string;
  spineAccent?: string;
  status: BookStatus;
  currentPage: number;
  totalPages: number;
  rating: number;
  notes?: string;
  startDate?: string;
  completionDate?: string;
  workKey?: string;
  coverUrl?: string;
  description?: string;
  firstPublishYear?: number;
  isbn?: string;
  publisher?: string;
  favorite?: boolean;
}

export const HABIT_PALETTE = [
  { name: 'Muted Blue', bg: '#DCE7F0', darkBg: '#263542', accent: '#6287A8' },
  { name: 'Dusty Pink', bg: '#F1DCD7', darkBg: '#422F2C', accent: '#B87A6D' },
  { name: 'Lavender', bg: '#E6E1F0', darkBg: '#352F42', accent: '#7D6FA3' },
  { name: 'Soft Green', bg: '#DCE8D9', darkBg: '#2B3B2E', accent: '#64856E' },
  { name: 'Soft Peach', bg: '#F5E3D4', darkBg: '#423326', accent: '#B9825A' },
  { name: 'Warm Sand', bg: '#EFEAE0', darkBg: '#36322A', accent: '#8C7B61' },
  { name: 'Mist Teal', bg: '#DAE8E5', darkBg: '#243734', accent: '#5A8C84' },
  { name: 'Butter Cream', bg: '#F4EDD5', darkBg: '#3D3725', accent: '#A88E4A' },
] as const;

export const EVENT_CATEGORIES = [
  'Personal',
  'Work',
  'Health',
  'Family',
  'Shopping',
  'Study',
  'Fitness',
  'Appointments',
] as const;

export const EVENT_COLORS: Record<string, string> = {
  Personal: '#A88868',
  Work: '#5E7287',
  Health: '#6E8F78',
  Family: '#A4717A',
  Shopping: '#8A7356',
  Study: '#7A6F99',
  Fitness: '#B27C62',
  Appointments: '#64878C',
};

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Transportation',
  'Housing',
  'Bills',
  'Health',
  'Entertainment',
  'Education',
  'Personal',
  'Savings',
  'Other',
] as const;

export const INCOME_CATEGORIES = ['Salary', 'Business', 'Freelance', 'Etsy', 'Refund', 'Other'] as const;

export const FINANCE_PAYMENT_METHODS = [
  'Card',
  'Cash',
  'Bank transfer',
  'PayPal',
  'Auto-pay',
  'Other',
] as const;

export const FINANCE_ACCOUNT_COLORS = [
  '#789783',
  '#6287A8',
  '#B87A6D',
  '#9587B8',
  '#C2945B',
  '#5A8C84',
  '#8C7B61',
  '#A4717A',
] as const;

export const ETSY_CATEGORIES = [
  'Digital Downloads',
  'Printables',
  'Templates',
  'Art & Prints',
  'Stickers',
  'Accessories',
  'Home Decor',
  'Other',
] as const;

export const GOAL_CATEGORIES = [
  'Health',
  'Career',
  'Financial',
  'Personal development',
  'Relationships',
  'Education',
  'Lifestyle',
] as const;

export const GROCERY_CATEGORIES = [
  'Produce',
  'Dairy & Eggs',
  'Pantry',
  'Protein',
  'Bakery',
  'Beverages',
  'Other',
] as const;

export const DAILY_QUOTES = [
  { text: 'Small daily rituals quietly shape an extraordinary life.', author: 'Daybloom Journal' },
  { text: 'Adopt the pace of nature: her secret is patience.', author: 'Ralph Waldo Emerson' },
  { text: 'A garden requires patient labor and attention. Plants do not grow merely to satisfy ambitions.', author: 'Liberty Hyde Bailey' },
  { text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { text: 'Rest is not idleness; it is the soil where tomorrow’s energy takes root.', author: 'Daybloom Journal' },
  { text: 'Progress is rarely a leap—it is a gentle, steady tending.', author: 'Daybloom Journal' },
  { text: 'Make space for the things that make you feel quietly alive.', author: 'Daybloom Journal' },
];

export const JOURNAL_PROMPTS = [
  'What small moment brought you quiet joy today?',
  'Which habit felt easiest today, and why did it flow naturally?',
  'What is one thing you can let go of before tomorrow morning?',
  'Who or what are you genuinely grateful for right now?',
  'How is your energy feeling compared to the start of the week?',
  'What would make tomorrow feel calm and meaningful?',
  'Write down one small win worth celebrating today.',
];

export const DASHBOARD_WIDGETS = [
  { id: 'habits', label: 'Daily habits grid' },
  { id: 'water', label: 'Water glass tracker' },
  { id: 'mood', label: 'Daily mood check-in' },
  { id: 'top3', label: 'Top 3 priorities' },
  { id: 'schedule', label: 'Today’s schedule ribbon' },
  { id: 'library', label: 'Library bookshelf' },
  { id: 'sleep', label: 'Sleep summary card' },
  { id: 'orchard', label: 'Bloom orchard & level' },
  { id: 'breathe', label: 'Guided breathing widget' },
  { id: 'balance', label: 'Life balance rings' },
  { id: 'consistency', label: '37-week consistency grid' },
  { id: 'extras', label: 'Meals, spending & quick journal' },
] as const;

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'GBP', label: 'British Pound', symbol: '£' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥' },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF' },
  { code: 'SEK', label: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', label: 'Norwegian Krone', symbol: 'kr' },
  { code: 'INR', label: 'Indian Rupee', symbol: '₹' },
  { code: 'MAD', label: 'Moroccan Dirham', symbol: 'DH' },
];
