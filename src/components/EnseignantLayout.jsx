import { useState } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import {
  Menu, X, Home, BookOpen, Clock, BarChart3,
  Calendar, CalendarDays, LogOut, Sun, Moon
} from 'lucide-react';

const EnseignantLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { logout } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
  const closeSidebar = () => setSidebarOpen(false);

  const navItems = [
    { name: 'Mon espace', path: '/espace-enseignant', icon: <Home size={20} /> },
    { name: 'Mes cours', path: '/espace-enseignant/cours', icon: <BookOpen size={20} /> },
    { name: 'Mon volume horaire', path: '/espace-enseignant/volume', icon: <Clock size={20} /> },
    { name: 'Statistiques globales', path: '/espace-enseignant/statistiques', icon: <BarChart3 size={20} /> },
    { name: 'Calendrier', path: '/espace-enseignant/calendrier', icon: <Calendar size={20} /> },
    { name: 'Emploi du temps', path: '/espace-enseignant/emploi', icon: <CalendarDays size={20} /> },
  ];

  // Classes dynamiques
  const bgColor = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-slate-50';
  const headerBg = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const borderColor = darkMode ? 'border-gray-700' : 'border-gray-200';
  const iconBg = darkMode ? 'bg-gray-800' : 'bg-gray-100';
  const menuBg = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const menuHover = darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100';

  return (
    <div className={`min-h-screen ${bgColor} transition-colors duration-300`}>
      {/* Barre horizontale fixe */}
      <header className={`fixed top-0 left-0 right-0 ${headerBg} border-b ${borderColor} z-50`}>
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className={`p-2 rounded-lg ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition focus:outline-none`}
              aria-label="Menu"
            >
              <Menu size={20} />
            </button>
            <h1 className={`text-xl font-bold ${textPrimary}`}>Espace Enseignant</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-full ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition`}
              aria-label="Thème"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg transition"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {/* Overlay et sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={closeSidebar}
        />
      )}
      <aside
        className={`fixed top-14 left-0 bottom-0 w-64 ${menuBg} border-r ${borderColor} transform transition-transform duration-300 ease-in-out z-50 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
    
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={closeSidebar}
              className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg ${textSecondary} ${menuHover} transition`}
            >
              {item.icon}
              {item.name}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Contenu principal, décalé pour ne pas être sous le header fixe */}
      <main className="pt-16">
        <div className="p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default EnseignantLayout;