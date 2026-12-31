import { subDays, addDays, format } from 'date-fns';
import { dateKey, monthKey } from './format';

export function buildSeedPayloads(uid: string) {
  const now = new Date();
  const today = dateKey(now);
  const ym = monthKey(now);

  const habits = [
    { id: 'h_water', name: 'Drink water', description: 'Stay gently hydrated throughout the day', icon: 'water', color: '#DCE7F0', category: 'Health', frequency: 'daily', targetType: 'numeric', targetValue: 8, unit: 'glasses', startDate: today, archived: false, sortOrder: 1, xpValue: 15 },
    { id: 'h_workout', name: 'Gym / workout', description: 'Strength or cardio movement', icon: 'workout', color: '#F1DCD7', category: 'Fitness', frequency: 'daily', targetType: 'numeric', targetValue: 45, unit: 'm', startDate: today, archived: false, sortOrder: 2, xpValue: 25 },
    { id: 'h_sleep', name: 'Sleep', description: 'Aim for restful sleep', icon: 'sleep', color: '#E6E1F0', category: 'Health', frequency: 'daily', targetType: 'numeric', targetValue: 8, unit: 'hours', startDate: today, archived: false, sortOrder: 3, xpValue: 20 },
    { id: 'h_meditate', name: 'Meditation', description: 'Quiet breathing or stillness', icon: 'meditation', color: '#DCE8D9', category: 'Mind', frequency: 'daily', targetType: 'numeric', targetValue: 10, unit: 'm', startDate: today, archived: false, sortOrder: 4, xpValue: 15 },
    { id: 'h_read', name: 'Read', description: 'A few peaceful pages every day', icon: 'book', color: '#F5E3D4', category: 'Growth', frequency: 'daily', targetType: 'numeric', targetValue: 20, unit: 'pages', startDate: today, archived: false, sortOrder: 5, xpValue: 15 },
    { id: 'h_focus', name: 'Deep work', description: 'Focused creative block', icon: 'focus', color: '#DAE4EC', category: 'Work', frequency: 'daily', targetType: 'numeric', targetValue: 120, unit: 'm', startDate: today, archived: false, sortOrder: 6, xpValue: 25 },
    { id: 'h_skin_am', name: 'Skincare AM', description: 'Cleanse, hydrate, and SPF', icon: 'skincare-am', color: '#F6E6D7', category: 'Self-care', frequency: 'daily', targetType: 'boolean', targetValue: 1, unit: '', startDate: today, archived: false, sortOrder: 7, xpValue: 10 },
    { id: 'h_skin_pm', name: 'Skincare PM', description: 'Evening wind-down ritual', icon: 'skincare-pm', color: '#F1DCE2', category: 'Self-care', frequency: 'daily', targetType: 'boolean', targetValue: 1, unit: '', startDate: today, archived: false, sortOrder: 8, xpValue: 10 },
    { id: 'h_nospend', name: 'No-spend day', description: 'Skip impulse purchases today', icon: 'wallet', color: '#E2E9DC', category: 'Finance', frequency: 'daily', targetType: 'boolean', targetValue: 1, unit: '', startDate: today, archived: false, sortOrder: 9, xpValue: 15 },
    { id: 'h_family', name: 'Call family', description: 'Check in with loved ones', icon: 'phone', color: '#F3DDE0', category: 'Relationships', frequency: 'weekly', targetType: 'boolean', targetValue: 1, unit: '', startDate: today, archived: false, sortOrder: 10, xpValue: 15 },
    { id: 'h_steps', name: 'Steps', description: 'Daily outdoor walk', icon: 'steps', color: '#F4EBD5', category: 'Health', frequency: 'daily', targetType: 'numeric', targetValue: 8000, unit: 'steps', startDate: today, archived: false, sortOrder: 11, xpValue: 20 },
    { id: 'h_journal', name: 'Journaling', description: 'Evening gratitude & reflections', icon: 'journal', color: '#DDEAE4', category: 'Mind', frequency: 'daily', targetType: 'boolean', targetValue: 1, unit: '', startDate: today, archived: false, sortOrder: 12, xpValue: 15 },
  ] as const;

  const habitLogs: Array<{ id: string; habitId: string; date: string; value: number; completed: boolean }> = [];
  // Seed last 21 days for lively realistic streaks & heatmap
  for (let d = 0; d < 21; d++) {
    const dk = dateKey(subDays(now, d));
    if (d === 0) {
      habitLogs.push(
        { id: `h_water_${dk}`, habitId: 'h_water', date: dk, value: 5, completed: false },
        { id: `h_sleep_${dk}`, habitId: 'h_sleep', date: dk, value: 8, completed: true },
        { id: `h_meditate_${dk}`, habitId: 'h_meditate', date: dk, value: 10, completed: true },
        { id: `h_read_${dk}`, habitId: 'h_read', date: dk, value: 12, completed: false },
        { id: `h_skin_am_${dk}`, habitId: 'h_skin_am', date: dk, value: 1, completed: true }
      );
    } else {
      const pattern = (d % 4) + 1;
      habitLogs.push(
        { id: `h_water_${dk}`, habitId: 'h_water', date: dk, value: 8, completed: true },
        { id: `h_sleep_${dk}`, habitId: 'h_sleep', date: dk, value: 7.5 + (d % 2) * 0.5, completed: true },
        { id: `h_meditate_${dk}`, habitId: 'h_meditate', date: dk, value: 10, completed: true },
        { id: `h_skin_am_${dk}`, habitId: 'h_skin_am', date: dk, value: 1, completed: true }
      );
      if (pattern <= 3) {
        habitLogs.push({ id: `h_read_${dk}`, habitId: 'h_read', date: dk, value: 20, completed: true });
      }
      if (pattern % 2 === 1) {
        habitLogs.push({ id: `h_workout_${dk}`, habitId: 'h_workout', date: dk, value: 45, completed: true });
        habitLogs.push({ id: `h_journal_${dk}`, habitId: 'h_journal', date: dk, value: 1, completed: true });
      }
    }
  }

  const tasks = [
    { id: 't_1', title: 'Finish the portfolio case study', date: today, startTime: '10:00', endTime: '12:00', category: 'Work', priority: 'high', color: '#5E7287', completed: false, isTopThree: true },
    { id: 't_2', title: 'Book flights to Lisbon', date: today, category: 'Personal', priority: 'medium', color: '#A88868', completed: true, isTopThree: true },
    { id: 't_3', title: 'Prep slides for Thursday', date: today, startTime: '14:30', category: 'Work', priority: 'high', color: '#5E7287', completed: false, isTopThree: true },
    { id: 't_4', title: 'Pick up fresh herbs & sourdough', date: today, category: 'Shopping', priority: 'low', color: '#8A7356', completed: false, isTopThree: false },
    { id: 't_5', title: 'Water balcony plants', date: dateKey(addDays(now, 1)), category: 'Personal', priority: 'low', color: '#6E8F78', completed: false, isTopThree: false },
  ];

  const events = [
    { id: 'e_1', title: 'Morning yoga', date: today, startHour: 7, durationHours: 0.75, category: 'Fitness', color: '#B27C62', allDay: false, recurrence: 'daily' },
    { id: 'e_2', title: 'Team stand-up', date: today, startHour: 9.5, durationHours: 0.5, category: 'Work', color: '#5E7287', allDay: false, recurrence: 'daily' },
    { id: 'e_3', title: 'Deep work block', date: today, startHour: 10.5, durationHours: 2, category: 'Work', color: '#5E7287', allDay: false, recurrence: 'none' },
    { id: 'e_4', title: 'Lunch with Sofia', date: today, startHour: 13, durationHours: 1, category: 'Family', color: '#A4717A', allDay: false, recurrence: 'none' },
    { id: 'e_5', title: 'Send invoice to Studio N', date: today, startHour: 15, durationHours: 0.75, category: 'Work', color: '#7A6F99', allDay: false, recurrence: 'none' },
    { id: 'e_6', title: 'Evening walk + podcast', date: dateKey(addDays(now, 1)), startHour: 17.5, durationHours: 1, category: 'Health', color: '#6E8F78', allDay: false, recurrence: 'none' },
    { id: 'e_7', title: 'Farmers market', date: dateKey(addDays(now, 2)), startHour: 10, durationHours: 1.5, category: 'Shopping', color: '#8A7356', allDay: false, recurrence: 'weekly' },
  ];

  const goals = [
    {
      id: 'g_meditate',
      title: 'Meditate 100 times',
      subtitle: 'A quieter head, one breath at a time.',
      category: 'Health',
      color: '#9587B8',
      targetDate: format(addDays(now, 95), 'yyyy-MM-dd'),
      startValue: 0,
      targetValue: 100,
      currentValue: 60,
      unit: 'sessions',
      linkedHabitId: 'h_meditate',
      status: 'active',
      milestones: [
        { id: 'm1', title: 'Reach 25 morning sessions', completed: true },
        { id: 'm2', title: 'Build a 14-day calm streak', completed: true },
        { id: 'm3', title: 'Hit 75 sessions total', completed: false },
      ],
    },
    {
      id: 'g_books',
      title: 'Read 24 books',
      subtitle: 'Less scrolling, more stories.',
      category: 'Personal development',
      color: '#6E9A7B',
      targetDate: format(addDays(now, 210), 'yyyy-MM-dd'),
      startValue: 0,
      targetValue: 24,
      currentValue: 11,
      unit: 'books',
      status: 'active',
      milestones: [
        { id: 'm4', title: 'Finish 6 books in spring', completed: true },
        { id: 'm5', title: 'Read 12 books midpoint', completed: false },
      ],
    },
    {
      id: 'g_newsletter',
      title: 'Launch my design newsletter',
      subtitle: 'Share what I learn, build in public.',
      category: 'Career',
      color: '#B87A6D',
      targetDate: format(addDays(now, 60), 'yyyy-MM-dd'),
      startValue: 0,
      targetValue: 5,
      currentValue: 2,
      unit: 'milestones',
      status: 'active',
      milestones: [
        { id: 'm6', title: 'Pick a name', completed: true },
        { id: 'm7', title: 'Write 3 issues ahead', completed: true },
        { id: 'm8', title: 'Design the template', completed: false },
        { id: 'm9', title: 'Tell 20 friends', completed: false },
        { id: 'm10', title: 'Hit send', completed: false },
      ],
    },
    {
      id: 'g_safety',
      title: 'Save a $6,000 safety net',
      subtitle: 'Calm money, calm mind.',
      category: 'Financial',
      color: '#C2945B',
      targetDate: format(addDays(now, 270), 'yyyy-MM-dd'),
      startValue: 0,
      targetValue: 6000,
      currentValue: 3900,
      unit: 'currency',
      status: 'active',
      milestones: [
        { id: 'm11', title: 'First $2,000 saved', completed: true },
        { id: 'm12', title: 'Reach $4,500 milestone', completed: false },
      ],
    },
  ];

  const sleepLogs = Array.from({ length: 7 }, (_, i) => {
    const dk = dateKey(subDays(now, i));
    const hrs = [8, 7.5, 6.8, 8.2, 7.4, 7.8, 8.1][i];
    return { id: dk, date: dk, bedtime: '22:45', wakeTime: '06:45', hours: hrs, quality: hrs >= 7.5 ? 4 : 3 };
  });

  const moodLogs = Array.from({ length: 7 }, (_, i) => {
    const dk = dateKey(subDays(now, i));
    const moods = ['calm', 'happy', 'motivated', 'calm', 'tired', 'grateful', 'happy'] as const;
    return { id: dk, date: dk, mood: moods[i], energy: [4, 4, 5, 4, 2, 4, 4][i], note: i === 0 ? 'Feeling peaceful after morning meditation.' : '' };
  });

  const books = [
    { id: 'b_1', title: 'Tomorrow, and Tomorrow, and Tomorrow', author: 'Gabrielle Zevin', category: 'Fiction', coverColor: '#5B7693', spineAccent: '#D9C398', status: 'reading', currentPage: 258, totalPages: 416, rating: 5, startDate: dateKey(subDays(now, 14)), workKey: '/works/OL26004554W', coverUrl: 'https://covers.openlibrary.org/b/id/12859975-M.jpg', firstPublishYear: 2022 },
    { id: 'b_2', title: 'Four Thousand Weeks', author: 'Oliver Burkeman', category: 'Non-fiction', coverColor: '#C99B4E', spineAccent: '#49463F', status: 'reading', currentPage: 74, totalPages: 288, rating: 5, startDate: dateKey(subDays(now, 9)), workKey: '/works/OL22355777W', coverUrl: 'https://covers.openlibrary.org/b/id/11990973-M.jpg', firstPublishYear: 2021 },
    { id: 'b_3', title: 'The Creative Act', author: 'Rick Rubin', category: 'Creativity', coverColor: '#D8CFC2', spineAccent: '#786D5F', status: 'finished', currentPage: 432, totalPages: 432, rating: 5, completionDate: dateKey(subDays(now, 18)), workKey: '/works/OL27955361W', coverUrl: 'https://covers.openlibrary.org/b/id/13316390-M.jpg', firstPublishYear: 2023 },
    { id: 'b_4', title: 'Braiding Sweetgrass', author: 'Robin Wall Kimmerer', category: 'Nature', coverColor: '#6E8F78', spineAccent: '#EFE8D5', status: 'finished', currentPage: 408, totalPages: 408, rating: 5, completionDate: dateKey(subDays(now, 32)), workKey: '/works/OL16819897W', coverUrl: 'https://covers.openlibrary.org/b/id/7281575-M.jpg', firstPublishYear: 2013 },
    { id: 'b_5', title: 'Piranesi', author: 'Susanna Clarke', category: 'Fiction', coverColor: '#8B799E', spineAccent: '#F3ECE4', status: 'finished', currentPage: 272, totalPages: 272, rating: 4, completionDate: dateKey(subDays(now, 50)), workKey: '/works/OL20893680W', coverUrl: 'https://covers.openlibrary.org/b/id/10226290-M.jpg', firstPublishYear: 2020 },
    { id: 'b_6', title: 'The Midnight Library', author: 'Matt Haig', category: 'Fiction', coverColor: '#3C546B', spineAccent: '#D9C5A0', status: 'want', currentPage: 0, totalPages: 304, rating: 0, workKey: '/works/OL20965973W', coverUrl: 'https://covers.openlibrary.org/b/id/10313767-M.jpg', firstPublishYear: 2019 },
    { id: 'b_7', title: 'Deep Work', author: 'Cal Newport', category: 'Productivity', coverColor: '#4E5D52', spineAccent: '#DCE8D9', status: 'finished', currentPage: 296, totalPages: 296, rating: 4, completionDate: dateKey(subDays(now, 68)), workKey: '/works/OL17713267W', coverUrl: 'https://covers.openlibrary.org/b/id/7988607-M.jpg', firstPublishYear: 2016 },
    { id: 'b_8', title: 'Meditations', author: 'Marcus Aurelius', category: 'Philosophy', coverColor: '#7A5847', spineAccent: '#E8D6BE', status: 'paused', currentPage: 82, totalPages: 254, rating: 4, workKey: '/works/OL1317211W', coverUrl: 'https://covers.openlibrary.org/b/id/211529-M.jpg', firstPublishYear: 1626 },
  ];

  const recipes = [
    {
      id: 'r_1',
      name: 'Honey Oat Fig Bowl',
      description: 'Warm toasted oats with caramelized figs, Greek yogurt, and thyme honey.',
      category: 'Breakfast',
      coverColor: '#F5E3D4',
      prepMinutes: 8,
      cookMinutes: 10,
      servings: 2,
      calories: 380,
      favorite: true,
      ingredients: [
        { name: 'Rolled oats', quantity: '1 cup', category: 'Pantry' },
        { name: 'Fresh figs', quantity: '4 halved', category: 'Produce' },
        { name: 'Greek yogurt', quantity: '1/2 cup', category: 'Dairy & Eggs' },
        { name: 'Honey', quantity: '2 tbsp', category: 'Pantry' },
      ],
      instructions: [
        'Simmer oats in water or milk with a pinch of salt for 8 minutes.',
        'Slice figs in half and warm lightly in a skillet with honey.',
        'Spoon oats into bowls, top with yogurt, figs, and toasted walnuts.',
      ],
      tags: ['cozy', 'quick', 'sweet'],
    },
    {
      id: 'r_2',
      name: 'Lemon Herb Orzo Soup',
      description: 'Comforting sunlit broth with baby spinach, tender orzo, and fresh dill.',
      category: 'Lunch',
      coverColor: '#DCE8D9',
      prepMinutes: 12,
      cookMinutes: 20,
      servings: 4,
      calories: 340,
      favorite: true,
      ingredients: [
        { name: 'Orzo pasta', quantity: '1 cup', category: 'Pantry' },
        { name: 'Baby spinach', quantity: '3 cups', category: 'Produce' },
        { name: 'Lemon', quantity: '1 large', category: 'Produce' },
        { name: 'Vegetable broth', quantity: '6 cups', category: 'Pantry' },
      ],
      instructions: [
        'Warm olive oil and gently soften diced carrot, celery, and garlic.',
        'Add vegetable broth and bring to a gentle boil, then stir in orzo.',
        'Cook 9 minutes, remove from heat, and fold in spinach and lemon juice.',
      ],
      tags: ['light', 'vegetarian', 'comfort'],
    },
    {
      id: 'r_3',
      name: 'Miso Glazed Salmon',
      description: 'Flaky roasted salmon with sweet white miso, ginger, and sesame greens.',
      category: 'Dinner',
      coverColor: '#DCE7F0',
      prepMinutes: 10,
      cookMinutes: 15,
      servings: 2,
      calories: 490,
      favorite: false,
      ingredients: [
        { name: 'Salmon fillets', quantity: '2', category: 'Protein' },
        { name: 'White miso paste', quantity: '2 tbsp', category: 'Pantry' },
        { name: 'Broccolini', quantity: '1 bunch', category: 'Produce' },
        { name: 'Jasmine rice', quantity: '1 cup', category: 'Pantry' },
      ],
      instructions: [
        'Whisk miso, honey, grated ginger, and a splash of soy sauce.',
        'Brush glaze onto salmon and roast at 200°C for 12–14 minutes.',
        'Serve over steamed rice alongside charred broccolini.',
      ],
      tags: ['weeknight', 'protein'],
    },
  ];

  const mealPlans = [
    { id: `mp_${today}_Breakfast`, date: today, slot: 'Breakfast', recipeId: 'r_1', recipeName: 'Honey Oat Fig Bowl' },
    { id: `mp_${today}_Lunch`, date: today, slot: 'Lunch', recipeId: 'r_2', recipeName: 'Lemon Herb Orzo Soup' },
    { id: `mp_${today}_Dinner`, date: today, slot: 'Dinner', recipeId: 'r_3', recipeName: 'Miso Glazed Salmon' },
  ];

  const transactions = [
    { id: 'tx_1', description: 'Monthly studio salary', amount: 4200, type: 'income', category: 'Salary', date: `${ym}-01`, paymentMethod: 'Bank transfer' },
    { id: 'tx_2', description: 'Apartment rent', amount: 1450, type: 'expense', category: 'Housing', date: `${ym}-02`, paymentMethod: 'Bank transfer' },
    { id: 'tx_3', description: 'Weekly farmers market', amount: 86.5, type: 'expense', category: 'Food', date: `${ym}-05`, paymentMethod: 'Card' },
    { id: 'tx_4', description: 'Electricity & internet', amount: 112, type: 'expense', category: 'Bills', date: `${ym}-07`, paymentMethod: 'Auto-pay' },
    { id: 'tx_5', description: 'Illustration commission', amount: 540, type: 'income', category: 'Freelance', date: `${ym}-10`, paymentMethod: 'Bank transfer' },
    { id: 'tx_6', description: 'Bookshop & tea', amount: 42.8, type: 'expense', category: 'Personal', date: today, paymentMethod: 'Card' },
    { id: 'tx_7', description: 'Yoga studio pass', amount: 95, type: 'expense', category: 'Health', date: `${ym}-08`, paymentMethod: 'Card' },
  ];

  const budgets = [
    { id: `bud_${ym}_Food`, month: ym, category: 'Food', limitAmount: 450 },
    { id: `bud_${ym}_Shopping`, month: ym, category: 'Shopping', limitAmount: 220 },
    { id: `bud_${ym}_Health`, month: ym, category: 'Health', limitAmount: 160 },
    { id: `bud_${ym}_Personal`, month: ym, category: 'Personal', limitAmount: 150 },
  ];

  const savingsGoals = [
    { id: 'sg_1', name: 'Emergency safety net', targetAmount: 6000, currentAmount: 3900, deadline: format(addDays(now, 270), 'yyyy-MM-dd'), color: '#789783' },
    { id: 'sg_2', name: 'Autumn Lisbon trip', targetAmount: 2400, currentAmount: 1180, deadline: format(addDays(now, 180), 'yyyy-MM-dd'), color: '#B67D62' },
  ];

  const journalEntries = [
    {
      id: 'j_1',
      date: today,
      title: 'A slower, kinder morning',
      content: 'Opened the window before checking my phone. Ten minutes of breathing made the whole day feel less rushed and more spacious. Looking forward to lunch with Sofia and finishing the case study draft.',
      mood: 'calm',
      prompt: 'What small moment brought you quiet joy today?',
      tags: ['morning', 'gratitude'],
    },
    {
      id: 'j_2',
      date: dateKey(subDays(now, 2)),
      title: 'Midweek check-in',
      content: 'Energy dipped a little around 3 pm, so I stepped outside for a short walk without headphones. Coming back to the desk with fresh eyes saved an hour of overthinking.',
      mood: 'grateful',
      prompt: 'Which habit felt easiest today, and why did it flow naturally?',
      tags: ['walk', 'focus'],
    },
  ];

  return {
    ownerId: uid,
    today,
    habits,
    habitLogs,
    tasks,
    events,
    goals,
    sleepLogs,
    moodLogs,
    books,
    recipes,
    mealPlans,
    transactions,
    budgets,
    savingsGoals,
    journalEntries,
    waterLog: { id: today, date: today, glasses: 5, ml: 1250, goalGlasses: 8 },
    lifeBalance: { id: today, date: today, body: 81, mind: 72, work: 64, relationships: 78, growth: 60 },
    shoppingItems: [
      { id: 'si_1', name: 'Fresh figs', quantity: '4', category: 'Produce', checked: false, fromRecipeId: 'r_1' },
      { id: 'si_2', name: 'Baby spinach', quantity: '1 bag', category: 'Produce', checked: false, fromRecipeId: 'r_2' },
      { id: 'si_3', name: 'Greek yogurt', quantity: '1 tub', category: 'Dairy & Eggs', checked: true, fromRecipeId: 'r_1' },
      { id: 'si_4', name: 'Sourdough loaf', quantity: '1', category: 'Bakery', checked: false },
    ],
  };
}
