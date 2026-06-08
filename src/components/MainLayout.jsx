import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, BookOpen, Users, MapPin, 
  Layers, BarChart3, TrendingUp, LogOut, User 
} from 'lucide-react';

const MainLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Define sidebar links filtered by user roles
  const menuItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'ChefDepartement'] },
    { path: '/filieres', label: 'M1: Filières', icon: BookOpen, roles: ['Admin'] },
    { path: '/etudiants', label: 'M2: Etudiants', icon: BookOpen, roles: ['Admin'] },
    { path: '/enseignants', label: 'M3: Enseignants', icon: Users, roles: ['Admin'] },
    { path: '/repartition', label: 'M4: Répartition', icon: Layers, roles: ['Admin', 'ChefDepartement'] },
    { path: '/statistiques', label: 'M5: Statistiques', icon: BarChart3, roles: ['Admin', 'ChefDepartement'] },
    { path: '/previsions', label: 'M6: Prévisions', icon: TrendingUp, roles: ['Admin','ChefDepartement'] },
    { path: '/espace-enseignant', label: 'Mes Cours & Volume', icon: User, roles: ['Enseignant'] },
  ];

  const filteredMenu = menuItems.filter(item => item.roles.includes(user?.role));

  return (
    <div className="flex h-screen bg-slate-100 overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col justify-between shadow-xl">
        <div>
          <div className="p-5 border-b border-slate-800 bg-slate-950">
            <h2 className="text-xl font-bold tracking-wide text-indigo-400">Volume Horaire</h2>
            <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider">{user?.role}</p>
          </div>
          <nav className="p-4 space-y-1">
            {filteredMenu.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                    isActive 
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30' 
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Profile Session Details & Logout */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="flex items-center space-x-3 mb-3 px-2">
            <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-sm font-bold text-white">
              {user?.nom?.charAt(0).toUpperCase()}
            </div>
            <div className="truncate">
              <p className="text-sm font-medium text-slate-200 truncate">{user?.nom}</p>
              <p className="text-xs text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
          >
            <LogOut size={18} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main App Workspace Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm z-10">
          <h1 className="text-lg font-semibold text-slate-800">
            {menuItems.find(item => item.path === location.pathname)?.label || 'Gestion Volume Horaire'}
          </h1>
          <div className="text-sm text-slate-500 font-medium">
            Année Universitaire: <span className="text-indigo-600 font-semibold">2026/2027</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8">
          {/* Dynamic route views are mounted here */}
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;