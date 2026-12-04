import React, { useLayoutEffect } from 'react';
import { BrowserRouter, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { AppShell } from '../components/layout/AppShell';
import { AppRoutes } from './routes';

export const AppContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const isLoginPage = location.pathname === '/login';

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark' && !isLoginPage) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme, isLoginPage]);

  if (isLoginPage) {
    return <AppRoutes />;
  }

  return (
    <AppShell
      onOpenNewWorker={() => navigate('/workforce/workers')}
      onOpenNewAllotment={() => navigate('/workforce/allotment')}
      onOpenNewAdvance={() => navigate('/workforce/advances')}
    >
      <AppRoutes />
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <ThemeProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
};

export default App;
