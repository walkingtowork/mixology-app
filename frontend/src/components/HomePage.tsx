import { useState, useEffect } from 'react';
import { fetchRecipes, fetchIngredients, fetchCategories } from '../services/cocktailsApi';
import GlassIcon from './ui/GlassIcon';
import StatCard from './ui/StatCard';
import './HomePage.css';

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
          <span className="home-halo"><GlassIcon glass="martini" size={48} tooltip={false} /></span>
          <h1 className="home-title">What are we making tonight?</h1>
          <span className="home-halo"><GlassIcon glass="coupe" size={48} tooltip={false} /></span>
        </div>
      </div>

      <div className="home-stats">
        <StatCard to="/recipes" value={counts?.recipes ?? '—'} label="Recipes" />
        <StatCard to="/ingredients" value={counts?.ingredients ?? '—'} label="Ingredients" />
        <StatCard to="/categories" value={counts?.categories ?? '—'} label="Categories" />
      </div>

      <div className="home-glasses" aria-hidden="true">
        {(['rocks', 'collins', 'champagne_flute', 'hurricane', 'old_fashioned'] as const).map(g => (
          <GlassIcon key={g} glass={g} size={44} tooltip={false} />
        ))}
      </div>
    </div>
  );
}
