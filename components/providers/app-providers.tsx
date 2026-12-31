'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { sfx } from '@/lib/sound-engine';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { buildSeedPayloads } from '@/lib/seed-data';
import { findWaterHabit, getEffectiveWaterGoal, safeId, todayKey } from '@/lib/format';
import type {
  Book,
  Budget,
  CustomNoteCategory,
  EtsyEntry,
  EtsyProduct,
  FinanceAccount,
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  LifeBalanceLog,
  MealPlan,
  MoodLog,
  NoteColorKey,
  NoteItem,
  PlannerEvent,
  Recipe,
  SavingsGoal,
  ShoppingItem,
  SleepLog,
  Task,
  Transaction,
  UserAccount,
  VisionItem,
  WaterLog,
  WeeklyReset,
} from '@/lib/types';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface DaybloomContextValue {
  user: User | null;
  authReady: boolean;
  dataReady: boolean;
  busy: boolean;
  dataError: string | null;
  account: UserAccount | null;
  habits: Habit[];
  habitLogs: HabitLog[];
  waterLogs: WaterLog[];
  moodLogs: MoodLog[];
  tasks: Task[];
  events: PlannerEvent[];
  goals: Goal[];
  sleepLogs: SleepLog[];
  lifeBalanceLogs: LifeBalanceLog[];
  journalEntries: JournalEntry[];
  notes: NoteItem[];
  customNoteCategories: CustomNoteCategory[];
  focusSessions: FocusSession[];
  weeklyResets: WeeklyReset[];
  recipes: Recipe[];
  mealPlans: MealPlan[];
  shoppingItems: ShoppingItem[];
  financeAccounts: FinanceAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  etsyProducts: EtsyProduct[];
  etsyEntries: EtsyEntry[];
  visionItems: VisionItem[];
  books: Book[];
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshAll: () => Promise<void>;
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  updateAccount: (patch: Partial<Omit<UserAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  saveHabit: (habit: Omit<Habit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteHabit: (id: string) => Promise<void>;
  upsertHabitLog: (habitId: string, date: string, value: number, completed: boolean, note?: string) => Promise<void>;
  upsertWaterLog: (date: string, glasses: number, goalGlasses?: number) => Promise<void>;
  upsertMoodLog: (date: string, mood: MoodLog['mood'], energy: number, note?: string) => Promise<void>;
  saveTask: (task: Omit<Task, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  rescheduleTasksToDate: (taskIds: string[], targetDate: string) => Promise<void>;
  saveEvent: (event: Omit<PlannerEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteEvent: (id: string) => Promise<void>;
  saveGoal: (goal: Omit<Goal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteGoal: (id: string) => Promise<void>;
  upsertSleepLog: (date: string, payload: { bedtime: string; wakeTime: string; hours: number; quality: number; note?: string }) => Promise<void>;
  upsertLifeBalance: (date: string, payload: Omit<LifeBalanceLog, 'id' | 'ownerId' | 'date' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  saveJournalEntry: (entry: Omit<JournalEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteJournalEntry: (id: string) => Promise<void>;
  saveNote: (note: Omit<NoteItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string, silent?: boolean) => Promise<string>;
  deleteNote: (id: string) => Promise<void>;
  saveCustomNoteCategory: (payload: { name: string; colorKey: NoteColorKey }, id?: string) => Promise<string>;
  deleteCustomNoteCategory: (id: string) => Promise<void>;
  saveFocusSession: (session: Omit<FocusSession, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteFocusSession: (id: string) => Promise<void>;
  saveWeeklyReset: (reset: Omit<WeeklyReset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, silent?: boolean) => Promise<string>;
  saveRecipe: (recipe: Omit<Recipe, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteRecipe: (id: string) => Promise<void>;
  saveMealPlan: (plan: Omit<MealPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteMealPlan: (id: string) => Promise<void>;
  saveShoppingItem: (item: Omit<ShoppingItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteShoppingItem: (id: string) => Promise<void>;
  saveFinanceAccount: (acc: Omit<FinanceAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteFinanceAccount: (id: string) => Promise<void>;
  saveTransaction: (tx: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteTransaction: (id: string) => Promise<void>;
  saveBudget: (budget: Omit<Budget, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteBudget: (id: string) => Promise<void>;
  saveSavingsGoal: (goal: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteSavingsGoal: (id: string) => Promise<void>;
  saveEtsyProduct: (product: Omit<EtsyProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteEtsyProduct: (id: string) => Promise<void>;
  saveEtsyEntry: (entry: Omit<EtsyEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteEtsyEntry: (id: string) => Promise<void>;
  saveVisionItem: (item: Omit<VisionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string, silent?: boolean) => Promise<string>;
  deleteVisionItem: (id: string) => Promise<void>;
  saveBook: (book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => Promise<string>;
  deleteBook: (id: string) => Promise<void>;
  seedDemoData: () => Promise<void>;
  resetAllData: () => Promise<void>;
}

const DaybloomContext = createContext<DaybloomContextValue | null>(null);

export function useDaybloom(): DaybloomContextValue {
  const ctx = useContext(DaybloomContext);
  if (!ctx) {
    throw new Error('useDaybloom must be used within AppProviders');
  }
  return ctx;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Something went wrong.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-cream p-6">
          <div className="daybloom-card max-w-md w-full p-8 text-center">
            <h1 className="font-editorial text-2xl text-ink mb-2">Something paused unexpectedly</h1>
            <p className="text-sm text-ink-muted mb-6">
              Please refresh the page to continue tending your Daybloom journal.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-[#789783] text-white text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Reload Daybloom
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataReady, setDataReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [lifeBalanceLogs, setLifeBalanceLogs] = useState<LifeBalanceLog[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [customNoteCategories, setCustomNoteCategories] = useState<CustomNoteCategory[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [weeklyResets, setWeeklyResets] = useState<WeeklyReset[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [mealPlans, setMealPlans] = useState<MealPlan[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [financeAccounts, setFinanceAccounts] = useState<FinanceAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [etsyProducts, setEtsyProducts] = useState<EtsyProduct[]>([]);
  const [etsyEntries, setEtsyEntries] = useState<EtsyEntry[]>([]);
  const [visionItems, setVisionItems] = useState<VisionItem[]>([]);
  const [books, setBooks] = useState<Book[]>([]);

  const toastTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = safeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    toastTimerRef.current[id] = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      delete toastTimerRef.current[id];
    }, 3200);
  }, []);

  // Sync light/dark theme class to <html>
  useEffect(() => {
    const theme = account?.theme || 'light';
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [account?.theme]);

  const fetchCollection = useCallback(
    async <T extends { id: string }>(uid: string, name: string, maxDocs: number): Promise<T[]> => {
      const path = `users/${uid}/${name}`;
      try {
        const q = query(collection(db, path), where('ownerId', '==', uid), limit(maxDocs));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
    []
  );

  const loadAllForUser = useCallback(
    async (currentUser: User) => {
      const uid = currentUser.uid;
      setDataError(null);
      try {
        const accountRef = doc(db, `users/${uid}/private`, 'account');
        let accData: UserAccount | null = null;
        try {
          const accSnap = await getDoc(accountRef);
          if (accSnap.exists()) {
            accData = { id: accSnap.id, ...(accSnap.data() as Omit<UserAccount, 'id'>) };
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}/private/account`);
        }

        if (!accData) {
          const firstName = (currentUser.displayName || 'Friend').split(' ')[0].slice(0, 60);
          const freshAccount: Omit<UserAccount, 'id' | 'createdAt' | 'updatedAt'> = {
            ownerId: uid,
            displayName: (currentUser.displayName || 'Daybloom Member').slice(0, 100),
            greetingName: firstName || 'Friend',
            email: (currentUser.email || '').slice(0, 200),
            bio: '',
            avatarColor: '#789783',
            currency: 'USD',
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            dateFormat: 'MMM d, yyyy',
            timeFormat: '12h',
            weekStartsOn: 1,
            waterUnit: 'glasses',
            waterGoal: 8,
            waterServingMl: 250,
            readingGoalYearly: 24,
            theme: 'light',
            notificationsEnabled: false,
            hiddenWidgets: [],
            seeded: false,
          };
          try {
            await setDoc(accountRef, {
              ...freshAccount,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            accData = { id: 'account', ...freshAccount };
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${uid}/private/account`);
          }
        }

        setAccount(accData);

        const [
          hList,
          hlList,
          wlList,
          mlList,
          tList,
          eList,
          gList,
          slList,
          lbList,
          jList,
          nList,
          ncList,
          fsList,
          wrList,
          rList,
          mpList,
          siList,
          faList,
          txList,
          bList,
          sgList,
          epList,
          eeList,
          viList,
          bkList,
        ] = await Promise.all([
          fetchCollection<Habit>(uid, 'habits', 80),
          fetchCollection<HabitLog>(uid, 'habitLogs', 400),
          fetchCollection<WaterLog>(uid, 'waterLogs', 90),
          fetchCollection<MoodLog>(uid, 'moodLogs', 90),
          fetchCollection<Task>(uid, 'tasks', 200),
          fetchCollection<PlannerEvent>(uid, 'events', 200),
          fetchCollection<Goal>(uid, 'goals', 80),
          fetchCollection<SleepLog>(uid, 'sleepLogs', 90),
          fetchCollection<LifeBalanceLog>(uid, 'lifeBalance', 60),
          fetchCollection<JournalEntry>(uid, 'journalEntries', 150),
          fetchCollection<NoteItem>(uid, 'notes', 200),
          fetchCollection<CustomNoteCategory>(uid, 'noteCategories', 100),
          fetchCollection<FocusSession>(uid, 'focusSessions', 300),
          fetchCollection<WeeklyReset>(uid, 'weeklyResets', 104),
          fetchCollection<Recipe>(uid, 'recipes', 120),
          fetchCollection<MealPlan>(uid, 'mealPlans', 120),
          fetchCollection<ShoppingItem>(uid, 'shoppingItems', 150),
          fetchCollection<FinanceAccount>(uid, 'financeAccounts', 100),
          fetchCollection<Transaction>(uid, 'transactions', 500),
          fetchCollection<Budget>(uid, 'budgets', 120),
          fetchCollection<SavingsGoal>(uid, 'savingsGoals', 80),
          fetchCollection<EtsyProduct>(uid, 'etsyProducts', 200),
          fetchCollection<EtsyEntry>(uid, 'etsyEntries', 500),
          fetchCollection<VisionItem>(uid, 'visionItems', 120),
          fetchCollection<Book>(uid, 'books', 150),
        ]);

        setHabits(hList.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)));
        setHabitLogs(hlList);
        setWaterLogs(wlList);
        setMoodLogs(mlList);
        setTasks(tList);
        setEvents(eList);
        setGoals(gList);
        setSleepLogs(slList.sort((a, b) => b.date.localeCompare(a.date)));
        setLifeBalanceLogs(lbList.sort((a, b) => b.date.localeCompare(a.date)));
        setJournalEntries(jList.sort((a, b) => b.date.localeCompare(a.date)));
        setNotes(nList.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)));
        setCustomNoteCategories(ncList.sort((a, b) => a.name.localeCompare(b.name)));
        setFocusSessions(fsList.sort((a, b) => (b.endedAtMs ?? 0) - (a.endedAtMs ?? 0)));
        setWeeklyResets(wrList.sort((a, b) => b.weekStart.localeCompare(a.weekStart)));
        setRecipes(rList);
        setMealPlans(mpList);
        setShoppingItems(siList);
        setFinanceAccounts(faList.sort((a, b) => a.name.localeCompare(b.name)));
        setTransactions(txList.sort((a, b) => b.date.localeCompare(a.date)));
        setBudgets(bList);
        setSavingsGoals(sgList);
        setEtsyProducts(epList.sort((a, b) => a.name.localeCompare(b.name)));
        setEtsyEntries(eeList.sort((a, b) => b.date.localeCompare(a.date)));
        setVisionItems(viList.sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)));
        setBooks(bkList);
        setDataReady(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load your workspace.';
        setDataError(msg);
        setDataReady(true);
      }
    },
    [fetchCollection]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setDataReady(false);
        void loadAllForUser(nextUser);
      } else {
        setAccount(null);
        setHabits([]);
        setHabitLogs([]);
        setWaterLogs([]);
        setMoodLogs([]);
        setTasks([]);
        setEvents([]);
        setGoals([]);
        setSleepLogs([]);
        setLifeBalanceLogs([]);
        setJournalEntries([]);
        setNotes([]);
        setCustomNoteCategories([]);
        setFocusSessions([]);
        setWeeklyResets([]);
        setRecipes([]);
        setMealPlans([]);
        setShoppingItems([]);
        setFinanceAccounts([]);
        setTransactions([]);
        setBudgets([]);
        setSavingsGoals([]);
        setEtsyProducts([]);
        setEtsyEntries([]);
        setVisionItems([]);
        setBooks([]);
        setDataReady(true);
      }
    });
    return unsubscribe;
  }, [loadAllForUser]);

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Welcome back to Daybloom', 'success');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      notify('Sign-in was interrupted. Please try again.', 'error');
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    notify('Signed out gently', 'info');
  }, [notify]);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    await loadAllForUser(user);
  }, [user, loadAllForUser]);

  const requireUid = useCallback((): string => {
    if (!user?.uid) throw new Error('Please sign in first.');
    return user.uid;
  }, [user]);

  const updateAccount = useCallback(
    async (patch: Partial<Omit<UserAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      const uid = requireUid();
      const path = `users/${uid}/private/account`;
      try {
        await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
        setAccount((prev) => (prev ? { ...prev, ...patch } : prev));
        // Keep the active Drink water habit target aligned if waterGoal changes in Settings
        if (typeof patch.waterGoal === 'number' && patch.waterGoal > 0) {
          const waterHabit = findWaterHabit(habits);
          if (waterHabit && waterHabit.targetType === 'numeric' && waterHabit.targetValue !== patch.waterGoal) {
            await updateDoc(doc(db, `users/${uid}/habits/${waterHabit.id}`), {
              targetValue: patch.waterGoal,
              updatedAt: serverTimestamp(),
            });
            setHabits((prev) =>
              prev.map((h) =>
                h.id === waterHabit.id ? { ...h, targetValue: patch.waterGoal as number } : h
              )
            );
          }
        }
      } catch (err) {
        notify('Could not save settings.', 'error');
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid, notify, habits]
  );

  // Generic helper for owner-scoped collection upsert/delete
  const upsertDocItem = useCallback(
    async <T extends { id: string }>(
      colName: string,
      payload: Record<string, unknown>,
      id: string | undefined,
      existsInState: boolean,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      prefix: string
    ): Promise<string> => {
      const uid = requireUid();
      const docId = id || safeId(prefix);
      const path = `users/${uid}/${colName}/${docId}`;
      const ref = doc(db, path);
      // Strip undefined keys so Firestore never rejects payloads
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(payload)) {
        if (v !== undefined) clean[k] = v;
      }

      if (existsInState) {
        try {
          await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
          setter((prev) =>
            prev.map((item) => (item.id === docId ? ({ ...item, ...clean } as T) : item))
          );
        } catch (err) {
          notify('Could not update item.', 'error');
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const record = { ...clean, ownerId: uid };
        try {
          await setDoc(ref, {
            ...record,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setter((prev) => [{ id: docId, ...record } as unknown as T, ...prev]);
        } catch (err) {
          notify('Could not save item.', 'error');
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      return docId;
    },
    [requireUid, notify]
  );

  const removeDocItem = useCallback(
    async <T extends { id: string }>(
      colName: string,
      id: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/${colName}/${id}`;
      try {
        await deleteDoc(doc(db, path));
        setter((prev) => prev.filter((item) => item.id !== id));
      } catch (err) {
        notify('Could not delete item.', 'error');
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid, notify]
  );

  const saveHabit = useCallback(
    async (habit: Omit<Habit, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && habits.some((h) => h.id === id));
      const res = await upsertDocItem<Habit>('habits', habit as Record<string, unknown>, id, exists, setHabits, 'h');
      // Keep account.waterGoal synced when updating the Drink water habit target
      const isWater = !habit.archived && (habit.icon === 'water' || habit.name.trim().toLowerCase() === 'drink water');
      if (isWater && habit.targetType === 'numeric' && habit.targetValue > 0 && habit.targetValue !== account?.waterGoal) {
        try {
          const uid = requireUid();
          await updateDoc(doc(db, `users/${uid}/private/account`), {
            waterGoal: habit.targetValue,
            updatedAt: serverTimestamp(),
          });
          setAccount((prev) => (prev ? { ...prev, waterGoal: habit.targetValue } : prev));
        } catch {
          // non-fatal sync fallback
        }
      }
      notify(exists ? 'Habit updated' : 'New habit planted');
      return res;
    },
    [habits, account?.waterGoal, requireUid, upsertDocItem, notify]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      await removeDocItem<Habit>('habits', id, setHabits);
      notify('Habit removed', 'info');
    },
    [removeDocItem, notify]
  );

  const syncLinkedGoals = useCallback(
    async (habitId: string, completed: boolean, wasCompleted: boolean) => {
      const delta = completed && !wasCompleted ? 1 : !completed && wasCompleted ? -1 : 0;
      if (delta === 0) return;
      const linked = goals.filter((g) => g.linkedHabitId === habitId && g.status === 'active');
      for (const g of linked) {
        const nextVal = Math.max(0, g.currentValue + delta);
        const nextStatus = nextVal >= g.targetValue ? 'completed' : 'active';
        await upsertDocItem<Goal>(
          'goals',
          { currentValue: nextVal, status: nextStatus },
          g.id,
          true,
          setGoals,
          'g'
        );
      }
    },
    [goals, upsertDocItem]
  );

  const upsertHabitLog = useCallback(
    async (habitId: string, date: string, value: number, completed: boolean, note?: string) => {
      const waterHabit = findWaterHabit(habits);
      const id = `${habitId}_${date}`;
      const existing = habitLogs.find((l) => l.id === id);

      if (waterHabit && habitId === waterHabit.id) {
        const goal = getEffectiveWaterGoal(waterHabit, account?.waterGoal);
        const servingMl = account?.waterServingMl ?? 250;
        const safeGlasses = Math.max(
          0,
          Math.min(50, waterHabit.targetType === 'numeric' ? Math.round(value) : completed ? goal : 0)
        );
        const effectiveCompleted =
          waterHabit.targetType === 'numeric' ? safeGlasses >= goal : completed;
        const ml = Math.round(safeGlasses * servingMl);
        const existingWater = waterLogs.find((w) => w.id === date);

        const hlPayload = existing
          ? { value: safeGlasses, completed: effectiveCompleted, ...(note !== undefined ? { note } : {}) }
          : { habitId, date, value: safeGlasses, completed: effectiveCompleted, ...(note !== undefined ? { note } : {}) };
        const wlPayload = existingWater
          ? { glasses: safeGlasses, ml, goalGlasses: goal }
          : { date, glasses: safeGlasses, ml, goalGlasses: goal };

        const wasDone = existingWater ? existingWater.glasses >= goal : Boolean(existing?.completed);

        await Promise.all([
          upsertDocItem<HabitLog>('habitLogs', hlPayload, id, Boolean(existing), setHabitLogs, 'hl'),
          upsertDocItem<WaterLog>('waterLogs', wlPayload, date, Boolean(existingWater), setWaterLogs, 'wl'),
        ]);
        await syncLinkedGoals(habitId, effectiveCompleted, wasDone);
        return;
      }

      const payload = existing
        ? { value, completed, ...(note !== undefined ? { note } : {}) }
        : { habitId, date, value, completed, ...(note !== undefined ? { note } : {}) };
      await upsertDocItem<HabitLog>('habitLogs', payload, id, Boolean(existing), setHabitLogs, 'hl');
      await syncLinkedGoals(habitId, completed, Boolean(existing?.completed));
    },
    [habits, habitLogs, waterLogs, account?.waterGoal, account?.waterServingMl, upsertDocItem, syncLinkedGoals]
  );

  const upsertWaterLog = useCallback(
    async (date: string, glasses: number, goalGlasses?: number) => {
      const waterHabit = findWaterHabit(habits);
      const goal = getEffectiveWaterGoal(waterHabit, goalGlasses ?? account?.waterGoal);
      const servingMl = account?.waterServingMl ?? 250;
      const safeGlasses = Math.max(0, Math.min(50, Math.round(glasses)));
      const ml = Math.round(safeGlasses * servingMl);
      const existing = waterLogs.find((w) => w.id === date);
      const payload = existing
        ? { glasses: safeGlasses, ml, goalGlasses: goal }
        : { date, glasses: safeGlasses, ml, goalGlasses: goal };

      if (waterHabit) {
        const hlId = `${waterHabit.id}_${date}`;
        const hlExisting = habitLogs.find((l) => l.id === hlId);
        const isDone = safeGlasses >= goal;
        const wasDone = existing ? existing.glasses >= goal : Boolean(hlExisting?.completed);
        const hlPayload = hlExisting
          ? { value: safeGlasses, completed: isDone }
          : { habitId: waterHabit.id, date, value: safeGlasses, completed: isDone };

        await Promise.all([
          upsertDocItem<WaterLog>('waterLogs', payload, date, Boolean(existing), setWaterLogs, 'wl'),
          upsertDocItem<HabitLog>('habitLogs', hlPayload, hlId, Boolean(hlExisting), setHabitLogs, 'hl'),
        ]);
        await syncLinkedGoals(waterHabit.id, isDone, wasDone);
        return;
      }

      await upsertDocItem<WaterLog>('waterLogs', payload, date, Boolean(existing), setWaterLogs, 'wl');
    },
    [account?.waterGoal, account?.waterServingMl, waterLogs, habits, habitLogs, upsertDocItem, syncLinkedGoals]
  );

  const upsertMoodLog = useCallback(
    async (date: string, mood: MoodLog['mood'], energy: number, note?: string) => {
      const existing = moodLogs.find((m) => m.id === date);
      const payload = existing
        ? { mood, energy, note: note ?? '' }
        : { date, mood, energy, note: note ?? '' };
      await upsertDocItem<MoodLog>('moodLogs', payload, date, Boolean(existing), setMoodLogs, 'ml');
      notify('Mood check-in saved');
    },
    [moodLogs, upsertDocItem, notify]
  );

  const saveTask = useCallback(
    async (task: Omit<Task, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && tasks.some((t) => t.id === id));
      if (!exists) sfx.taskAdd();
      const res = await upsertDocItem<Task>('tasks', task as Record<string, unknown>, id, exists, setTasks, 't');
      notify(exists ? 'Task updated' : 'Task added');
      return res;
    },
    [tasks, upsertDocItem, notify]
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const existing = tasks.find((t) => t.id === id);
      if (!existing) return;
      if (!existing.completed) {
        sfx.taskComplete();
      } else {
        sfx.microTick(0.84);
      }
      await upsertDocItem<Task>('tasks', { completed: !existing.completed }, id, true, setTasks, 't');
    },
    [tasks, upsertDocItem]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      sfx.microTick(0.76);
      await removeDocItem<Task>('tasks', id, setTasks);
      notify('Task removed', 'info');
    },
    [removeDocItem, notify]
  );

  const rescheduleTasksToDate = useCallback(
    async (taskIds: string[], targetDate: string) => {
      const uniqueIds = Array.from(new Set(taskIds)).filter(Boolean);
      if (uniqueIds.length === 0) return;
      sfx.taskReschedule();
      const uid = requireUid();
      const idSet = new Set(uniqueIds);
      const path = `users/${uid}/tasks`;
      try {
        for (let i = 0; i < uniqueIds.length; i += 450) {
          const chunk = uniqueIds.slice(i, i + 450);
          const batch = writeBatch(db);
          for (const id of chunk) {
            batch.update(doc(db, path, id), {
              date: targetDate,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
        setTasks((prev) =>
          prev.map((t) => (idSet.has(t.id) ? { ...t, date: targetDate } : t))
        );
        const isToday = targetDate === todayKey();
        const label = uniqueIds.length === 1 ? '1 task' : `${uniqueIds.length} tasks`;
        notify(isToday ? `Moved ${label} to today` : `Moved ${label} to ${targetDate}`);
      } catch (err) {
        notify('Could not reschedule tasks.', 'error');
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid, notify]
  );

  const saveEvent = useCallback(
    async (ev: Omit<PlannerEvent, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && events.some((e) => e.id === id));
      const res = await upsertDocItem<PlannerEvent>('events', ev as Record<string, unknown>, id, exists, setEvents, 'e');
      notify(exists ? 'Event updated' : 'Event scheduled');
      return res;
    },
    [events, upsertDocItem, notify]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      await removeDocItem<PlannerEvent>('events', id, setEvents);
      notify('Event deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveGoal = useCallback(
    async (goal: Omit<Goal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && goals.some((g) => g.id === id));
      const res = await upsertDocItem<Goal>('goals', goal as Record<string, unknown>, id, exists, setGoals, 'g');
      notify(exists ? 'Goal updated' : 'Goal created');
      return res;
    },
    [goals, upsertDocItem, notify]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      await removeDocItem<Goal>('goals', id, setGoals);
      notify('Goal deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const upsertSleepLog = useCallback(
    async (
      date: string,
      payload: { bedtime: string; wakeTime: string; hours: number; quality: number; note?: string }
    ) => {
      const existing = sleepLogs.find((s) => s.id === date);
      const clean = existing ? payload : { date, ...payload };
      await upsertDocItem<SleepLog>('sleepLogs', clean, date, Boolean(existing), setSleepLogs, 'sl');
      notify('Sleep logged');
    },
    [sleepLogs, upsertDocItem, notify]
  );

  const upsertLifeBalance = useCallback(
    async (
      date: string,
      payload: Omit<LifeBalanceLog, 'id' | 'ownerId' | 'date' | 'createdAt' | 'updatedAt'>
    ) => {
      const existing = lifeBalanceLogs.find((l) => l.id === date);
      const clean = existing ? payload : { date, ...payload };
      await upsertDocItem<LifeBalanceLog>('lifeBalance', clean, date, Boolean(existing), setLifeBalanceLogs, 'lb');
      notify('Life balance saved');
    },
    [lifeBalanceLogs, upsertDocItem, notify]
  );

  const saveJournalEntry = useCallback(
    async (entry: Omit<JournalEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && journalEntries.some((j) => j.id === id));
      const res = await upsertDocItem<JournalEntry>('journalEntries', entry as Record<string, unknown>, id, exists, setJournalEntries, 'j');
      notify(exists ? 'Entry updated' : 'Journal entry saved');
      return res;
    },
    [journalEntries, upsertDocItem, notify]
  );

  const deleteJournalEntry = useCallback(
    async (id: string) => {
      await removeDocItem<JournalEntry>('journalEntries', id, setJournalEntries);
      notify('Entry deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveNote = useCallback(
    async (
      note: Omit<NoteItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      id?: string,
      silent = false
    ) => {
      const exists = Boolean(id && notes.some((n) => n.id === id));
      const res = await upsertDocItem<NoteItem>(
        'notes',
        note as Record<string, unknown>,
        id,
        exists,
        setNotes,
        'nt'
      );
      if (!silent) {
        notify(exists ? 'Note updated' : 'Note saved');
      }
      return res;
    },
    [notes, upsertDocItem, notify]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      await removeDocItem<NoteItem>('notes', id, setNotes);
      notify('Note deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveCustomNoteCategory = useCallback(
    async (payload: { name: string; colorKey: NoteColorKey }, id?: string) => {
      if (!user) throw new Error('Sign in required.');
      const trimmedName = payload.name.trim().slice(0, 40);
      if (!trimmedName) throw new Error('Category name is required.');
      const existing = id ? customNoteCategories.find((c) => c.id === id) : undefined;
      const docId = id || safeId('nc');
      const uid = user.uid;

      const resId = await upsertDocItem<CustomNoteCategory>(
        'noteCategories',
        { name: trimmedName, colorKey: payload.colorKey },
        docId,
        Boolean(existing),
        setCustomNoteCategories,
        'nc'
      );

      setCustomNoteCategories((prev) =>
        [...prev].sort((a, b) => a.name.localeCompare(b.name))
      );

      // Keep all existing notes attached when a custom category is renamed
      if (existing && existing.name !== trimmedName) {
        const affected = notes.filter((n) => n.category === existing.name);
        if (affected.length > 0) {
          try {
            for (let i = 0; i < affected.length; i += 400) {
              const batch = writeBatch(db);
              for (const n of affected.slice(i, i + 400)) {
                batch.update(doc(db, `users/${uid}/notes`, n.id), {
                  category: trimmedName,
                  updatedAt: serverTimestamp(),
                });
              }
              await batch.commit();
            }
            setNotes((prev) =>
              prev.map((n) =>
                n.category === existing.name ? { ...n, category: trimmedName } : n
              )
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notes`);
          }
        }
      }

      notify(existing ? 'Category updated' : 'Category created');
      return resId;
    },
    [user, customNoteCategories, notes, upsertDocItem, notify]
  );

  const deleteCustomNoteCategory = useCallback(
    async (id: string) => {
      if (!user) throw new Error('Sign in required.');
      const target = customNoteCategories.find((c) => c.id === id);
      if (!target) return;
      const uid = user.uid;

      // Move any notes using this category safely to "Ideas" before deleting
      const affected = notes.filter((n) => n.category === target.name);
      if (affected.length > 0) {
        try {
          for (let i = 0; i < affected.length; i += 400) {
            const batch = writeBatch(db);
            for (const n of affected.slice(i, i + 400)) {
              batch.update(doc(db, `users/${uid}/notes`, n.id), {
                category: 'Ideas',
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
          setNotes((prev) =>
            prev.map((n) =>
              n.category === target.name ? { ...n, category: 'Ideas' } : n
            )
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notes`);
        }
      }

      await removeDocItem<CustomNoteCategory>(
        'noteCategories',
        id,
        setCustomNoteCategories
      );
      notify(
        affected.length > 0
          ? `Category removed · ${affected.length} ${affected.length === 1 ? 'note' : 'notes'} moved to Ideas`
          : 'Category removed',
        'info'
      );
    },
    [user, customNoteCategories, notes, removeDocItem, notify]
  );

  const saveFocusSession = useCallback(
    async (
      session: Omit<FocusSession, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      id?: string
    ) => {
      const exists = Boolean(id && focusSessions.some((s) => s.id === id));
      const res = await upsertDocItem<FocusSession>(
        'focusSessions',
        session as Record<string, unknown>,
        id,
        exists,
        setFocusSessions,
        'fs'
      );
      notify(session.completed ? 'Focus session completed & saved' : 'Focus session saved');
      return res;
    },
    [focusSessions, upsertDocItem, notify]
  );

  const deleteFocusSession = useCallback(
    async (id: string) => {
      await removeDocItem<FocusSession>('focusSessions', id, setFocusSessions);
      notify('Focus session removed', 'info');
    },
    [removeDocItem, notify]
  );

  const saveWeeklyReset = useCallback(
    async (
      reset: Omit<WeeklyReset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      silent = false
    ) => {
      const docId = reset.weekStart;
      const exists = weeklyResets.some((w) => w.id === docId);
      const safePayload: Record<string, unknown> = {
        weekStart: reset.weekStart.slice(0, 20),
        weekEnd: reset.weekEnd.slice(0, 20),
        weekNumber: Math.max(1, Math.min(53, Math.round(reset.weekNumber))),
        year: Math.max(2000, Math.min(2100, Math.round(reset.year))),
        proudOf: (reset.proudOf ?? '').slice(0, 3000),
        feltHeavy: (reset.feltHeavy ?? '').slice(0, 3000),
        doDifferently: (reset.doDifferently ?? '').slice(0, 3000),
        nextPriorities: (reset.nextPriorities ?? []).slice(0, 5).map((p) => String(p ?? '').slice(0, 200)),
        rating:
          typeof reset.rating === 'number'
            ? Math.max(0, Math.min(5, Math.round(reset.rating)))
            : 0,
        closed: Boolean(reset.closed),
        ...(typeof reset.closedAtMs === 'number'
          ? { closedAtMs: Math.max(0, Math.min(4102444800000, Math.round(reset.closedAtMs))) }
          : {}),
        lastStep:
          typeof reset.lastStep === 'number'
            ? Math.max(0, Math.min(4, Math.round(reset.lastStep)))
            : 0,
      };
      const res = await upsertDocItem<WeeklyReset>(
        'weeklyResets',
        safePayload,
        docId,
        exists,
        setWeeklyResets,
        'wr'
      );
      if (!silent) {
        notify(reset.closed ? 'This week is closed' : 'Weekly reset saved');
      }
      return res;
    },
    [weeklyResets, upsertDocItem, notify]
  );

  const saveRecipe = useCallback(
    async (recipe: Omit<Recipe, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && recipes.some((r) => r.id === id));
      const res = await upsertDocItem<Recipe>('recipes', recipe as Record<string, unknown>, id, exists, setRecipes, 'r');
      notify(exists ? 'Recipe updated' : 'Recipe saved');
      return res;
    },
    [recipes, upsertDocItem, notify]
  );

  const deleteRecipe = useCallback(
    async (id: string) => {
      await removeDocItem<Recipe>('recipes', id, setRecipes);
      notify('Recipe deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveMealPlan = useCallback(
    async (plan: Omit<MealPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const docId = id || `mp_${plan.date}_${plan.slot}`;
      const exists = mealPlans.some((m) => m.id === docId);
      const res = await upsertDocItem<MealPlan>('mealPlans', plan as Record<string, unknown>, docId, exists, setMealPlans, 'mp');
      notify('Meal plan updated');
      return res;
    },
    [mealPlans, upsertDocItem, notify]
  );

  const deleteMealPlan = useCallback(
    async (id: string) => {
      await removeDocItem<MealPlan>('mealPlans', id, setMealPlans);
      notify('Meal removed from plan', 'info');
    },
    [removeDocItem, notify]
  );

  const saveShoppingItem = useCallback(
    async (item: Omit<ShoppingItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && shoppingItems.some((s) => s.id === id));
      return upsertDocItem<ShoppingItem>('shoppingItems', item as Record<string, unknown>, id, exists, setShoppingItems, 'si');
    },
    [shoppingItems, upsertDocItem]
  );

  const deleteShoppingItem = useCallback(
    async (id: string) => {
      await removeDocItem<ShoppingItem>('shoppingItems', id, setShoppingItems);
    },
    [removeDocItem]
  );

  const saveFinanceAccount = useCallback(
    async (acc: Omit<FinanceAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && financeAccounts.some((a) => a.id === id));
      const res = await upsertDocItem<FinanceAccount>('financeAccounts', acc as Record<string, unknown>, id, exists, setFinanceAccounts, 'fa');
      notify(exists ? 'Account updated' : 'Account added');
      return res;
    },
    [financeAccounts, upsertDocItem, notify]
  );

  const deleteFinanceAccount = useCallback(
    async (id: string) => {
      await removeDocItem<FinanceAccount>('financeAccounts', id, setFinanceAccounts);
      notify('Account removed', 'info');
    },
    [removeDocItem, notify]
  );

  const saveTransaction = useCallback(
    async (tx: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && transactions.some((t) => t.id === id));
      const res = await upsertDocItem<Transaction>('transactions', tx as Record<string, unknown>, id, exists, setTransactions, 'tx');
      notify(exists ? 'Transaction updated' : 'Transaction recorded');
      return res;
    },
    [transactions, upsertDocItem, notify]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      await removeDocItem<Transaction>('transactions', id, setTransactions);
      notify('Transaction deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveBudget = useCallback(
    async (budget: Omit<Budget, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const safeCat = budget.category.replace(/[^a-zA-Z0-9]/g, '_');
      const docId = id || `bud_${budget.month}_${safeCat}`;
      const exists = budgets.some((b) => b.id === docId);
      const res = await upsertDocItem<Budget>('budgets', budget as Record<string, unknown>, docId, exists, setBudgets, 'bud');
      notify('Budget saved');
      return res;
    },
    [budgets, upsertDocItem, notify]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      await removeDocItem<Budget>('budgets', id, setBudgets);
      notify('Budget deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveSavingsGoal = useCallback(
    async (goal: Omit<SavingsGoal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && savingsGoals.some((g) => g.id === id));
      const res = await upsertDocItem<SavingsGoal>('savingsGoals', goal as Record<string, unknown>, id, exists, setSavingsGoals, 'sg');
      notify(exists ? 'Savings goal updated' : 'Savings goal added');
      return res;
    },
    [savingsGoals, upsertDocItem, notify]
  );

  const deleteSavingsGoal = useCallback(
    async (id: string) => {
      await removeDocItem<SavingsGoal>('savingsGoals', id, setSavingsGoals);
      notify('Savings goal removed', 'info');
    },
    [removeDocItem, notify]
  );

  const saveEtsyProduct = useCallback(
    async (product: Omit<EtsyProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && etsyProducts.some((p) => p.id === id));
      const res = await upsertDocItem<EtsyProduct>('etsyProducts', product as Record<string, unknown>, id, exists, setEtsyProducts, 'ep');
      notify(exists ? 'Product updated' : 'Product added');
      return res;
    },
    [etsyProducts, upsertDocItem, notify]
  );

  const deleteEtsyProduct = useCallback(
    async (id: string) => {
      await removeDocItem<EtsyProduct>('etsyProducts', id, setEtsyProducts);
      notify('Product removed', 'info');
    },
    [removeDocItem, notify]
  );

  const saveEtsyEntry = useCallback(
    async (entry: Omit<EtsyEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && etsyEntries.some((e) => e.id === id));
      const res = await upsertDocItem<EtsyEntry>('etsyEntries', entry as Record<string, unknown>, id, exists, setEtsyEntries, 'ee');
      notify(exists ? 'Entry updated' : 'Entry logged');
      return res;
    },
    [etsyEntries, upsertDocItem, notify]
  );

  const deleteEtsyEntry = useCallback(
    async (id: string) => {
      await removeDocItem<EtsyEntry>('etsyEntries', id, setEtsyEntries);
      notify('Entry deleted', 'info');
    },
    [removeDocItem, notify]
  );

  const saveVisionItem = useCallback(
    async (
      item: Omit<VisionItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      id?: string,
      silent = false
    ) => {
      const exists = Boolean(id && visionItems.some((v) => v.id === id));
      const res = await upsertDocItem<VisionItem>(
        'visionItems',
        item as Record<string, unknown>,
        id,
        exists,
        setVisionItems,
        'vi'
      );
      if (!silent) {
        notify(exists ? 'Card updated' : 'Added to your Vision Board');
      }
      return res;
    },
    [visionItems, upsertDocItem, notify]
  );

  const deleteVisionItem = useCallback(
    async (id: string) => {
      await removeDocItem<VisionItem>('visionItems', id, setVisionItems);
      notify('Removed from Vision Board', 'info');
    },
    [removeDocItem, notify]
  );

  const saveBook = useCallback(
    async (book: Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const exists = Boolean(id && books.some((b) => b.id === id));
      const res = await upsertDocItem<Book>('books', book as Record<string, unknown>, id, exists, setBooks, 'bk');
      notify(exists ? 'Book updated' : 'Added to your shelf');
      return res;
    },
    [books, upsertDocItem, notify]
  );

  const deleteBook = useCallback(
    async (id: string) => {
      await removeDocItem<Book>('books', id, setBooks);
      notify('Book removed from shelf', 'info');
    },
    [removeDocItem, notify]
  );

  const seedDemoData = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    const uid = user.uid;
    try {
      const seed = buildSeedPayloads(uid);
      const batch1 = writeBatch(db);

      for (const h of seed.habits) {
        batch1.set(doc(db, `users/${uid}/habits`, h.id), {
          ...h,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const t of seed.tasks) {
        batch1.set(doc(db, `users/${uid}/tasks`, t.id), {
          ...t,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const e of seed.events) {
        batch1.set(doc(db, `users/${uid}/events`, e.id), {
          ...e,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const g of seed.goals) {
        batch1.set(doc(db, `users/${uid}/goals`, g.id), {
          ...g,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const bk of seed.books) {
        batch1.set(doc(db, `users/${uid}/books`, bk.id), {
          ...bk,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch1.update(doc(db, `users/${uid}/private/account`), {
        seeded: true,
        updatedAt: serverTimestamp(),
      });
      await batch1.commit();

      const batch2 = writeBatch(db);
      for (const hl of seed.habitLogs) {
        batch2.set(doc(db, `users/${uid}/habitLogs`, hl.id), {
          habitId: hl.habitId,
          date: hl.date,
          value: hl.value,
          completed: hl.completed,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch2.set(doc(db, `users/${uid}/waterLogs`, seed.waterLog.id), {
        date: seed.waterLog.date,
        glasses: seed.waterLog.glasses,
        ml: seed.waterLog.ml,
        goalGlasses: seed.waterLog.goalGlasses,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch2.set(doc(db, `users/${uid}/lifeBalance`, seed.lifeBalance.id), {
        date: seed.lifeBalance.date,
        body: seed.lifeBalance.body,
        mind: seed.lifeBalance.mind,
        work: seed.lifeBalance.work,
        relationships: seed.lifeBalance.relationships,
        growth: seed.lifeBalance.growth,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const sl of seed.sleepLogs) {
        batch2.set(doc(db, `users/${uid}/sleepLogs`, sl.id), {
          ...sl,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const ml of seed.moodLogs) {
        batch2.set(doc(db, `users/${uid}/moodLogs`, ml.id), {
          ...ml,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const r of seed.recipes) {
        batch2.set(doc(db, `users/${uid}/recipes`, r.id), {
          ...r,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const mp of seed.mealPlans) {
        batch2.set(doc(db, `users/${uid}/mealPlans`, mp.id), {
          ...mp,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const si of seed.shoppingItems) {
        batch2.set(doc(db, `users/${uid}/shoppingItems`, si.id), {
          ...si,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const tx of seed.transactions) {
        batch2.set(doc(db, `users/${uid}/transactions`, tx.id), {
          ...tx,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const bud of seed.budgets) {
        batch2.set(doc(db, `users/${uid}/budgets`, bud.id), {
          ...bud,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const sg of seed.savingsGoals) {
        batch2.set(doc(db, `users/${uid}/savingsGoals`, sg.id), {
          ...sg,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const j of seed.journalEntries) {
        batch2.set(doc(db, `users/${uid}/journalEntries`, j.id), {
          ...j,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch2.commit();

      await loadAllForUser(user);
      notify('Starter garden planted across all sections!');
    } catch (err) {
      notify('Could not load starter data.', 'error');
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/seed`);
    } finally {
      setBusy(false);
    }
  }, [user, loadAllForUser, notify]);

  const resetAllData = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    const uid = user.uid;
    try {
      const colLists: Array<[string, { id: string }[]]> = [
        ['habits', habits],
        ['habitLogs', habitLogs],
        ['waterLogs', waterLogs],
        ['moodLogs', moodLogs],
        ['tasks', tasks],
        ['events', events],
        ['goals', goals],
        ['sleepLogs', sleepLogs],
        ['lifeBalance', lifeBalanceLogs],
        ['journalEntries', journalEntries],
        ['notes', notes],
        ['noteCategories', customNoteCategories],
        ['focusSessions', focusSessions],
        ['weeklyResets', weeklyResets],
        ['recipes', recipes],
        ['mealPlans', mealPlans],
        ['shoppingItems', shoppingItems],
        ['financeAccounts', financeAccounts],
        ['transactions', transactions],
        ['budgets', budgets],
        ['savingsGoals', savingsGoals],
        ['etsyProducts', etsyProducts],
        ['etsyEntries', etsyEntries],
        ['visionItems', visionItems],
        ['books', books],
      ];

      for (const [name, items] of colLists) {
        for (let i = 0; i < items.length; i += 400) {
          const batch = writeBatch(db);
          for (const item of items.slice(i, i + 400)) {
            batch.delete(doc(db, `users/${uid}/${name}`, item.id));
          }
          await batch.commit();
        }
      }
      await updateAccount({ seeded: false });
      await loadAllForUser(user);
      notify('All records cleared', 'info');
    } catch (err) {
      notify('Could not clear all records.', 'error');
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    } finally {
      setBusy(false);
    }
  }, [
    user,
    habits,
    habitLogs,
    waterLogs,
    moodLogs,
    tasks,
    events,
    goals,
    sleepLogs,
    lifeBalanceLogs,
    journalEntries,
    notes,
    customNoteCategories,
    focusSessions,
    weeklyResets,
    recipes,
    mealPlans,
    shoppingItems,
    financeAccounts,
    transactions,
    budgets,
    savingsGoals,
    etsyProducts,
    etsyEntries,
    visionItems,
    books,
    updateAccount,
    loadAllForUser,
    notify,
  ]);

  // Ensure hydration safety by keeping todayKey available
  void todayKey;

  return (
    <AppErrorBoundary>
      <DaybloomContext.Provider
        value={{
          user,
          authReady,
          dataReady,
          busy,
          dataError,
          account,
          habits,
          habitLogs,
          waterLogs,
          moodLogs,
          tasks,
          events,
          goals,
          sleepLogs,
          lifeBalanceLogs,
          journalEntries,
          notes,
          customNoteCategories,
          focusSessions,
          weeklyResets,
          recipes,
          mealPlans,
          shoppingItems,
          financeAccounts,
          transactions,
          budgets,
          savingsGoals,
          etsyProducts,
          etsyEntries,
          visionItems,
          books,
          signIn,
          signOut,
          refreshAll,
          notify,
          updateAccount,
          saveHabit,
          deleteHabit,
          upsertHabitLog,
          upsertWaterLog,
          upsertMoodLog,
          saveTask,
          toggleTask,
          deleteTask,
          rescheduleTasksToDate,
          saveEvent,
          deleteEvent,
          saveGoal,
          deleteGoal,
          upsertSleepLog,
          upsertLifeBalance,
          saveJournalEntry,
          deleteJournalEntry,
          saveNote,
          deleteNote,
          saveCustomNoteCategory,
          deleteCustomNoteCategory,
          saveFocusSession,
          deleteFocusSession,
          saveWeeklyReset,
          saveRecipe,
          deleteRecipe,
          saveMealPlan,
          deleteMealPlan,
          saveShoppingItem,
          deleteShoppingItem,
          saveFinanceAccount,
          deleteFinanceAccount,
          saveTransaction,
          deleteTransaction,
          saveBudget,
          deleteBudget,
          saveSavingsGoal,
          deleteSavingsGoal,
          saveEtsyProduct,
          deleteEtsyProduct,
          saveEtsyEntry,
          deleteEtsyEntry,
          saveVisionItem,
          deleteVisionItem,
          saveBook,
          deleteBook,
          seedDemoData,
          resetAllData,
        }}
      >
        {children}
        {/* Subtle floating toast feedback */}
        <div
          aria-live="polite"
          className="fixed safe-toast-offset z-[100] flex flex-col gap-2 pointer-events-none no-print"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-2xl px-4 py-2.5 text-sm shadow-lg border backdrop-blur-sm transition-all ${
                t.tone === 'error'
                  ? 'bg-[#F8E7E4] text-[#7D3A30] border-[#DFC0BA] dark:bg-[#422B27] dark:text-[#F5CEC7] dark:border-[#6B453F]'
                  : t.tone === 'info'
                  ? 'bg-card text-ink border-line'
                  : 'bg-[#DCE8D9] text-[#2F4D37] border-[#BDD3B7] dark:bg-[#2A3B2E] dark:text-[#D9EBDC] dark:border-[#405946]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      </DaybloomContext.Provider>
    </AppErrorBoundary>
  );
}
