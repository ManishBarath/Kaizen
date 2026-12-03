import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Auth } from './pages/Auth';
import { MonthlyTracker } from './pages/MonthlyTracker';
import { GoalsTracker } from './pages/GoalsTracker';
import { Whiteboard } from './pages/Whiteboard';
import { DailyJournal } from './pages/DailyJournal';
import { getToken } from './api/session';
import { AppShell } from './components/AppShell';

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
          <Route path="/" element={<Navigate to="/monthly" replace />} />
          <Route path="/auth" element={<Auth />} />
          
          <Route 
            path="/dashboard" 
            element={<Navigate to="/monthly" replace />}
          />
          
          <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
            <Route path="/monthly" element={<MonthlyTracker />} />
            <Route path="/daily" element={<DailyJournal />} />
            <Route path="/goals" element={<GoalsTracker />} />
            <Route path="/whiteboard" element={<Whiteboard />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </GoogleOAuthProvider>
  );
}

export default App;
