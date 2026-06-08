import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { BookOpen, Clock, Calendar, TrendingUp, Award, Loader2 } from 'lucide-react';

const EspaceEnseignant = () => {
  const { darkMode } = useTheme();
  const [enseignant, setEnseignant] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchEspaceData = async () => {
      setLoading(true);
      try {
        // 1. Récupérer le jeton d'authentification proprement
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
  
        if (!cleanToken) {
          throw new Error("Session expirée. Veuillez vous reconnecter.");
        }
  
        // 2. L'appel à l'API (Sans variables 'user' ou 'id' dans l'URL)
        const response = await fetch('http://127.0.0.1:8000/api/mon-espace/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cleanToken}`, // 👈 C'est ce token qui dit à Django qui tu es !
          }
        });
  
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error("Aucun profil enseignant rattaché à ce compte.");
          }
          throw new Error("Erreur lors de la récupération de vos données.");
        }
  
        const data = await response.json();
        setEnseignant(data); // Injecte le payload structuré par Django dans ton state
  
      } catch (err) {
        console.error("Erreur Espace Enseignant:", err);
        setError(err.message || "Erreur de connexion au serveur.");
      } finally {
        setLoading(false);
      }
    };
  
    fetchEspaceData();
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

  // Calculs dynamiques basés sur la BDD
  const maxHeures = enseignant?.maxHeures || 240;
  const totalHeures = enseignant?.totalHeures || 0;
  const ratio = Math.min((totalHeures / maxHeures) * 100, 100); // Évite de dépasser graphiquement 100%
  const barColor = ratio > 85 ? 'bg-red-500' : ratio > 50 ? 'bg-[rgb(247,148,30)]' : 'bg-[rgb(20,119,171)]';

  return (
    <div className="space-y-8">
      <h1 className={`text-2xl font-bold ${textPrimary}`}>Mon espace enseignant</h1>

      {/* Carte profil dynamique */}
      <div className={`${bgCard} rounded-2xl border ${border} shadow-sm p-6`}>
        <div className="flex items-center gap-5 flex-wrap">
          <div className="w-20 h-20 rounded-full bg-[rgb(247,148,30)] flex items-center justify-center text-white text-2xl font-bold uppercase">
            {enseignant?.nom ? enseignant.nom.replace("Prof. ", "").charAt(0) : 'U'}
          </div>
          <div>
            <h2 className={`text-xl font-semibold ${textPrimary}`}>{enseignant?.nom}</h2>
            <p className={textMuted}>{enseignant?.email}</p>
            <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs font-medium">
              <Award size={12} /> Grade : {enseignant?.statut}
            </div>
          </div>
        </div>
      </div>

      {/* Jauge de charge dynamique */}
      <div className={`${bgCard} rounded-2xl border ${border} shadow-sm p-6`}>
        <div className="flex justify-between items-center mb-3">
          <h3 className={`font-semibold ${textPrimary} flex items-center gap-2`}>
            <Clock size={18} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
            Charge horaire affectée
          </h3>
          <span className={`text-sm font-medium ${textMuted}`}>
            {totalHeures} / {maxHeures} heures complétées
          </span>
        </div>
        <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div className={`${barColor} h-full rounded-full transition-all duration-500`} style={{ width: `${ratio}%` }}></div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-6 text-center">
          <div><span className={`text-xl font-bold ${textPrimary}`}>{enseignant?.details?.cm}h</span><p className={`text-xs ${textMuted}`}>Cours magistraux (CM)</p></div>
          <div><span className={`text-xl font-bold ${textPrimary}`}>{enseignant?.details?.td}h</span><p className={`text-xs ${textMuted}`}>Travaux dirigés (TD)</p></div>
          <div><span className={`text-xl font-bold ${textPrimary}`}>{enseignant?.details?.tp}h</span><p className={`text-xs ${textMuted}`}>Travaux pratiques (TP)</p></div>
        </div>
      </div>

      {/* Tableau des cours dynamique */}
      <div className={`${bgCard} rounded-2xl border ${border} shadow-sm overflow-hidden`}>
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center">
          <h3 className={`font-semibold ${textPrimary} flex items-center gap-2`}>
            <BookOpen size={18} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
            Mes cours & interventions
          </h3>
          <span className={`text-sm ${textMuted} font-medium`}>Total : {enseignant?.details?.total}h</span>
        </div>
        <div className="overflow-x-auto">
          {enseignant?.cours && enseignant.cours.length > 0 ? (
            <table className="w-full text-left">
              <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} text-xs font-semibold uppercase tracking-wider`}>
                <tr>
                  <th className="px-6 py-3">Code Module</th>
                  <th className="px-6 py-3">Intitulé du Cours</th>
                  <th className="px-6 py-3 text-center">CM</th>
                  <th className="px-6 py-3 text-center">TD</th>
                  <th className="px-6 py-3 text-center">TP</th>
                  <th className="px-6 py-3 text-right">Total Affecté</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                {enseignant.cours.map((c, idx) => (
                  <tr key={idx} className={`${textPrimary} text-sm hover:bg-gray-50/50 dark:hover:bg-gray-800/30`}>
                    <td className="px-6 py-3 font-mono text-xs font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">{c.code}</td>
                    <td className="px-6 py-3 font-medium">{c.intitule}</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.cm}h</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.td}h</td>
                    <td className="px-6 py-3 text-center text-gray-500 dark:text-gray-400">{c.tp}h</td>
                    <td className="px-6 py-3 text-right font-bold text-emerald-600 dark:text-emerald-400">{c.total}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="p-8 text-center text-sm text-gray-500 italic">
              Vous n'avez aucune affectation d'heures enregistrée pour ce semestre.
            </div>
          )}
        </div>
      </div>

      {/* Prévision adaptative */}
      <div className="bg-gradient-to-r from-[rgb(20,119,171)] to-[rgb(247,148,30)] rounded-2xl p-6 text-white shadow-sm">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-semibold flex items-center gap-2"><TrendingUp size={18} /> Prévision d'ajustement</h3>
            <p className="text-sm opacity-90">Basée sur votre charge actuelle</p>
          </div>
          <Calendar size={24} className="opacity-80" />
        </div>
        <div className="mt-3 text-2xl font-bold">{Math.round(totalHeures * 1.05)} h</div>
        <div className="text-sm opacity-80 mt-1">Projection à périmètre constant (+5% flexibilité)</div>
      </div>
    </div>
  );
};

export default EspaceEnseignant;