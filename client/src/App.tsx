import { useState, useEffect, useCallback } from 'react';
import { trpc } from '@/utils/trpc';
import './App.css';

// Import type-only schemas
import type { User, LoginInput } from '../../server/src/schema';

// Import components
import LoginPage from '@/components/LoginPage';
import HomePage from '@/components/HomePage';
import SuperAdminDashboard from '@/components/SuperAdminDashboard';
import WaliKelasDashboard from '@/components/WaliKelasDashboard';
import StudentDashboard from '@/components/StudentDashboard';
import AdminBankDashboard from '@/components/AdminBankDashboard';
import AdminSekolahDashboard from '@/components/AdminSekolahDashboard';

type CurrentPage = 'home' | 'login' | 'dashboard';

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentPage, setCurrentPage] = useState<CurrentPage>('home');
  const [isLoading, setIsLoading] = useState(false);

  // Check for existing session on app load
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    const userData = localStorage.getItem('user_data');
    
    if (token && userData) {
      try {
        const user = JSON.parse(userData) as User;
        setCurrentUser(user);
        setCurrentPage('dashboard');
      } catch (error) {
        console.error('Failed to parse stored user data:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_data');
      }
    }
  }, []);

  const handleLogin = useCallback(async (loginData: LoginInput) => {
    setIsLoading(true);
    try {
      const response = await trpc.login.mutate(loginData);
      setCurrentUser(response.user);
      
      // Store token and user data
      localStorage.setItem('auth_token', response.token);
      localStorage.setItem('user_data', JSON.stringify(response.user));
      
      setCurrentPage('dashboard');
    } catch (error) {
      console.error('Login failed:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    if (currentUser) {
      try {
        await trpc.logout.mutate(currentUser.id);
      } catch (error) {
        console.error('Logout API call failed:', error);
      }
    }
    
    setCurrentUser(null);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_data');
    setCurrentPage('home');
  }, [currentUser]);

  const navigateToPage = useCallback((page: CurrentPage) => {
    setCurrentPage(page);
  }, []);

  const renderDashboard = () => {
    if (!currentUser) return null;

    switch (currentUser.role) {
      case 'super_admin':
        return <SuperAdminDashboard user={currentUser} onLogout={handleLogout} onNavigate={navigateToPage} />;
      case 'wali_kelas':
        return <WaliKelasDashboard user={currentUser} onLogout={handleLogout} onNavigate={navigateToPage} />;
      case 'siswa':
        return <StudentDashboard user={currentUser} onLogout={handleLogout} onNavigate={navigateToPage} />;
      case 'admin_bank':
        return <AdminBankDashboard user={currentUser} onLogout={handleLogout} onNavigate={navigateToPage} />;
      case 'admin_sekolah':
        return <AdminSekolahDashboard user={currentUser} onLogout={handleLogout} onNavigate={navigateToPage} />;
      default:
        return (
          <div className="min-h-screen flex items-center justify-center bg-red-50">
            <div className="text-center">
              <h2 className="text-xl font-semibold text-red-800">Peran tidak dikenali</h2>
              <p className="text-red-600 mt-2">Silakan hubungi administrator sistem.</p>
            </div>
          </div>
        );
    }
  };

  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage onNavigate={navigateToPage} currentUser={currentUser} />;
      case 'login':
        return <LoginPage onLogin={handleLogin} onNavigate={navigateToPage} isLoading={isLoading} />;
      case 'dashboard':
        return renderDashboard();
      default:
        return <HomePage onNavigate={navigateToPage} currentUser={currentUser} />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50">
      {renderCurrentPage()}
    </div>
  );
}

export default App;