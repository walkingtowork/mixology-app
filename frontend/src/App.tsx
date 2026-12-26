import { useState, useEffect } from 'react';
import { Routes, Route, NavLink, Link, useParams } from 'react-router-dom';
import IngredientList from './components/IngredientList';
import IngredientDetail from './components/IngredientDetail';
import RecipeList from './components/RecipeList';
import RecipeDetail from './components/RecipeDetail';
import RecipeForm from './components/RecipeForm';
import CategoryList from './components/CategoryList';
import HomePage from './components/HomePage';
import MenuList from './components/menus/MenuList';
import MenuForm from './components/menus/MenuForm';
import MenuDetail from './components/menus/MenuDetail';
import MenuStats from './components/menus/MenuStats';
import PublicMenu from './components/menus/PublicMenu';
import OrdersPage from './components/orders/OrdersPage';
import SignupPage from './components/auth/SignupPage';
import LoginPage from './components/auth/LoginPage';
import ForgotPasswordPage from './components/auth/ForgotPasswordPage';
import ResetPasswordPage from './components/auth/ResetPasswordPage';
import AccountMenu from './components/auth/AccountMenu';
import PersonalInfoPage from './components/auth/PersonalInfoPage';
import AuthProvider from './auth/AuthProvider';
import RequireAuth from './auth/RequireAuth';
import { fetchOrders } from './services/cocktailsApi';
import { PHONE_QUERY, useMediaQuery } from './hooks/useMediaQuery';
import './App.css';

const RecipeDetailWrapper = () => <RecipeDetail key={useParams().id} />;
const RecipeFormWrapper = () => <RecipeForm />;
const IngredientDetailWrapper = () => <IngredientDetail />;

type NavItem = { to: string; label: string; short: string; icon: string; end?: boolean };

// 20×20 stroke icons, drawn in currentColor.
const NAV: NavItem[] = [
  { to: '/', label: 'Home', short: 'Home', icon: 'M3 9.5L10 3.5L17 9.5V17H3Z', end: true },
  { to: '/recipes', label: 'Recipes', short: 'Recipes', icon: 'M5 3H15V17H5ZM8 7H12M8 10H12' },
  { to: '/ingredients', label: 'Ingredients', short: 'Ingred.', icon: 'M8 2H12V5L14 8V17H6V8L8 5Z' },
  { to: '/categories', label: 'Categories', short: 'Categs.', icon: 'M3 4H9V10H3ZM11 4H17V10H11ZM3 12H9V17H3ZM11 12H17V17H11Z' },
  { to: '/menus', label: 'Menus', short: 'Menus', icon: 'M4 3H16V17H4ZM7 7H13M7 10H13M7 13H11' },
];
const ORDERS_ICON = 'M4 5H16L15 17H5ZM7 5V3.5H13V5';

function NavIcon({ d }: { d: string }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** "Orders" with how many are waiting. The count is its own badge colour, never the active one. */
function OrdersLink({ className, waiting }: { className: string; waiting: number }) {
  return (
    <NavLink
      to="/orders"
      className={({ isActive }) => `${className}${isActive ? ' active' : ''}`}
      aria-label={waiting ? `Orders, ${waiting} waiting` : 'Orders'}
    >
      <NavIcon d={ORDERS_ICON} />
      <span className="nav-label">Orders</span>
      {waiting > 0 && <span className="nav-badge" aria-hidden="true">{waiting}</span>}
    </NavLink>
  );
}

/** The signed-in app: navigation around the pages. Only ever rendered for a signed-in user. */
function AppShell() {
  const [waiting, setWaiting] = useState(0);
  // One set of chrome at a time, so there is one nav and one account menu on the page.
  const phone = useMediaQuery(PHONE_QUERY);

  useEffect(() => {
    fetchOrders({ today: true, fulfilled: false })
      .then(orders => setWaiting(orders.length))
      .catch(() => {});
  }, []);

  return (
    <div className="app">
      {!phone && (
      <nav className="sidebar" aria-label="Main">
        <Link to="/" className="sidebar-brand">
          <BarCartMark />
          <span className="sidebar-wordmark">The Bar Cart</span>
        </Link>
        <Link to="/recipes/new" className="sidebar-new">
          <span aria-hidden="true">+</span><span className="nav-label">New recipe</span>
        </Link>
        <div className="sidebar-links">
          {NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <NavIcon d={item.icon} />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
          <OrdersLink className="nav-item" waiting={waiting} />
        </div>
        <div className="sidebar-account"><AccountMenu placement="up" /></div>
      </nav>
      )}

      {phone && (
      <header className="topbar">
        <Link to="/" className="sidebar-brand">
          <BarCartMark />
          <span className="sidebar-wordmark">The Bar Cart</span>
        </Link>
        <AccountMenu />
      </header>
      )}

      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/recipes" element={<RecipeList />} />
          <Route path="/recipes/new" element={<RecipeFormWrapper />} />
          <Route path="/recipes/:id" element={<RecipeDetailWrapper />} />
          <Route path="/recipes/:id/edit" element={<RecipeFormWrapper />} />
          <Route path="/ingredients" element={<IngredientList />} />
          <Route path="/ingredients/:id" element={<IngredientDetailWrapper />} />
          <Route path="/categories" element={<CategoryList />} />
          <Route path="/menus" element={<MenuList />} />
          <Route path="/menus/new" element={<MenuForm />} />
          <Route path="/menus/:id" element={<MenuDetail />} />
          <Route path="/menus/:id/edit" element={<MenuForm />} />
          <Route path="/menus/:id/stats" element={<MenuStats />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/account" element={<PersonalInfoPage />} />
        </Routes>
      </main>

      {phone && (
      <nav className="tabbar" aria-label="Main">
        {NAV.filter(item => item.to !== '/').map(item => (
          <NavLink key={item.to} to={item.to} className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}>
            <NavIcon d={item.icon} />
            <span className="nav-label">{item.short}</span>
          </NavLink>
        ))}
        <OrdersLink className="tab-item" waiting={waiting} />
        <Link to="/recipes/new" className="tab-item tab-new" aria-label="New recipe">
          <span aria-hidden="true">+</span>
          <span className="nav-label">New</span>
        </Link>
      </nav>
      )}
    </div>
  );
}

/** The little bar cart: a tray on wheels with three bottles. Decorative. */
function BarCartMark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
      <rect x="5" y="10" width="24" height="12" rx="4" fill="var(--accent-butter)" stroke="var(--glass-ink)" strokeWidth="2" />
      <path d="M9 22v4M25 22v4" stroke="var(--glass-ink)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="28" r="2.6" fill="var(--primary)" />
      <circle cx="25" cy="28" r="2.6" fill="var(--primary)" />
      <path d="M12 10V6.5M17 10V4.5M22 10V6.5" stroke="var(--danger)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function App() {
  return (
    <Routes>
      {/* Public share route — no nav, no sign-in, and no session check */}
      <Route path="/share/:shareToken" element={<PublicMenu />} />

      {/* Everything else knows who is signed in */}
      <Route
        path="*"
        element={
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/invite/:token" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password/:uid/:token" element={<ResetPasswordPage />} />
              <Route path="*" element={<RequireAuth><AppShell /></RequireAuth>} />
            </Routes>
          </AuthProvider>
        }
      />
    </Routes>
  );
}

export default App;
