import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { Users, BookOpen, Clock, TrendingUp, Award, Loader2, User } from 'lucide-react';

const Statistiques = () => {
  const { darkMode } = useTheme();
  const [stats, setStats] = useState(null);
  const [enseignants, setEnseignants] = useState([]);
  const [selectedEnseignant, setSelectedEnseignant] = useState('');
  const [statsIndividuelles, setStatsIndividuelles] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingIndiv, setLoadingIndiv] = useState(false);
  const [error, setError] = useState(null);

  // ======================== GESTION DES APPELS API ========================
  const api = {
    getStats: async () => {
      const token = localStorage.getItem('accessToken'); 
      const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

      const response = await fetch('http://127.0.0.1:8000/api/stats/', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': cleanToken ? `Bearer ${cleanToken}` : '', 
        }
      });
      if (!response.ok) throw new Error("Stats globales échouées");
      return await response.json();
    },

    getEnseignants: async () => {
      const token = localStorage.getItem('accessToken');
      const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
      
      const response = await fetch('http://127.0.0.1:8000/api/enseignants/', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
        }
      });
      if (!response.ok) throw new Error("Enseignants échoués");
      return await response.json();
    },

    getStatsEnseignant: async (id) => {
      // 🟢 SÉCURITÉ CLIENT : On bloque la requête si l'ID est invalide (NaN, 0, vide, etc.)
      if (!id || isNaN(id) || Number(id) <= 0) {
        console.warn(`Appel getStatsEnseignant annulé : ID '${id}' invalide.`);
        return null;
      }

      const token = localStorage.getItem('accessToken');
      const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
      
      const response = await fetch(`http://127.0.0.1:8000/api/enseignants/${id}/statistiques/`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
        }
      });
      if (!response.ok) throw new Error("Erreur stats individuelles");
      return await response.json();
    },
  };

  // Chargement initial des données globales
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [statsData, ensData] = await Promise.all([
          api.getStats(),
          api.getEnseignants(),
        ]);
        setStats(statsData);
        setEnseignants(ensData);
      } catch (err) {
        setError("Impossible de collecter les statistiques en temps réel.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // 🟢 FONCTION SÉCURISÉE CONTRE LES REFRESH ET CELLULES VIDES
  const handleEnseignantChange = async (e) => {
    const id = e.target.value;
    setSelectedEnseignant(id);

    // Si la valeur est vide, nulle, non définie ou égale à 0 (sélection par défaut de la liste)
    if (!id || id.trim() === "" || Number(id) === 0 || isNaN(id)) {
      setStatsIndividuelles(null);
      return;
    }

    setLoadingIndiv(true);
    try {
      const data = await api.getStatsEnseignant(Number(id));
      if (data) {
        setStatsIndividuelles(data);
      }
    } catch (err) {
      console.error("Erreur lors de la récupération des statistiques de l'enseignant", err);
    } finally {
      setLoadingIndiv(false);
    }
  };

  // ... garde la suite de ton code (les styles Tailwind, les returns et les graphiques Recharts) identique.
  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const tooltipBg = darkMode ? '#1f2937' : '#fff';
  const tooltipBorder = darkMode ? '#374151' : '#e5e7eb';

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" size={32} />
      </div>
    );
  }
  if (error) {
    return <div className="text-red-600 dark:text-red-400 p-4 font-medium">{error}</div>;
  }

  const statsCards = [
    { title: 'Filières', value: stats?.nbFilieres, icon: <BookOpen size={24} />, color: 'text-blue-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Enseignants', value: stats?.nbEnseignants, icon: <Users size={24} />, color: 'text-purple-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Volume total', value: `${stats?.totalHeures} h`, icon: <Clock size={24} />, color: 'text-emerald-600 dark:text-[rgb(247,148,30)]' },
    { title: 'Moyenne / enseignant', value: `${stats?.moyenneParEnseignant} h`, icon: <Award size={24} />, color: 'text-amber-600 dark:text-[rgb(247,148,30)]' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Statistiques du département</h1>
        <p className={textMuted}>Analyse globale des volumes horaires, répartition et prévisions.</p>
      </div>

      {/* Sélecteur d'enseignant pour statistiques individuelles */}
      <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
        <h2 className={`text-lg font-semibold ${textPrimary} mb-4 flex items-center gap-2`}>
          <User size={20} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
          Statistiques par enseignant
        </h2>
        <select
  value={selectedEnseignant}
  onChange={handleEnseignantChange}
  className={`w-full max-w-md p-2 rounded-lg border ${darkMode ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-gray-50'} ${textPrimary}`}
>
  <option value="">-- Choisir un enseignant --</option>
  {enseignants.map(e => {
    // 🟢 On récupère l'ID réel d'authentification (user.id) s'il existe, sinon l'ID de l'enseignant
    const targetId = e.user ? e.user.id : e.id;
    return (
      <option key={e.id} value={targetId}>
        {e.user ? `Prof. ${e.user.last_name} ${e.user.first_name}` : `Enseignant #${e.id}`} ({e.grade})
      </option>
    );
  })}
</select>

        {loadingIndiv && (
          <div className="flex justify-center mt-4"><Loader2 className="animate-spin text-[rgb(20,119,171)]" size={24} /></div>
        )}
        
        {statsIndividuelles && !loadingIndiv && (
          <div className="mt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className={`p-3 rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-center`}>
                <div className={`text-2xl font-bold ${textPrimary}`}>{statsIndividuelles.total}h</div>
                <div className={textMuted}>Total heures</div>
              </div>
              <div className={`p-3 rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-center`}>
                <div className={`text-2xl font-bold text-[rgb(20,119,171)]`}>{statsIndividuelles.cm}h</div>
                <div className={textMuted}>CM</div>
              </div>
              <div className={`p-3 rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-center`}>
                <div className={`text-2xl font-bold text-[rgb(247,148,30)]`}>{statsIndividuelles.td}h</div>
                <div className={textMuted}>TD</div>
              </div>
              <div className={`p-3 rounded-lg ${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-center`}>
                <div className={`text-2xl font-bold text-green-600`}>{statsIndividuelles.tp}h</div>
                <div className={textMuted}>TP</div>
              </div>
            </div>
            {statsIndividuelles.cours && statsIndividuelles.cours.length > 0 ? (
              <div>
                <h3 className={`font-semibold ${textPrimary} mb-2`}>Cours assurés :</h3>
                <div className="flex flex-wrap gap-2">
                  {statsIndividuelles.cours.map((c, idx) => (
                    <span key={idx} className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-xs">{c}</span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-500 italic">Aucun cours affecté pour le moment.</p>
            )}
            <div>
              <h3 className={`font-semibold ${textPrimary} mb-2`}>Répartition horaire</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={statsIndividuelles.repartitionParType} dataKey="heures" nameKey="type" cx="50%" cy="50%" outerRadius={60} label>
                    {statsIndividuelles.repartitionParType.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.type === 'CM' ? '#1477ab' : entry.type === 'TD' ? '#f7941e' : '#10b981'} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: tooltipBg, borderColor: tooltipBorder }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Cartes récapitulatives globales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statsCards.map((card, idx) => (
          <div key={idx} className={`${bgCard} rounded-2xl border ${border} shadow-sm p-5 flex justify-between items-center`}>
            <div>
              <p className={`${textMuted} text-sm`}>{card.title}</p>
              <p className={`text-2xl font-bold ${textPrimary} mt-1`}>{card.value}</p>
            </div>
            <div className={`p-3 rounded-full ${darkMode ? 'bg-gray-800' : 'bg-gray-100'} ${card.color}`}>{card.icon}</div>
          </div>
        ))}
      </div>

      {/* Graphiques globaux */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h2 className={`text-lg font-semibold ${textPrimary} mb-4`}>Répartition par type d'enseignement</h2>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={stats?.repartitionParType} dataKey="heures" nameKey="type" cx="50%" cy="50%" outerRadius={90} label>
                {stats?.repartitionParType?.map((entry, idx) => (
                  <Cell key={`cell-${idx}`} fill={entry.couleur} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ backgroundColor: tooltipBg, borderColor: tooltipBorder }} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h2 className={`text-lg font-semibold ${textPrimary} mb-4`}>Volume horaire par filière</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats?.repartitionParFiliere}>
              <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} />
              <XAxis dataKey="filiere" stroke={darkMode ? '#9ca3af' : '#6b7280'} />
              <YAxis stroke={darkMode ? '#9ca3af' : '#6b7280'} />
              <Tooltip contentStyle={{ backgroundColor: tooltipBg, borderColor: tooltipBorder }} />
              <Bar dataKey="heures" fill="#f7941e" radius={[8,8,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Prévision */}
      <div className="bg-gradient-to-r from-[rgb(20,119,171)] to-[rgb(247,148,30)] rounded-2xl p-6 text-white shadow-sm">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2"><TrendingUp size={20} /> Prévision année suivante</h2>
            <p className="text-sm opacity-90">Estimation basée sur les volumes actuels</p>
          </div>
          <Clock size={28} className="opacity-80" />
        </div>
        <div className="mt-4 text-3xl font-bold">{stats?.previsionsAnneeSuivante} h</div>
        <div className="text-sm opacity-80 mt-1">+{(stats?.previsionsAnneeSuivante - stats?.totalHeures)} h par rapport à cette année</div>
      </div>
    </div>
  );
};

export default Statistiques;