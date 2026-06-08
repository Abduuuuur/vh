import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { TrendingUp, Users, Clock, BarChart3, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

const StatistiquesGlobales = () => {
  const { darkMode } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchStatsComparatives = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const response = await fetch('http://127.0.0.1:8000/api/stats-comparatives/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });

        if (!response.ok) {
          throw new Error(`Erreur serveur (${response.status})`);
        }

        const result = await response.json();
        setData(result);
      } catch (err) {
        console.error("Erreur StatistiquesGlobales:", err);
        setError("Impossible de charger les statistiques globales.");
      } finally {
        setLoading(false);
      }
    };

    fetchStatsComparatives();
  }, []);

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';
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

  // Extraction sécurisée des données issues de la BDD
  const { departement, maCharge } = data;
  const difference = maCharge - departement.moyenneParEnseignant;
  const isAbove = difference > 0;

  const comparaisonData = [
    { name: 'Ma charge', heures: maCharge, fill: '#f7941e' },
    { name: 'Moyenne du département', heures: departement.moyenneParEnseignant, fill: '#1477ab' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Statistiques globales</h1>
        <p className={textSecondary}>
          Aperçu de la charge du département et positionnement de votre propre volume.
        </p>
      </div>

      {/* Cartes récapitulatives du département dynamiques */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className={`${bgCard} rounded-2xl border ${border} p-5 flex items-center justify-between shadow-sm`}>
          <div>
            <p className={`${textMuted} text-sm`}>Volume total</p>
            <p className={`text-2xl font-bold ${textPrimary}`}>{departement.totalHeures} h</p>
          </div>
          <Clock size={32} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] opacity-70" />
        </div>
        <div className={`${bgCard} rounded-2xl border ${border} p-5 flex items-center justify-between shadow-sm`}>
          <div>
            <p className={`${textMuted} text-sm`}>Enseignants</p>
            <p className={`text-2xl font-bold ${textPrimary}`}>{departement.nbEnseignants}</p>
          </div>
          <Users size={32} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] opacity-70" />
        </div>
        <div className={`${bgCard} rounded-2xl border ${border} p-5 flex items-center justify-between shadow-sm`}>
          <div>
            <p className={`${textMuted} text-sm`}>Moyenne / enseignant</p>
            <p className={`text-2xl font-bold ${textPrimary}`}>{departement.moyenneParEnseignant} h</p>
          </div>
          <BarChart3 size={32} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] opacity-70" />
        </div>
      </div>

      {/* Comparaison ma charge vs moyenne dynamique */}
      <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
        <h2 className={`text-lg font-semibold ${textPrimary} mb-4 flex items-center gap-2`}>
          <TrendingUp size={20} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
          Comparaison avec la moyenne du département
        </h2>
        
        <div className={`mb-4 p-4 rounded-xl ${darkMode ? 'bg-gray-800/50' : 'bg-gray-50'}`}>
          <p className={`${textPrimary} text-sm leading-relaxed`}>
            Votre charge actuelle : <span className="font-bold text-[rgb(247,148,30)]">{maCharge} h</span><br />
            Moyenne du département : <span className="font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">{departement.moyenneParEnseignant} h</span>
          </p>
          <div className="mt-3 text-sm font-semibold">
            {difference === 0 ? (
              <p className="text-blue-600 dark:text-blue-400">✨ Votre charge horaire est exactement égale à la moyenne du département.</p>
            ) : isAbove ? (
              <p className="text-orange-600 dark:text-orange-400">⚠️ Vous dépassez la moyenne de {Math.abs(difference)} heures.</p>
            ) : (
              <p className="text-emerald-600 dark:text-emerald-400">✅ Vous êtes en dessous de la moyenne de {Math.abs(difference)} heures.</p>
            )}
          </div>
        </div>

        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={comparaisonData} barSize={60}>
            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} />
            <XAxis dataKey="name" stroke={darkMode ? '#9ca3af' : '#6b7280'} tick={{ fontSize: 12 }} />
            <YAxis stroke={darkMode ? '#9ca3af' : '#6b7280'} />
            <Tooltip
              contentStyle={{
                backgroundColor: darkMode ? '#1f2937' : '#fff',
                borderColor: darkMode ? '#374151' : '#e5e7eb',
                color: darkMode ? '#fff' : '#000',
              }}
            />
            <Bar dataKey="heures" radius={[8, 8, 0, 0]}>
              {comparaisonData.map((entry, idx) => (
                <Cell key={`cell-${idx}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        
        <p className={`text-xs ${textMuted} text-center mt-4 italic`}>
          Cette répartition vous aide à situer votre charge par rapport à l'équité du département.
        </p>
      </div>
    </div>
  );
};

export default StatistiquesGlobales;