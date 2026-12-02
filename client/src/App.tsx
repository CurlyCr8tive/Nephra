import React, { useState, useEffect } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Dashboard from "@/pages/Dashboard";
import TrackPage from "@/pages/TrackPage";
import AIChatView from "@/pages/AIChatView";
import TransplantRoadmap from "@/pages/TransplantRoadmap";
import MedicalDocuments from "@/pages/MedicalDocuments";
import JournalPage from "@/pages/JournalPage";
import EducationHub from "@/pages/EducationHub";
import ProfilePage from "@/pages/ProfilePage";
import AdminPage from "@/pages/AdminPage";
import LogHistoryPage from "@/pages/LogHistoryPage";
import OpenLoopsPage from "@/pages/OpenLoopsPage";
import { MyHealthPage, InsightsPage, CarePage, AccessPage, SupportPage } from "@/pages/sections";
import AuthPage from "@/pages/AuthPage";
import NotFound from "@/pages/not-found";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import AppLayout from "@/components/AppLayout";
import OnboardingModal from "@/components/OnboardingModal";

// Main App component with consolidated routing logic (AuthProvider is in main.tsx)
function App() {
  // Get auth state from the hook - should work since AuthProvider is in main.tsx
  const { user, isLoading } = useAuth();

  // Show onboarding modal for new users who haven't completed it yet
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    // Once user loads and onboarding hasn't been completed, show the modal
    if (user && !(user as any).onboardingCompleted) {
      setShowOnboarding(true);
    }
  }, [user?.id, (user as any)?.onboardingCompleted]);

  // Get current URL path
  const [pathname] = useLocation();
  const isAuthPage = pathname === '/auth';
  
  // Check URL for forceLogin parameter (used after logout)
  const urlParams = new URLSearchParams(window.location.search);
  const forceLogin = urlParams.get('forceLogin') === 'true';
  
  // Show a loading spinner while checking auth status
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  // SIMPLIFIED AUTH FLOW:
  // 1. If on auth page and logged in (and not force login), redirect to dashboard
  if (isAuthPage && user && !forceLogin) {
    return <Redirect to="/dashboard" />;
  }
  
  // 2. If not on auth page and not logged in, redirect to auth
  if (!isAuthPage && !user) {
    return <Redirect to="/auth" />;
  }
  
  // Normal routing with TooltipProvider wrapper
  // Auth page doesn't need health alerts
  if (isAuthPage) {
    return (
      <TooltipProvider>
        <Switch>
          <Route path="/auth" component={AuthPage} />
        </Switch>
        <Toaster />
      </TooltipProvider>
    );
  }
  
  // All other routes are wrapped in the AppLayout with health alerts
  return (
    <TooltipProvider>
      <OnboardingModal
        open={showOnboarding}
        onClose={() => setShowOnboarding(false)}
      />
      <AppLayout>
        <Switch>
          <Route path="/today" component={Dashboard} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/health" component={MyHealthPage} />
          <Route path="/insights" component={InsightsPage} />
          <Route path="/care" component={CarePage} />
          <Route path="/access" component={AccessPage} />
          <Route path="/support" component={SupportPage} />
          <Route path="/track" component={TrackPage} />
          <Route path="/log" component={TrackPage} />
          <Route path="/journal" component={JournalPage} />
          <Route path="/transplant" component={TransplantRoadmap} />
          <Route path="/trends" component={TrackPage} />
          <Route path="/documents" component={MedicalDocuments} />
          <Route path="/education" component={EducationHub} />
          <Route path="/profile" component={ProfilePage} />
          <Route path="/chat" component={AIChatView} />
          <Route path="/log-history" component={LogHistoryPage} />
          <Route path="/loops" component={OpenLoopsPage} />
          <Route path="/admin" component={AdminPage} />
          <Route path="/">
            {user ? <Redirect to="/today" /> : <Redirect to="/auth" />}
          </Route>
          <Route component={NotFound} />
        </Switch>
      </AppLayout>
      <Toaster />
    </TooltipProvider>
  );
}

export default App;