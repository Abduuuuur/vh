// src/components/StudentLayout.jsx
import { useState } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { Menu, X, Home, Calendar, LogOut, Sun, Moon } from 'lucide-react';

const StudentLayout = () => {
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
    { name: 'Mon espace', path: '/espace-etudiant', icon: <Home size={20} /> },
    { name: 'Emploi du temps', path: '/espace-etudiant/emploi', icon: <Calendar size={20} /> },
  ];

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
      {/* Header fixe */}
      <header className={`fixed top-0 left-0 right-0 ${headerBg} border-b ${borderColor} z-50`}>
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className={`p-2 rounded-lg ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition lg:hidden`}
              aria-label="Menu"
            >
              <Menu size={20} />
            </button>
            <h1 className={`text-xl font-bold ${textPrimary}`}>Espace Étudiant</h1>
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

      {/* Sidebar - toujours visible sur desktop, escamotable sur mobile */}
      <aside
        className={`fixed top-14 left-0 bottom-0 w-64 ${menuBg} border-r ${borderColor} transform transition-transform duration-300 ease-in-out z-50 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="flex justify-end p-2 lg:hidden">
          <button
            onClick={closeSidebar}
            className={`p-2 rounded-lg ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition`}
            aria-label="Fermer"
          >
            <X size={20} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg ${textSecondary} ${menuHover} transition w-full`}
            >
              {item.icon}
              <span>{item.name}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Overlay pour mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 transition-opacity lg:hidden"
          onClick={closeSidebar}
        />
      )}

      {/* Contenu principal avec marge gauche sur desktop */}
      <main className="pt-16 lg:ml-64 transition-all duration-300">
        <div className="p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default StudentLayout;