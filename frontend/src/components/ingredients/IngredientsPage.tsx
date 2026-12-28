import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useMatch, useNavigate, useOutlet } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useListParams } from '../../hooks/useListParams';
import Bottle from './Bottle';
import IngredientListView from './IngredientListView';
import IngredientsDrawer from './IngredientsDrawer';
import IngredientsHead from './IngredientsHead';
import IngredientTable from './IngredientTable';
import { readFilters, writeFilters } from './ingredients';
import type { IngredientsContext } from './ingredientsContext';
import { useIngredientsData } from './useIngredientsData';
import './IngredientsPage.css';

/**
 * /ingredients: one page, two views of the same bar (List, Table; Shelves comes in 5b),
 * sharing search, filters and data. The view is in the address (?view=table).
 *
 * An ingredient, "New ingredient" and the categories open as child routes: beside the list,
 * like the recipe library, or as a drawer over the table. Either way the page stays mounted,
 * so its scroll position, filters and ticked rows survive. A phone has the list only, and
 * shows it or the open panel.
 */
export default function IngredientsPage() {
  const phone = useMediaQuery(PHONE_QUERY);
  const navigate = useNavigate();
  const { filters, update, search } = useListParams(readFilters, writeFilters);
  const view = phone ? 'list' : filters.view;
  const { data, error, reload, retry, save, setOnBuyList, onCreated, removeIngredient } = useIngredientsData();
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

  if (view === 'table') {
    return (
      <div className="ingredients-table-page">
        {head}
        <IngredientTable
          data={data}
          error={error}
          retry={retry}
          filters={filters}
          update={update}
          selectedId={selectedId}
          search={search}
          save={save}
          setOnBuyList={setOnBuyList}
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
    <div className="library">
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
