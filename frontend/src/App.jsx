import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import AnalysisPage from './pages/AnalysisPage';
import SettingsPage from './pages/SettingsPage';
import TrainingPage from './pages/TrainingPage';
import ForensicsPage from './pages/ForensicsPage';
import TopNavbar from './components/TopNavbar';
import './index.css';

import BootSequence from './components/BootSequence';
import HolographicOverlay from './components/HolographicOverlay';


// Layout wrapper that includes TopNavbar
const AppLayout = ({ children }) => (
  <>
    <TopNavbar />
    {children}
  </>
);

function App() {
  const [booted, setBooted] = React.useState(false);

  return (
    <AuthProvider>
      {!booted && <BootSequence onComplete={() => setBooted(true)} />}
      <HolographicOverlay />
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <AppLayout>
                <Dashboard />
              </AppLayout>
            }
          />
          <Route
            path="/analysis"
            element={
              <AppLayout>
                <AnalysisPage />
              </AppLayout>
            }
          />
          <Route
            path="/forensics"
            element={
              <AppLayout>
                <ForensicsPage />
              </AppLayout>
            }
          />
          <Route
            path="/settings"
            element={
              <AppLayout>
                <SettingsPage />
              </AppLayout>
            }
          />
          <Route
            path="/training"
            element={
              <AppLayout>
                <TrainingPage />
              </AppLayout>
            }
          />

          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
