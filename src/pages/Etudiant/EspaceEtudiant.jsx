import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { GraduationCap, Calendar, FileText, Award } from 'lucide-react';

const EspaceEtudiant = () => {
  const { darkMode } = useTheme();

  // États pour les données du backend
  const [etudiantData, setEtudiantData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [prochaineVacance, setProchaineVacance] = useState(null);

  useEffect(() => {
    const fetchEspaceEtudiantData = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const headers = {
          'Content-Type': 'application/json',
          ...(cleanToken ? { 'Authorization': `Bearer ${cleanToken}` } : {})
        };

        // 1. Chargement des données du profil étudiant
        const profilResponse = await fetch('http://127.0.0.1:8000/api/etudiant/mon-espace/', {
          method: 'GET',
          headers: headers
        });

        if (!profilResponse.ok) {
          throw new Error("Impossible de charger les données de votre espace étudiant.");
        }
        const profilData = await profilResponse.json();
        setEtudiantData(profilData);

        // 2. Chargement DYNAMIQUE des vacances depuis le backend (évite le stockage statique)
        const vacancesResponse = await fetch('http://127.0.0.1:8000/api/vacances-json/', {
          method: 'GET',
          headers: headers
        });

        if (vacancesResponse.ok) {
          const joursFeriesVacances = await vacancesResponse.json();
          
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          let nextDate = null;
          let nextName = null;
        
          for (const [dateStr, name] of Object.entries(joursFeriesVacances)) {
            const date = new Date(dateStr);
            if (date >= today) {
              if (!nextDate || date < nextDate) {
                nextDate = date;
                nextName = name;
              }
            }
          }
        
          if (nextDate) {
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            setProchaineVacance({ 
              date: nextDate.toLocaleDateString('fr-FR', options), 
              name: nextName 
            });
          } else {
            // 💡 SÉCURITÉ : Si aucune date future n'est trouvée dans le JSON scrapé, 
            // on affiche la prochaine grande fête nationale connue par défaut.
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            const feteTrone = new Date(`${today.getFullYear()}-07-30`);
            
            if (today <= feteTrone) {
              setProchaineVacance({
                date: feteTrone.toLocaleDateString('fr-FR', options),
                name: "Fête du Trône"
              });
            } else {
              setProchaineVacance({
                date: new Date(`${today.getFullYear()}-11-06`).toLocaleDateString('fr-FR', options),
                name: "Marche Verte"
              });
            }
          }
        }

      } catch (err) {
        console.error("Erreur chargement espace étudiant:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchEspaceEtudiantData();
  }, []);

  // Fonction pour générer le PDF connecté à l'API Django
  const handleGeneratePDF = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
  
      // Mise à jour de l'URL vers le nouvel endpoint Django unifié
      const response = await fetch('http://127.0.0.1:8000/api/etudiant/emploi-pdf/', {
        method: 'POST', // ou GET selon ta configuration
        headers: { 
          'Content-Type': 'application/json',
          ...(cleanToken ? { 'Authorization': `Bearer ${cleanToken}` } : {})
        },
        body: JSON.stringify({
          filiere: etudiantData?.filiere,
          semestre: etudiantData?.semestre
        })
      });
  
      if (response.ok) {
        // 💡 FORCE LE TYPE DE BLOB EN APPLICATION/PDF UNIQUE
        const blob = await response.blob();
        const pdfBlob = new Blob([blob], { type: 'application/pdf' });
        
        const url = window.URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `emploi_${etudiantData?.filiere || 'filiere'}_${etudiantData?.semestre || 'semestre'}.pdf`;
        document.body.appendChild(a);
        a.click();
        
        // Nettoyage de la mémoire
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      } else {
        alert("Erreur lors de la génération du PDF depuis le serveur.");
      }
    } catch (error) {
      console.error("Erreur réseau lors de la génération du PDF:", error);
      alert("Impossible de contacter le serveur pour générer le PDF");
    }
  };
  // Gestion dynamique des classes de styles
  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-700' : 'border-gray-200';

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[rgb(20,119,171)]"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-100 text-red-700 rounded-xl border border-red-200">
        Erreur : {error}. Veuillez vérifier si votre compte possède bien un profil étudiant.
      </div>
    );
  }

  const initialUser = etudiantData?.nom_complet ? etudiantData.nom_complet.charAt(0).toUpperCase() : 'E';

  return (
    <div className="space-y-6">
      <h1 className={`text-2xl font-bold ${textPrimary}`}>Mon espace étudiant</h1>

      {/* Carte profil + prochaine vacance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profil de l'étudiant connecté */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm lg:col-span-2`}>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="w-16 h-16 rounded-full bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] flex items-center justify-center text-white text-2xl font-bold shadow-sm">
              {initialUser}
            </div>
            <div>
              <h2 className={`text-xl font-semibold ${textPrimary}`}>
                {etudiantData?.nom_complet}
              </h2>
              <p className={textSecondary}>{etudiantData?.email}</p>
              
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 text-xs font-medium">
                  <GraduationCap size={12} /> {etudiantData?.filiere}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300 text-xs font-medium">
                  <Award size={12} /> {etudiantData?.semestre}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Carte prochaine vacance alimentée par le scraper */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm flex flex-col justify-between`}>
          <div>
            <div className="flex items-center gap-2 text-[rgb(247,148,30)] mb-2">
              <Calendar size={20} />
              <h3 className="font-semibold">Prochaine vacance / férié</h3>
            </div>
            {prochaineVacance ? (
              <>
                <p className={`text-md font-bold ${textPrimary} mt-1`}>{prochaineVacance.name}</p>
                <p className={`text-sm ${textMuted}`}>{prochaineVacance.date}</p>
              </>
            ) : (
              <p className={`text-sm ${textMuted}`}>Aucune vacance prévue</p>
            )}
          </div>
        </div>
      </div>

      {/* BLOC : LISTE DES MODULES DU SEMESTRE SUIVIS */}
      <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
        <h3 className={`font-semibold ${textPrimary} flex items-center gap-2 mb-4 text-lg`}>
          <GraduationCap size={20} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
          Mes Modules suivis ({etudiantData?.stats?.total_modules || etudiantData?.modules?.length || 0})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {etudiantData?.modules && etudiantData.modules.length > 0 ? (
            etudiantData.modules.map((mod, index) => (
              <div key={index} className="p-4 rounded-xl border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30">
                <span className="text-xs font-mono font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] block mb-1">
                  {mod.code}
                </span>
                <p className={`text-sm font-medium ${textPrimary}`}>{mod.intitule}</p>
              </div>
            ))
          ) : (
            <p className={`text-sm ${textMuted} col-span-full`}>Aucun module assigné pour ce semestre.</p>
          )}
        </div>
      </div>

      {/* Cartes de services */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Accès Emploi du Temps */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h3 className={`font-semibold ${textPrimary} flex items-center gap-2 mb-2`}>
            <Calendar size={18} /> Emploi du temps
          </h3>
          <p className={`text-sm ${textMuted} mb-4`}>Consultez votre planning hebdomadaire interactif.</p>
          <a href="/espace-etudiant/emploi" className="inline-block text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] text-sm font-medium hover:underline">
            Voir mon emploi du temps →
          </a>
        </div>

        {/* Exportation PDF */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h3 className={`font-semibold ${textPrimary} flex items-center gap-2 mb-2`}>
            <FileText size={18} /> Générer l'emploi du temps (PDF)
          </h3>
          <p className={`text-sm ${textMuted} mb-4`}>
            Téléchargez votre planning complet du semestre au format PDF officiel.
          </p>
          <button
            onClick={handleGeneratePDF}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] text-white rounded-lg text-sm font-medium hover:opacity-90 transition"
          >
            <FileText size={16} /> Télécharger PDF
          </button>
        </div>
      </div>
    </div>
  );
};

export default EspaceEtudiant;