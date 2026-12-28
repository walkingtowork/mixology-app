import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useMatch, useNavigate, useOutlet } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useListParams } from '../../hooks/useListParams';
import Bottle from './Bottle';
import IngredientListView from './IngredientListView';
import IngredientsDrawer from './IngredientsDrawer';
import IngredientShelves from './IngredientShelves';
import IngredientsHead from './IngredientsHead';
import IngredientTable from './IngredientTable';
import { applyFilters, readFilters, writeFilters } from './ingredients';
import type { IngredientsContext } from './ingredientsContext';
import { useIngredientsData } from './useIngredientsData';
import { useTickedIngredients } from './useTickedIngredients';
import './IngredientsPage.css';

/**
 * /ingredients: one page, three views of the same bar (List, Table, Shelves), sharing
 * search, filters, data and ticks. The view is in the address (?view=table).
 *
 * An ingredient, "New ingredient" and the categories open as child routes: beside the list,
 * like the recipe library, or as a drawer over the table or shelves. Either way the page
 * stays mounted, so its scroll position, filters and ticks survive. A phone has the list and
 * the shelves, and shows one of them or the open panel.
 */
export default function IngredientsPage() {
  const phone = useMediaQuery(PHONE_QUERY);
  const navigate = useNavigate();
  const { filters, update, search } = useListParams(readFilters, writeFilters);
  const view = phone && filters.view === 'table' ? 'list' : filters.view;
  const { data, error, reload, retry, save, setOnBuyList, onCreated, removeIngredient } = useIngredientsData();
  const shown = data
    ? applyFilters(data.ingredients, filters, id => data.buyList.has(id), view === 'table' ? { key: filters.sort, desc: filters.desc } : undefined)
    : [];
  const ticks = useTickedIngredients({ data, shown, save, setOnBuyList });
  const closeTo = useMemo(() => ({ pathname: '/ingredients', search }), [search]);

  const onDeleted = useCallback((deleted: number) => {
    removeIngredient(deleted);
    navigate(closeTo, { state: { backToList: true } });
  }, [removeIngredient, navigate, closeTo]);

  const context: IngredientsContext = {
    ingredients: data?.ingredients ?? null,
    categories: data?.categories ?? [],
    buyList: data?.buyList ?? new Map(),
    phone,
    listSearch: search,
    closeTo,
    save,
    setOnBuyList,
    onCreated,
    onDeleted,
    reload,
  };
  const panel = useOutlet(context);
  const match = useMatch('/ingredients/:id');
  const selectedId = match && /^\d+$/.test(match.params.id ?? '') ? Number(match.params.id) : null;

  const openId = match?.params.id;
  const panelLabel = openId === 'categories' ? 'Categories' : openId === 'new' ? 'New ingredient' : 'Ingredient';
  const panelBox = useRef<HTMLElement>(null);
  // A newly opened panel starts at its top: the panel's column, or the page on a phone.
  useLayoutEffect(() => {
    if (!openId) return;
    if (phone) window.scrollTo?.(0, 0);
    else if (panelBox.current) panelBox.current.scrollTop = 0;
  }, [openId, phone]);

  const head = (
    <IngredientsHead
      ingredients={data?.ingredients ?? null}
      categories={data?.categories ?? []}
      buyList={data?.buyList ?? new Map()}
      filters={filters}
      update={update}
      view={view}
      phone={phone}
      search={search}
    />
  );

  // The two layouts are keyed so that one leaves the page whole. Otherwise React reuses the
  // <div> and takes the head out first, and the scroll position is saved from a shorter page.
  if (view !== 'list' && !(phone && panel)) {
    const View = view === 'table' ? IngredientTable : IngredientShelves;
    return (
      <div key="wide" className="ingredients-wide">
        {head}
        <View
          data={data}
          error={error}
          retry={retry}
          filters={filters}
          update={update}
          shown={shown}
          ticks={ticks}
          selectedId={selectedId}
          search={search}
        />
        {panel && openId && (
          <IngredientsDrawer label={panelLabel} openId={openId} closeTo={closeTo}>{panel}</IngredientsDrawer>
        )}
      </div>
    );
  }

  const showList = !phone || !panel;
  const showPanel = !phone || Boolean(panel);
  return (
    <div key="library" className="library">
      {showList && (
        <section className="library-list" aria-label="Ingredient list">
          {head}
          <IngredientListView
            ingredients={data?.ingredients ?? null}
            buyList={data?.buyList ?? new Map()}
            error={error}
            retry={retry}
            filters={filters}
            update={update}
            selectedId={selectedId}
            search={search}
            phone={phone}
          />
        </section>
      )}
      {showPanel && (
        <section className="library-detail" aria-label={panelLabel} ref={panelBox}>
          {panel ?? <NothingOpen />}
        </section>
      )}
    </div>
  );
}

function NothingOpen() {
  return (
    <div className="library-nothing">
      <span className="library-nothing-tile"><Bottle level={75} size={72} /></span>
      <h2 className="section-title">Pick an ingredient</h2>
      <p className="muted">Choose one from the list to see how much is left and where it's used.</p>
    </div>
  );
}
