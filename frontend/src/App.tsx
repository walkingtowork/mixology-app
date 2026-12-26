import { Routes, Route, useParams } from 'react-router-dom';
import IngredientList from './components/IngredientList';
import IngredientDetail from './components/IngredientDetail';
import RecipeDetail from './components/recipes/RecipeDetail';
import RecipeLibrary from './components/recipes/RecipeLibrary';
import RecipeEditor from './components/recipes/RecipeEditor';
import RecipeImport from './components/recipes/RecipeImport';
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
import PersonalInfoPage from './components/auth/PersonalInfoPage';
import AuthProvider from './auth/AuthProvider';
import RequireAuth from './auth/RequireAuth';
import AppShell from './components/layout/AppShell';

const RecipeDetailWrapper = () => <RecipeDetail key={useParams().id} />;
const IngredientDetailWrapper = () => <IngredientDetail />;

/** The pages behind sign-in, inside the app's navigation. */
function SignedInApp() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        {/* The library keeps its list mounted while recipes open beside it. */}
        <Route path="/recipes" element={<RecipeLibrary />}>
          <Route path=":id" element={<RecipeDetailWrapper />} />
        </Route>
        <Route path="/recipes/new" element={<RecipeEditor />} />
        <Route path="/recipes/import" element={<RecipeImport />} />
        <Route path="/recipes/:id/edit" element={<RecipeEditor />} />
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
    </AppShell>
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
              <Route path="*" element={<RequireAuth><SignedInApp /></RequireAuth>} />
            </Routes>
          </AuthProvider>
        }
      />
    </Routes>
  );
}

export default App;
