import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import AnalysisPage from './pages/AnalysisPage';
import SettingsPage from './pages/SettingsPage';
import TrainingPage from './pages/TrainingPage';
import ForensicsPage from './pages/ForensicsPage';
import GraphPage from './pages/GraphPage';
import MapPage from './pages/MapPage';
import TopNavbar from './components/TopNavbar';
import './index.css';

import BootSequence from './components/BootSequence';
import HolographicOverlay from './components/HolographicOverlay';

// Error Boundary — catches runtime component crashes
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[CHECK ErrorBoundary]', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#030014',
          color: '#e0e0e0',
          fontFamily: "'Inter', sans-serif",
          gap: '16px'
        }}>
          <h1 style={{ color: '#ef4444', fontSize: '1.5rem' }}>⚠️ Something went wrong</h1>
          <p style={{ color: '#888', maxWidth: '500px', textAlign: 'center' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <button
            onClick={() => { this.setState({ hasError: false, error: null }); window.location.reload(); }}
            style={{
              padding: '8px 24px',
              background: 'rgba(20, 145, 155, 0.2)',
              border: '1px solid #14919b',
              color: '#14919b',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '0.9rem'
            }}
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}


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
    <ErrorBoundary>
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
            <Route
              path="/graph"
              element={
                <AppLayout>
                  <GraphPage />
                </AppLayout>
              }
            />
            <Route
              path="/map"
              element={
                <AppLayout>
                  <MapPage />
                </AppLayout>
              }
            />

            <Route path="/" element={<Navigate to="/login" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;

