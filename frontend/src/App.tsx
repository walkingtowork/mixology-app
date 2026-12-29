import { Navigate, Routes, Route, useParams } from 'react-router-dom';
import RecipeDetail from './components/recipes/RecipeDetail';
import RecipeLibrary from './components/recipes/RecipeLibrary';
import RecipeEditor from './components/recipes/RecipeEditor';
import RecipeImport from './components/recipes/RecipeImport';
import IngredientsPage from './components/ingredients/IngredientsPage';
import IngredientPanel from './components/ingredients/IngredientPanel';
import NewIngredientPanel from './components/ingredients/NewIngredientPanel';
import CategoryManager from './components/ingredients/CategoryManager';
import HomePage from './components/HomePage';
import StarterBarPage from './components/starter/StarterBarPage';
import MenuList from './components/menus/MenuList';
import NewMenu from './components/menus/NewMenu';
import MenuPlanner from './components/menus/MenuPlanner';
import MenuStats from './components/menus/MenuStats';
import PublicMenu from './components/menus/PublicMenu';
import OrdersPage from './components/orders/OrdersPage';
import OrdersProvider from './components/orders/OrdersProvider';
import LookInside from './components/front/LookInside';
import SignupPage from './components/auth/SignupPage';
import LoginPage from './components/auth/LoginPage';
import ForgotPasswordPage from './components/auth/ForgotPasswordPage';
import ResetPasswordPage from './components/auth/ResetPasswordPage';
import AccountPage from './components/auth/AccountPage';
import AuthProvider from './auth/AuthProvider';
import RequireAuth from './auth/RequireAuth';
import AppShell from './components/layout/AppShell';
import PageScroll from './components/layout/PageScroll';

const RecipeDetailWrapper = () => <RecipeDetail key={useParams().id} />;

const MenuEditRedirect = () => <Navigate to={`/menus/${useParams().id}`} replace />;

/** The pages behind sign-in, inside the app's navigation. */
function SignedInApp() {
  return (
    <OrdersProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/starter-bar" element={<StarterBarPage />} />
          {/* The library keeps its list mounted while recipes open beside it. */}
          <Route path="/recipes" element={<RecipeLibrary />}>
            <Route path=":id" element={<RecipeDetailWrapper />} />
          </Route>
          <Route path="/recipes/new" element={<RecipeEditor />} />
          <Route path="/recipes/import" element={<RecipeImport />} />
          <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
          {/* List or table (?view=table), with panels beside the list or in a drawer over the table. */}
          <Route path="/ingredients" element={<IngredientsPage />}>
            <Route path="new" element={<NewIngredientPanel />} />
            <Route path="categories" element={<CategoryManager />} />
            <Route path=":id" element={<IngredientPanel />} />
          </Route>
          {/* Categories moved onto the Ingredients page in the redesign; old links still land. */}
          <Route path="/categories" element={<Navigate to="/ingredients/categories" replace />} />
          <Route path="/menus" element={<MenuList />} />
          <Route path="/menus/new" element={<NewMenu />} />
          <Route path="/menus/:id" element={<MenuPlanner />} />
          {/* A menu is edited in its planner since the redesign; old links still land. */}
          <Route path="/menus/:id/edit" element={<MenuEditRedirect />} />
          <Route path="/menus/:id/stats" element={<MenuStats />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/account" element={<AccountPage />} />
        </Routes>
      </AppShell>
    </OrdersProvider>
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
            <PageScroll />
            <Routes>
              <Route path="/look-inside" element={<LookInside />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/invite/:token" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password/:uid/:token" element={<ResetPasswordPage />} />
              <Route path="*" element={<RequireAuth><SignedInApp /></RequireAuth>} />
            </Routes>
          </AuthProvider>
        }
      />
    </Routes>
  );
}

export default App;
