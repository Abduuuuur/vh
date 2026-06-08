import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Clock, Mic, Users, BookOpen, Loader2 } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const MonVolume = () => {
  const { darkMode } = useTheme();
  const [details, setDetails] = useState({ total: 0, cm: 0, td: 0, tp: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchVolumeData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const response = await fetch('http://127.0.0.1:8000/api/mon-volume/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });

        if (!response.ok) {
          throw new Error(`Erreur de récupération (${response.status})`);
        }

        const data = await response.json();
        setDetails(data);
      } catch (err) {
        console.error("Erreur MonVolume:", err);
        setError("Impossible de charger le détail de vos volumes horaires.");
      } finally {
        setLoading(false);
      }
    };

    fetchVolumeData();
  }, []);

  // Définition dynamique des données pour le PieChart Recharts
  const chartData = [
    { name: 'CM', value: details.cm, color: '#1477ab' },
    { name: 'TD', value: details.td, color: '#f7941e' },
    { name: 'TP', value: details.tp, color: '#10b981' },
  ].filter(item => item.value > 0); // Évite d'afficher des parts à 0% dans le graphique

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const border = darkMode ? 'border-gray-700' : 'border-gray-100';

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-xl font-medium">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Mon volume horaire</h1>
        <p className={textSecondary}>Total d’heures que vous devez assurer cette année, par type d’enseignement.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Carte des totaux réels */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm flex flex-col justify-between`}>
          <div>
            <h2 className={`text-lg font-semibold ${textPrimary} mb-4 flex items-center gap-2`}>
              <Clock size={20} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
              Répartition des heures
            </h2>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className={`flex items-center gap-2 ${textSecondary}`}>
                  <Mic size={16} className="text-[rgb(20,119,171)]" /> Cours magistraux (CM)
                </span>
                <span className={`font-bold ${textPrimary}`}>{details.cm}h</span>
              </div>
              <div className="flex justify-between items-center">
                <span className={`flex items-center gap-2 ${textSecondary}`}>
                  <Users size={16} className="text-[rgb(247,148,30)]" /> Travaux dirigés (TD)
                </span>
                <span className={`font-bold ${textPrimary}`}>{details.td}h</span>
              </div>
              <div className="flex justify-between items-center">
                <span className={`flex items-center gap-2 ${textSecondary}`}>
                  <BookOpen size={16} className="text-green-600" /> Travaux pratiques (TP)
                </span>
                <span className={`font-bold ${textPrimary}`}>{details.tp}h</span>
              </div>
            </div>
          </div>
          
          <div className={`border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'} pt-3 mt-6 flex justify-between items-center`}>
            <span className={`font-semibold ${textPrimary}`}>Total général</span>
            <span className="text-xl font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">{details.total}h</span>
          </div>
        </div>

        {/* Graphique circulaire mis à jour */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h2 className={`text-lg font-semibold ${textPrimary} mb-4 text-center`}>Répartition visuelle</h2>
          
          {chartData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {chartData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: darkMode ? '#1f2937' : '#fff',
                      borderColor: darkMode ? '#374151' : '#e5e7eb',
                      color: darkMode ? '#fff' : '#000',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-2">
                {chartData.map((d) => (
                  <div key={d.name} className="flex items-center gap-1 text-xs">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }}></div>
                    <span className={textSecondary}>{d.name}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-gray-500 italic">
              Aucune heure affectée pour générer la répartition graphique.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MonVolume;