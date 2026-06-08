import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Loader2, BookOpen } from 'lucide-react';

const MesCours = () => {
  const { darkMode } = useTheme();
  const [cours, setCours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchCoursData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const response = await fetch('http://127.0.0.1:8000/api/mes-cours/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });

        if (!response.ok) {
          throw new Error(`Erreur serveur (${response.status})`);
        }

        const data = await response.json();
        setCours(data);
      } catch (err) {
        console.error("Erreur MesCours:", err);
        setError("Impossible de charger la liste de vos cours.");
      } finally {
        setLoading(false);
      }
    };

    fetchCoursData();
  }, []);

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-800' : 'border-gray-100';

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
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Mes cours</h1>
        <p className={`${textMuted} mt-1`}>Liste des modules auxquels vous êtes affecté(e) cette année.</p>
      </div>

      <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden shadow-sm`}>
        <div className="overflow-x-auto">
          {cours.length > 0 ? (
            <table className="w-full text-left">
              <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400`}>
                <tr>
                  <th className="px-6 py-3">Code</th>
                  <th className="px-6 py-3">Intitulé</th>
                  <th className="px-6 py-3 text-center">CM</th>
                  <th className="px-6 py-3 text-center">TD</th>
                  <th className="px-6 py-3 text-center">TP</th>
                  <th className="px-6 py-3 text-right">Total (h)</th>
                  <th className="px-6 py-3 text-center">Semestre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {cours.map((c) => (
                  <tr key={c.id} className={`${textPrimary} text-sm hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors`}>
                    <td className="px-6 py-3 font-mono text-xs font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">{c.code}</td>
                    <td className="px-6 py-3 font-medium">{c.intitule}</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.cm}h</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.td}h</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.tp}h</td>
                    <td className="px-6 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">{c.total}h</td>
                    <td className="px-6 py-3 text-center">
                      <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-xs font-semibold">
                        {c.semestre}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-12 text-center text-sm text-gray-500 italic flex flex-col items-center gap-2">
              <BookOpen size={28} className="text-gray-300 dark:text-gray-700" />
              Aucun module ne vous a été attribué pour le moment.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MesCours;