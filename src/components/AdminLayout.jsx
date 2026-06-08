import { useState } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';
import { Menu, X, LayoutDashboard, BookOpen, Users, PieChart, BarChart3, Calendar, LogOut, Sun, Moon } from 'lucide-react';

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { logout } = useAuth();
  const { darkMode, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={20} /> },
    { name: 'Filières', path: '/filieres', icon: <BookOpen size={20} /> },
    { name: 'Etudiants', path: '/etudiants', icon: <Users size={20} /> },
    { name: 'Enseignants', path: '/enseignants', icon: <Users size={20} /> },
    { name: 'Répartition', path: '/repartition', icon: <PieChart size={20} /> },
    { name: 'Statistiques', path: '/statistiques', icon: <BarChart3 size={20} /> },
    { name: 'Prévisions', path: '/prevision', icon: <Calendar size={20} /> },
  ];

  // Classes dynamiques selon le mode
  const bgColor = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-slate-50';
  const headerBg = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const borderColor = darkMode ? 'border-gray-700' : 'border-gray-200';
  const iconBg = darkMode ? 'bg-gray-800' : 'bg-gray-100';
  const menuBg = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const menuItemHover = darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100';

  return (
    <div className={`min-h-screen ${bgColor} transition-colors duration-300`}>
      {/* Barre de navigation horizontale fixe */}
      <header className={`fixed top-0 left-0 right-0 ${headerBg} border-b ${borderColor} z-50`}>
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`p-2 rounded-lg ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition`}
            >
              {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1 className={`text-xl font-bold ${textPrimary}`}>VolumeHoraire</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-full ${iconBg} ${textSecondary} hover:bg-gray-200 dark:hover:bg-gray-700 transition`}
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

      {/* Menu latéral (escamotable) */}
      <aside
        className={`fixed top-14 left-0 bottom-0 w-64 ${menuBg} border-r ${borderColor} transform transition-transform duration-300 ease-in-out z-40 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-4 py-2.5 text-sm font-medium rounded-lg ${textSecondary} ${menuItemHover} transition`}
            >
              {item.icon}
              {item.name}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Overlay pour fermer le menu sur mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Contenu principal (avec marge pour le header fixe) */}
      <main className="pt-16">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;