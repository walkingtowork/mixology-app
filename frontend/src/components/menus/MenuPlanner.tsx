import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  activateMenu, addMenuItem, deleteMenu, fetchMenu, fetchMenus, fetchRecipes, removeMenuItem, reorderMenuItems,
} from '../../services/cocktailsApi';
import type { LibraryRecipe, Menu, MenuItem, Recipe } from '../../types/cocktails';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import ConfirmModal from '../ui/ConfirmModal';
import LoadingSpinner from '../ui/LoadingSpinner';
import AddPanel, { type AddFilters } from './AddPanel';
import LookPanel from './LookPanel';
import PlannerDrinks from './PlannerDrinks';
import PlannerHeader from './PlannerHeader';
import PlannerNotes from './PlannerNotes';
import RecipeSheet from './RecipeSheet';
import SharePanel from './SharePanel';
import { sameCorners } from './looks';
import type { Corners } from './menuPalettes';
import { plannerTabs, rememberTab, rememberedTab, startingTab, withAdded, type PlannerTab } from './planner';
import './MenuPlanner.css';

/**
 * /menus/:id. The menu's drinks, with a working panel beside them: Add (your recipes), Look
 * and Share. On a phone the drinks are a tab of their own. Each menu reopens on the tab it
 * was left on.
 */
export default function MenuPlanner() {
  const { id } = useParams<{ id: string }>();
  return <Planner key={id} menuId={Number(id)} />;
}

function Planner({ menuId }: { menuId: number }) {
  const navigate = useNavigate();
  const phone = useMediaQuery(PHONE_QUERY);
  const [menu, setMenu] = useState<Menu | null>(null);
  /** The live menu this one would replace: its name, null for none, undefined when not known. */
  const [otherLive, setOtherLive] = useState<string | null>();
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const removing = useRef(new Set<number>());
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recipes, setRecipes] = useState<LibraryRecipe[] | null>(null);
  const [recipesFailed, setRecipesFailed] = useState(false);
  const [filters, setFilters] = useState<AddFilters>({ q: '', canMake: true });
  const [adding, setAdding] = useState<Set<number>>(new Set());

  const [picked, setPicked] = useState<PlannerTab | null>(() => rememberedTab(menuId));
  const [sheet, setSheet] = useState<{ recipeId: number | null } | null>(null);
  const [asking, setAsking] = useState<'live' | 'delete' | null>(null);
  const [goingLive, setGoingLive] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  const openedFrom = useRef<Element | null>(null);

  useEffect(() => {
    let ignore = false;
    fetchMenu(menuId)
      .then(m => { if (!ignore) setMenu(m); })
      .catch(() => { if (!ignore) setLoadFailed(true); });
    // Only for the question before going live; without it, the question is asked anyway.
    fetchMenus()
      .then(all => { if (!ignore) setOtherLive(all.find(m => m.is_active && m.id !== menuId)?.name ?? null); })
      .catch(() => {});
    return () => { ignore = true; };
  }, [menuId]);

  // A look being tried out, kept here so other tabs don't lose it. Closing or reloading asks first.
  const [lookDraft, setLookDraft] = useState<Corners | null>(null);
  const lookUnsaved = Boolean(menu && lookDraft && !sameCorners(lookDraft, menu));
  useEffect(() => {
    if (!lookUnsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [lookUnsaved]);

  const loadRecipes = useCallback(() => {
    setRecipesFailed(false);
    fetchRecipes().then(setRecipes).catch(() => setRecipesFailed(true));
  }, []);
  useEffect(() => {
    let ignore = false;
    fetchRecipes()
      .then(rs => { if (!ignore) setRecipes(rs); })
      .catch(() => { if (!ignore) setRecipesFailed(true); });
    return () => { ignore = true; };
  }, []);

  const setItems = (change: (items: MenuItem[]) => MenuItem[]) =>
    setMenu(m => (m ? { ...m, items: change(m.items) } : m));

  const add = async (recipe: Pick<Recipe, 'id' | 'name'>) => {
    setAdding(s => new Set(s).add(recipe.id));
    setError(null);
    try {
      const answer = await addMenuItem(menuId, recipe.id);
      setItems(items => withAdded(items, answer, recipe.id));
    } catch {
      setError(`${recipe.name} wasn't added. Try again.`);
    } finally {
      setAdding(s => { const next = new Set(s); next.delete(recipe.id); return next; });
    }
  };

  const remove = async (item: MenuItem) => {
    if (removing.current.has(item.id)) return;   // a double click
    removing.current.add(item.id);
    setError(null);
    try {
      await removeMenuItem(item.id);
      setItems(items => items.filter(i => i.id !== item.id));
    } catch {
      setError(`${item.recipe.name} wasn't removed. Try again.`);
    } finally {
      removing.current.delete(item.id);
    }
  };

  const reorder = async (items: MenuItem[]) => {
    const ordered = items.map((item, order) => ({ ...item, order }));
    setItems(() => ordered);
    setError(null);
    try {
      await reorderMenuItems(menuId, ordered.map(({ id, order }) => ({ id, order })));
    } catch {
      setError("The new order didn't save.");
      // Show what the server has, if it can be asked.
      fetchMenu(menuId).then(m => setItems(() => m.items)).catch(() => {});
    }
  };

  const goLive = async () => {
    setAsking(null);
    setGoingLive(true);
    setError(null);
    try {
      const { is_active, is_published } = await activateMenu(menuId);
      setMenu(m => (m ? { ...m, is_active, is_published } : m));
      setOtherLive(null);
    } catch {
      setError("The menu didn't go live. Try again.");
    } finally {
      setGoingLive(false);
    }
  };

  const removeMenu = async () => {
    setAsking(null);
    try {
      await deleteMenu(menuId);
      rememberTab(menuId, null);
      navigate('/menus', { replace: true });
    } catch {
      setError("The menu wasn't deleted. Try again.");
    }
  };

  const openSheet = (recipeId: number | null) => {
    openedFrom.current = document.activeElement;
    setSheet({ recipeId });
  };
  const closeSheet = useCallback(() => setSheet(null), []);
  // Once the drawer has closed, focus returns to the button that opened it.
  useEffect(() => {
    if (sheet) return;
    if (openedFrom.current instanceof HTMLElement && openedFrom.current.isConnected) {
      openedFrom.current.focus({ preventScroll: true });
    }
    openedFrom.current = null;
  }, [sheet]);

  const onRecipeSaved = (saved: Recipe) => {
    const isNew = !sheet?.recipeId;
    setSheet(null);
    setRecipes(rs => rs && (isNew ? [...rs, { ...saved, menus: [] }] : rs.map(r => (r.id === saved.id ? { ...r, ...saved } : r))));
    if (isNew) void add(saved);
    else setItems(items => items.map(i => (i.recipe.id === saved.id ? { ...i, recipe: saved } : i)));
  };

  if (loadFailed) {
    return (
      <div className="page page--narrow">
        <p role="alert" className="form-error">This menu didn't load. It may have been deleted.</p>
        <Link to="/menus">‹ All menus</Link>
      </div>
    );
  }
  if (!menu) return <LoadingSpinner label="Loading the menu…" />;

  const tab = startingTab(picked, phone, menu.items.length > 0);
  const choose = (next: PlannerTab) => { setPicked(next); rememberTab(menuId, next); };
  const shownTabs = plannerTabs(phone);

  const onTabKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const at = shownTabs.findIndex(t => t.id === tab);
    const next = shownTabs[(at + step + shownTabs.length) % shownTabs.length].id;
    choose(next);
    tabs.current?.querySelector<HTMLElement>(`#planner-tab-${next}`)?.focus();
  };

  const drinks = (
    <>
      <PlannerDrinks items={menu.items} onReorder={reorder} onRemove={remove} onEdit={r => openSheet(r.id)} />
      <PlannerNotes menu={menu} draft={notesDraft} onDraft={setNotesDraft} onSaved={notes => setMenu(m => (m ? { ...m, notes } : m))} />
    </>
  );

  return (
    <>
      <div className={`planner${tab === 'look' ? ' planner--look' : ''}`} inert={sheet !== null}>
        <section className="planner-main" aria-label="Menu">
          <PlannerHeader
            menu={menu}
            goingLive={goingLive}
            onGoLive={() => (otherLive === null ? void goLive() : setAsking('live'))}
            onRenamed={name => setMenu(m => (m ? { ...m, name } : m))}
            onDelete={() => setAsking('delete')}
          />
          {error && <p role="alert" className="form-error">{error}</p>}
          {!phone && drinks}
        </section>

        <section className="planner-side" aria-label="Work on this menu">
          <div className="planner-tabs" role="tablist" aria-label="Work on this menu" ref={tabs} onKeyDown={onTabKey}>
            {shownTabs.map(t => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`planner-tab-${t.id}`}
                aria-selected={t.id === tab}
                aria-controls="planner-panel"
                tabIndex={t.id === tab ? 0 : -1}
                onClick={() => choose(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="planner-panel" role="tabpanel" id="planner-panel" aria-labelledby={`planner-tab-${tab}`} key={tab}>
            {tab === 'drinks' && drinks}
            {tab === 'add' && (
              <AddPanel
                recipes={recipes}
                failed={recipesFailed}
                onRetry={loadRecipes}
                onMenu={new Set(menu.items.map(i => i.recipe.id))}
                adding={adding}
                filters={filters}
                onFilters={setFilters}
                onAdd={add}
                onNew={() => openSheet(null)}
              />
            )}
            {tab === 'look' && (
              <LookPanel
                menu={menu}
                draft={lookDraft}
                onDraft={setLookDraft}
                onSaved={look => setMenu(m => (m ? { ...m, ...look } : m))}
              />
            )}
            {tab === 'share' && <SharePanel menu={menu} />}
          </div>
        </section>
      </div>

      {sheet && <RecipeSheet recipeId={sheet.recipeId} onClose={closeSheet} onSaved={onRecipeSaved} />}

      {asking === 'live' && (
        <ConfirmModal
          title={`Make ${menu.name} the live menu?`}
          message={otherLive
            ? `${otherLive} is live now. Guests will no longer be able to order from it.`
            : 'If another menu is live, guests will no longer be able to order from it.'}
          confirmLabel="Go live"
          onConfirm={goLive}
          onCancel={() => setAsking(null)}
        />
      )}
      {asking === 'delete' && (
        <ConfirmModal
          title={`Delete ${menu.name}?`}
          message="The menu, its orders and its stats will be gone for good. Your recipes stay."
          confirmLabel="Delete menu"
          danger
          onConfirm={removeMenu}
          onCancel={() => setAsking(null)}
        />
      )}
    </>
  );
}
