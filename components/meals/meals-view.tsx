'use client';

import React, { useMemo, useState } from 'react';
import { addDays, format, startOfWeek } from 'date-fns';
import {
  Plus,
  Search,
  Heart,
  Clock,
  Users,
  Check,
  Trash2,
  Edit3,
  ShoppingBasket,
  UtensilsCrossed,
} from 'lucide-react';
import { useDaybloom } from '@/components/providers/app-providers';
import {
  Modal,
  ConfirmDialog,
  EmptyState,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '@/components/ui/primitives';
import { dateKey } from '@/lib/format';
import {
  GROCERY_CATEGORIES,
  type MealSlot,
  type Recipe,
  type RecipeCategory,
  type RecipeIngredient,
} from '@/lib/types';

const RECIPE_CATEGORIES: RecipeCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Desserts', 'Drinks'];
const MEAL_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const COVER_COLORS = ['#F5E3D4', '#DCE8D9', '#DCE7F0', '#F1DCD7', '#E6E1F0', '#F4EBD5'];

export function MealsView() {
  const {
    account,
    recipes,
    mealPlans,
    shoppingItems,
    saveRecipe,
    deleteRecipe,
    saveMealPlan,
    deleteMealPlan,
    saveShoppingItem,
    deleteShoppingItem,
    notify,
  } = useDaybloom();

  const [tab, setTab] = useState<'recipes' | 'planner' | 'shopping'>('recipes');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | RecipeCategory>('all');
  const [favOnly, setFavOnly] = useState(false);

  // Recipe Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [deleting, setDeleting] = useState<Recipe | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('Dinner');
  const [coverColor, setCoverColor] = useState(COVER_COLORS[0]);
  const [prepMin, setPrepMin] = useState('15');
  const [cookMin, setCookMin] = useState('20');
  const [servings, setServings] = useState('2');
  const [calories, setCalories] = useState('');
  const [ingredientsText, setIngredientsText] = useState('');
  const [instructionsText, setInstructionsText] = useState('');
  const [tagsText, setTagsText] = useState('');

  // Meal assign modal
  const [assignTarget, setAssignTarget] = useState<{ date: string; slot: MealSlot } | null>(null);

  // Shopping quick add
  const [shopName, setShopName] = useState('');
  const [shopQty, setShopQty] = useState('1');
  const [shopCat, setShopCat] = useState<string>('Produce');

  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: account?.weekStartsOn ?? 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [account?.weekStartsOn]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes
      .filter((r) => catFilter === 'all' || r.category === catFilter)
      .filter((r) => !favOnly || r.favorite)
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          (r.description || '').toLowerCase().includes(q) ||
          r.tags.some((t) => t.toLowerCase().includes(q))
      );
  }, [recipes, search, catFilter, favOnly]);

  const openCreateRecipe = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setCategory('Dinner');
    setCoverColor(COVER_COLORS[0]);
    setPrepMin('15');
    setCookMin('20');
    setServings('2');
    setCalories('');
    setIngredientsText('');
    setInstructionsText('');
    setTagsText('');
    setModalOpen(true);
  };

  const openEditRecipe = (r: Recipe) => {
    setEditing(r);
    setName(r.name);
    setDescription(r.description || '');
    setCategory(r.category);
    setCoverColor(r.coverColor);
    setPrepMin(String(r.prepMinutes));
    setCookMin(String(r.cookMinutes));
    setServings(String(r.servings));
    setCalories(r.calories ? String(r.calories) : '');
    setIngredientsText(r.ingredients.map((i) => `${i.quantity} | ${i.name} | ${i.category}`).join('\n'));
    setInstructionsText(r.instructions.join('\n'));
    setTagsText(r.tags.join(', '));
    setModalOpen(true);
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const ingredients: RecipeIngredient[] = ingredientsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 50)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length >= 2) {
          return { quantity: parts[0], name: parts[1], category: parts[2] || 'Pantry' };
        }
        return { quantity: '1', name: line, category: 'Pantry' };
      });
    const instructions = instructionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 40);
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);

    await saveRecipe(
      {
        name: name.trim().slice(0, 160),
        description: description.trim().slice(0, 600),
        category,
        coverColor,
        prepMinutes: Math.max(0, Number(prepMin) || 0),
        cookMinutes: Math.max(0, Number(cookMin) || 0),
        servings: Math.max(1, Number(servings) || 1),
        calories: calories ? Math.max(0, Number(calories) || 0) : undefined,
        favorite: editing?.favorite ?? false,
        ingredients,
        instructions,
        tags,
      },
      editing?.id
    );
    setModalOpen(false);
  };

  const toggleFavorite = async (r: Recipe) => {
    await saveRecipe(
      {
        name: r.name,
        description: r.description,
        category: r.category,
        coverColor: r.coverColor,
        prepMinutes: r.prepMinutes,
        cookMinutes: r.cookMinutes,
        servings: r.servings,
        calories: r.calories,
        favorite: !r.favorite,
        ingredients: r.ingredients,
        instructions: r.instructions,
        tags: r.tags,
        notes: r.notes,
      },
      r.id
    );
  };

  const generateShoppingList = async () => {
    const existingNames = new Set(shoppingItems.map((i) => i.name.toLowerCase()));
    let added = 0;
    for (const plan of mealPlans) {
      const rec = recipes.find((r) => r.id === plan.recipeId);
      if (!rec) continue;
      for (const ing of rec.ingredients) {
        if (!existingNames.has(ing.name.toLowerCase())) {
          existingNames.add(ing.name.toLowerCase());
          await saveShoppingItem({
            name: ing.name.slice(0, 120),
            quantity: (ing.quantity || '1').slice(0, 60),
            category: ing.category || 'Produce',
            checked: false,
            fromRecipeId: rec.id,
          });
          added++;
        }
      }
    }
    notify(added > 0 ? `Added ${added} items from your meal plan` : 'Shopping list is already up to date', 'info');
    setTab('shopping');
  };

  const handleAddShopItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) return;
    await saveShoppingItem({
      name: shopName.trim().slice(0, 120),
      quantity: shopQty.trim().slice(0, 60) || '1',
      category: shopCat,
      checked: false,
    });
    setShopName('');
    setShopQty('1');
  };

  const groupedShopping = useMemo(() => {
    const map = new Map<string, typeof shoppingItems>();
    for (const item of shoppingItems) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [shoppingItems]);

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl sm:text-4xl text-ink tracking-tight">
            Meals & recipes
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Nourishing favorites, your weekly kitchen plan, and an organized market list.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-full bg-sand">
            {[
              { id: 'recipes' as const, label: 'Recipes' },
              { id: 'planner' as const, label: 'Meal plan' },
              { id: 'shopping' as const, label: `Shopping (${shoppingItems.filter((i) => !i.checked).length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  tab === t.id ? 'bg-card text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'recipes' && (
            <button type="button" onClick={openCreateRecipe} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              Recipe
            </button>
          )}
          {tab === 'planner' && (
            <button type="button" onClick={() => void generateShoppingList()} className={secondaryBtnClass}>
              <ShoppingBasket className="w-4 h-4" />
              Generate list
            </button>
          )}
        </div>
      </header>

      {tab === 'recipes' && (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search recipes or tags..."
                className={`${inputClass} pl-10`}
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | RecipeCategory)}
              className="rounded-xl bg-card border border-line px-4 py-2.5 text-sm text-ink"
            >
              <option value="all">All categories</option>
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-colors ${
                favOnly ? 'bg-dusty-pink border-[#CF9990] text-ink' : 'bg-card border-line text-ink-muted'
              }`}
            >
              <Heart className={`w-4 h-4 ${favOnly ? 'fill-[#B87A6D] text-[#B87A6D]' : ''}`} />
              Favorites
            </button>
          </div>

          {filteredRecipes.length === 0 ? (
            <EmptyState
              title="No recipes found"
              description="Save cozy breakfasts, comforting soups, and weeknight staples in one place."
              actionLabel="Add recipe"
              onAction={openCreateRecipe}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredRecipes.map((r) => (
                <article key={r.id} className="daybloom-card overflow-hidden flex flex-col">
                  <div
                    className="h-32 p-5 flex flex-col justify-between"
                    style={{ backgroundColor: r.coverColor }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#49463F]/80">{r.category}</span>
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(r)}
                        aria-label="Toggle favorite"
                        className="w-8 h-8 rounded-full bg-white/65 flex items-center justify-center text-[#49463F]"
                      >
                        <Heart className={`w-4 h-4 ${r.favorite ? 'fill-[#B87A6D] text-[#B87A6D]' : ''}`} />
                      </button>
                    </div>
                    <h3 className="font-editorial text-2xl text-[#3C3933] leading-tight line-clamp-1">
                      {r.name}
                    </h3>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      {r.description && <p className="text-sm text-ink-muted line-clamp-2">{r.description}</p>}
                      <div className="flex items-center gap-4 text-xs text-ink-muted tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {r.prepMinutes + r.cookMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {r.servings} servings
                        </span>
                        {r.calories ? <span>{r.calories} kcal</span> : null}
                      </div>
                      {r.ingredients.length > 0 && (
                        <p className="text-xs text-ink-muted">
                          {r.ingredients.length} ingredients · {r.instructions.length} steps
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1 pt-3 border-t border-line">
                      <button
                        type="button"
                        onClick={() => openEditRecipe(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs text-ink-muted hover:bg-sand hover:text-ink"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(r)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs text-ink-muted hover:bg-sand hover:text-[#B25C4F]"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'planner' && (
        <section className="daybloom-card overflow-x-auto p-5">
          <div className="grid grid-cols-[100px_repeat(7,minmax(130px,1fr))] gap-2 min-w-[980px]">
            <div />
            {weekDays.map((d) => (
              <div key={dateKey(d)} className="text-center pb-2">
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">{format(d, 'EEE')}</p>
                <p className="font-editorial text-xl text-ink tabular-nums">{format(d, 'd')}</p>
              </div>
            ))}

            {MEAL_SLOTS.map((slot) => (
              <React.Fragment key={slot}>
                <div className="flex items-center text-xs font-medium text-ink-muted pr-2">
                  {slot}
                </div>
                {weekDays.map((d) => {
                  const dk = dateKey(d);
                  const assigned = mealPlans.find((m) => m.date === dk && m.slot === slot);
                  return (
                    <div
                      key={`${dk}_${slot}`}
                      className="min-h-[76px] rounded-xl border border-line bg-cream/60 p-2 flex flex-col justify-between"
                    >
                      {assigned ? (
                        <>
                          <p className="text-xs font-medium text-ink line-clamp-2 leading-snug">
                            {assigned.recipeName}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => setAssignTarget({ date: dk, slot })}
                              className="text-[10px] text-ink-muted hover:text-ink"
                            >
                              Swap
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteMealPlan(assigned.id)}
                              className="text-[10px] text-[#B25C4F] hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAssignTarget({ date: dk, slot })}
                          className="w-full h-full flex items-center justify-center text-xs text-ink-muted/70 hover:text-ink transition-colors"
                        >
                          + Plan
                        </button>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </section>
      )}

      {tab === 'shopping' && (
        <div className="space-y-5">
          <form onSubmit={(e) => void handleAddShopItem(e)} className="daybloom-card p-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Add grocery item..."
              className={`${inputClass} sm:col-span-5`}
            />
            <input
              type="text"
              value={shopQty}
              onChange={(e) => setShopQty(e.target.value)}
              placeholder="Qty (e.g. 2 bunches)"
              className={`${inputClass} sm:col-span-2`}
            />
            <select
              value={shopCat}
              onChange={(e) => setShopCat(e.target.value)}
              className={`${inputClass} sm:col-span-3`}
            >
              {GROCERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <button type="submit" className={`${primaryBtnClass} sm:col-span-2`}>
              Add
            </button>
          </form>

          {groupedShopping.length === 0 ? (
            <EmptyState
              title="Your market list is empty"
              description="Add items manually or generate your list automatically from your weekly meal plan."
              actionLabel="Generate from meal plan"
              onAction={() => void generateShoppingList()}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groupedShopping.map(([cat, items]) => (
                <div key={cat} className="daybloom-card p-5 space-y-3">
                  <h3 className="font-editorial text-xl text-ink">{cat}</h3>
                  <ul className="space-y-2">
                    {items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void saveShoppingItem(
                              {
                                name: item.name,
                                quantity: item.quantity,
                                category: item.category,
                                checked: !item.checked,
                                fromRecipeId: item.fromRecipeId,
                              },
                              item.id
                            )
                          }
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                              item.checked ? 'bg-[#789783] border-[#789783] text-white' : 'border-ink-muted/40'
                            }`}
                          >
                            {item.checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className={`text-sm truncate ${item.checked ? 'line-through text-ink-muted' : 'text-ink'}`}>
                            {item.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-ink-muted tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => void deleteShoppingItem(item.id)}
                            aria-label="Remove item"
                            className="text-ink-muted hover:text-[#B25C4F]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Recipe Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit recipe' : 'New recipe'} maxWidth="max-w-xl">
        <form onSubmit={(e) => void handleSaveRecipe(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Recipe name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as RecipeCategory)} className={inputClass}>
                {RECIPE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Short description</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelClass}>Prep (min)</label>
              <input type="number" min="0" value={prepMin} onChange={(e) => setPrepMin(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Cook (min)</label>
              <input type="number" min="0" value={cookMin} onChange={(e) => setCookMin(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Servings</label>
              <input type="number" min="1" value={servings} onChange={(e) => setServings(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            <div>
              <label className={labelClass}>Calories</label>
              <input type="number" min="0" value={calories} onChange={(e) => setCalories(e.target.value)} placeholder="Optional" className={`${inputClass} tabular-nums`} />
            </div>
          </div>
          <div>
            <label className={labelClass}>Ingredients (one per line: qty | name | category)</label>
            <textarea
              rows={4}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder={'1 cup | Rolled oats | Pantry\n2 | Fresh figs | Produce'}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Instructions (one step per line)</label>
            <textarea
              rows={4}
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              placeholder="Simmer oats gently for 8 minutes."
              className={inputClass}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-2">
              {COVER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCoverColor(c)}
                  className={`w-7 h-7 rounded-lg border-2 ${coverColor === c ? 'border-ink' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button type="submit" className={primaryBtnClass}>
              Save recipe
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Meal Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Plan ${assignTarget?.slot || ''}`}
        description={assignTarget?.date}
        maxWidth="max-w-sm"
      >
        {recipes.length === 0 ? (
          <div className="text-center py-4 space-y-3">
            <UtensilsCrossed className="w-6 h-6 text-ink-muted mx-auto" />
            <p className="text-sm text-ink-muted">Save a recipe first to assign it here.</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {recipes.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={async () => {
                  if (!assignTarget) return;
                  await saveMealPlan({
                    date: assignTarget.date,
                    slot: assignTarget.slot,
                    recipeId: r.id,
                    recipeName: r.name,
                  });
                  setAssignTarget(null);
                }}
                className="w-full text-left p-3 rounded-xl bg-sand/60 hover:bg-sand transition-colors flex items-center justify-between"
              >
                <span className="text-sm font-medium text-ink truncate">{r.name}</span>
                <span className="text-xs text-ink-muted shrink-0 ml-2">{r.category}</span>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete recipe?"
        message={`Remove "${deleting?.name}" from your recipe library?`}
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          if (deleting) await deleteRecipe(deleting.id);
        }}
      />
    </div>
  );
}
