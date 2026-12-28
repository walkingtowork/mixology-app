import { useState, useEffect } from 'react';
import { fetchRecipes, fetchIngredients, fetchCategories } from '../services/cocktailsApi';
import type { GlassType } from '../types/cocktails';
import ActiveMenu from './ActiveMenu';
import GlassIcon from './ui/GlassIcon';
import StatCard from './ui/StatCard';
import './HomePage.css';

/** Decoration only: the glasses beside the greeting, and the row under the counts. */
const HERO_GLASSES: [GlassType, GlassType] = ['martini', 'coupe'];
const FOOTER_GLASSES: GlassType[] = ['rocks', 'collins', 'champagne_flute', 'hurricane', 'old_fashioned'];

export default function HomePage() {
  const [counts, setCounts] = useState<{ recipes: number; ingredients: number; categories: number } | null>(null);

  useEffect(() => {
    Promise.all([fetchRecipes(), fetchIngredients(), fetchCategories()])
      .then(([recipes, ingredients, categories]) =>
        setCounts({ recipes: recipes.length, ingredients: ingredients.length, categories: categories.length })
      )
      .catch(() => setCounts({ recipes: 0, ingredients: 0, categories: 0 }));
  }, []);

  return (
    <div className="home-page">
      <div className="home-hero">
        <div className="home-title-row">
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[0]} size={48} tooltip={false} /></span>
          <h1 className="home-title">What are we making tonight?</h1>
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[1]} size={48} tooltip={false} /></span>
        </div>
      </div>

      <ActiveMenu />

      <div className="home-stats">
        <StatCard to="/recipes" value={counts?.recipes ?? '—'} label="Recipes" />
        <StatCard to="/ingredients" value={counts?.ingredients ?? '—'} label="Ingredients" />
        <StatCard to="/ingredients/categories" value={counts?.categories ?? '—'} label="Categories" />
      </div>

      <div className="home-glasses" aria-hidden="true">
        {FOOTER_GLASSES.map(g => (
          <GlassIcon key={g} glass={g} size={44} tooltip={false} />
        ))}
      </div>
    </div>
  );
}
