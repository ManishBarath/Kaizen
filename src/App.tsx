import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Auth } from './pages/Auth';
import { MonthlyTracker } from './pages/MonthlyTracker';
import { WeeklyPlanner } from './pages/WeeklyPlanner';
import { Goals } from './pages/Goals';
import { Review } from './pages/Review';
import { Whiteboard } from './pages/Whiteboard';
import { DailyJournal } from './pages/DailyJournal';
import { getToken } from './api/session';
import { AppShell } from './components/AppShell';
import { Today } from './pages/Today';
import { Challenges } from './pages/Challenges';
import { Quotex } from './pages/Quotex';
import { Account } from './pages/Account';
import { Progress } from './pages/Progress';
import { ResetPassword } from './pages/ResetPassword';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  if (!getToken()) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
};

function App() {
  // Replace this with your actual Google Client ID if you have one
  const googleClientId = "773276806319-bgep30mjed3dn9dl3m79kum6j864kuoj.apps.googleusercontent.com";

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/today" replace />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset" element={<ResetPassword />} />
          
          <Route 
            path="/dashboard" 
            element={<Navigate to="/today" replace />}
          />
          
          <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
            <Route path="/today" element={<Today />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="/monthly" element={<MonthlyTracker />} />
            <Route path="/daily" element={<DailyJournal />} />
            <Route path="/weekly" element={<WeeklyPlanner />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/review" element={<Review />} />
            <Route path="/whiteboard" element={<Whiteboard />} />
            <Route path="/quotex" element={<Quotex />} />
            <Route path="/account" element={<Account />} />
            <Route path="/progress" element={<Progress />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}

export default App;
