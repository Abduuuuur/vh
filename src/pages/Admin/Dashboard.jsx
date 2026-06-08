import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { BookOpen, Users, Clock, BarChart3, TrendingUp, Calendar, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const Dashboard = () => {
  const { darkMode } = useTheme();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('accessToken');
        // Nettoyage du token si encapsulé dans des guillemets JSON stringifiés
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const response = await fetch('http://127.0.0.1:8000/api/stats/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });

        if (!response.ok) {
          throw new Error(`Erreur HTTP: ${response.status}`);
        }

        const data = await response.json();
        setStats(data);
      } catch (err) {
        console.error("Erreur Dashboard:", err);
        setError("Impossible de charger les données du tableau de bord.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-800' : 'border-gray-100';
  const iconBg = darkMode ? 'bg-gray-800' : 'bg-gray-100';

  // Écran de chargement pendant l'appel à la base de données
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" size={32} />
      </div>
    );
  }

  // Écran en cas d'erreur de token ou de serveur
  if (error) {
    return (
      <div className="text-red-600 dark:text-red-400 p-4 font-medium border border-red-200 dark:border-red-800 rounded-xl bg-red-50 dark:bg-red-950/20">
        {error}
      </div>
    );
  }

  // Structuration dynamique des cartes d'informations
  const cards = [
    { title: 'Filières', value: stats?.nbFilieres, icon: <BookOpen size={24} />, color: 'text-blue-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Enseignants', value: stats?.nbEnseignants, icon: <Users size={24} />, color: 'text-purple-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Volume total', value: `${stats?.totalHeures}h`, icon: <Clock size={24} />, color: 'text-emerald-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Moyenne / enseignant', value: `${stats?.moyenneParEnseignant}h`, icon: <BarChart3 size={24} />, color: 'text-amber-600 dark:text-[rgb(247,148,30)]' },
  ];

  return (
    <div className="space-y-6">
      <h1 className={`text-2xl font-bold ${textPrimary}`}>Tableau de bord</h1>

      {/* Cartes d'indicateurs clés */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((card, idx) => (
          <div key={idx} className={`${bgCard} rounded-2xl border ${border} shadow-sm p-5 flex justify-between items-center`}>
            <div>
              <p className={`${textMuted} text-sm`}>{card.title}</p>
              <p className={`text-2xl font-bold ${textPrimary} mt-1`}>{card.value}</p>
            </div>
            <div className={`${iconBg} p-3 rounded-full ${card.color}`}>{card.icon}</div>
          </div>
        ))}
      </div>

      {/* Graphique de répartition CM/TD/TP */}
      <div className={`${bgCard} rounded-2xl border ${border} p-6`}>
        <h2 className={`text-lg font-semibold ${textPrimary} mb-4`}>Répartition des heures (CM/TD/TP)</h2>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={stats?.repartitionParType || []}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} />
            <XAxis dataKey="type" stroke={darkMode ? '#9ca3af' : '#6b7280'} />
            <YAxis stroke={darkMode ? '#9ca3af' : '#6b7280'} />
            <Tooltip contentStyle={{ backgroundColor: darkMode ? '#1f2937' : '#fff', borderColor: darkMode ? '#374151' : '#e5e7eb' }} />
            <Legend />
            <Bar dataKey="heures" fill={darkMode ? '#f7941e' : '#1477ab'} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Bannière de prévisions dynamiques */}
      <div className="bg-gradient-to-r from-[rgb(20,119,171)] to-[rgb(247,148,30)] rounded-2xl p-6 text-white shadow-sm">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2"><TrendingUp size={20} /> Prévision 2026-2027</h2>
            <p className="text-sm opacity-90">Estimation basée sur les volumes actuels</p>
          </div>
          <Calendar size={24} className="opacity-80" />
        </div>
        <div className="mt-4 text-3xl font-bold">{stats?.previsionsAnneeSuivante} h</div>
        <div className="text-sm opacity-80 mt-1">
          +{stats ? (stats.previsionsAnneeSuivante - stats.totalHeures) : 0} h par rapport à l’année en cours
        </div>
      </div>
    </div>
  );
};

export default Dashboard;