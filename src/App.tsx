import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import Landing from "./pages/Landing";
import Auth from "./pages/Auth";
import InstallPWA from "./components/InstallPWA";
import MovedNotice from "./components/MovedNotice";
import UpdatePrompt from "./components/UpdatePrompt";
import { isNativeApp } from "./lib/nativeApp";
import { DELETE_ACCOUNT_PATH, HELP_PATH, OLD_HOST, PRIVACY_PATH, SIGN_UP_PATH } from "./lib/site";

// Loaded on demand, so that the home page stays light
const Index = lazy(() => import("./pages/Index"));
const TradesInfo = lazy(() => import("./pages/TradesInfo"));
const StatsInfo = lazy(() => import("./pages/StatsInfo"));
const Admin = lazy(() => import("./pages/Admin"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Help = lazy(() => import("./pages/Help"));
const Privacy = lazy(() => import("./pages/Privacy"));
const DeleteAccount = lazy(() => import("./pages/DeleteAccount"));
const NotFound = lazy(() => import("./pages/NotFound"));

const PageLoading = () => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-gold border-t-transparent rounded-full animate-spin" />
  </div>
);

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoading />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const { state } = useLocation(); // the page that asked to sign in, if any
  if (loading) return null;
  if (user) return <Navigate to={state?.from ?? "/dashboard"} replace />;
  return <>{children}</>;
};

const App = () => (
  <TooltipProvider>
    <Toaster />
    <AuthProvider>
      <MovedNotice />
      <BrowserRouter>
        <Suspense fallback={<PageLoading />}>
          <Routes>
            {/* The home page presents the product: whoever has the app goes straight to the journal */}
            <Route path="/" element={isNativeApp() ? <Navigate to="/dashboard" replace /> : <Landing />} />
            <Route path="/trades" element={<TradesInfo />} />
            <Route path="/stats" element={<StatsInfo />} />
            <Route path="/login" element={<AuthRoute><Auth /></AuthRoute>} />
            <Route path={SIGN_UP_PATH} element={<AuthRoute><Auth /></AuthRoute>} />
            <Route path="/auth" element={<AuthRoute><Auth /></AuthRoute>} />
            <Route path={HELP_PATH} element={<Help />} />
            <Route path={PRIVACY_PATH} element={<Privacy />} />
            <Route path={DELETE_ACCOUNT_PATH} element={<DeleteAccount />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/dashboard" element={<ProtectedRoute><Index /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    {!isNativeApp() && window.location.hostname !== OLD_HOST && <InstallPWA />}
    {!isNativeApp() && <UpdatePrompt />}
  </TooltipProvider>
);

export default App;
