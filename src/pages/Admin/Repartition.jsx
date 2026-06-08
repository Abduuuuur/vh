import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { 
  ShieldAlert, AlertTriangle, CheckCircle, Plus, Edit, Trash2, X, Clock 
} from 'lucide-react';



const Repartition = () => {
  const { darkMode } = useTheme();

  // Main State Management
  const [enseignants, setEnseignants] = useState([]);
  const [modules, setModules] = useState([]);
  const [affectations, setAffectations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);
  const [modulesDisponibles, setModulesDisponibles] = useState([]);
  const [moduleSelectionne, setModuleSelectionne] = useState('');

  // Distribution Assignment Form State
  const [selectedProf, setSelectedProf] = useState('');
  const [selectedModule, setSelectedModule] = useState('');
  const [cm, setCm] = useState(0);
  const [td, setTd] = useState(0);
  const [tp, setTp] = useState(0);

  // Modal Control toggles
  const [showEnseignantModal, setShowEnseignantModal] = useState(false);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [currentItem, setCurrentItem] = useState(null);
  
  // Modal Sub-forms state
  const [enseignantForm, setEnseignantForm] = useState({ first_name: '', last_name: '', email: '', grade: 'PA', charge_statutaire: 240 });
  const [moduleForm, setModuleForm] = useState({ code: '', nom: '', filiere: '' });

  // Currently Editing assignment reference
  const [editingAffectation, setEditingAffectation] = useState(null);


  useEffect(() => {
    const chargerModules = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
  
        const response = await fetch('http://127.0.0.1:8000/api/tous-les-modules/', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });
  
        if (response.ok) {
          const data = await response.json();
          console.log("Données reçues du backend :", data); // 🌟 AJOUTE CECI
          setModulesDisponibles(data);
        } else {
          console.error("Erreur de réponse serveur:", response.status);
        }
      } catch (err) {
        console.error("Erreur lors du chargement des modules:", err);
      }
    };
  
    chargerModules();
  }, []);

  // ======================== AUTHENTICATED FETCH NETWORK INTERCEPTOR ========================
  const getAuthHeaders = () => {
    const token = localStorage.getItem('accessToken');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  const authenticatedFetch = async (url, options = {}) => {
    options.headers = { ...getAuthHeaders(), ...options.headers };
    let response = await fetch(url, options);

    if (response.status === 401) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const refreshRes = await fetch('http://127.0.0.1:8000/api/token/refresh/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh: refreshToken })
          });

          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            localStorage.setItem('accessToken', refreshData.access);
            options.headers['Authorization'] = `Bearer ${refreshData.access}`;
            response = await fetch(url, options);
          } else {
            localStorage.clear();
            window.location.href = '/login';
          }
        } catch (err) {
          console.error("Token refresh fallback failed:", err);
        }
      }
    }
    return response;
  };

  // ======================== BACKEND API INTERACTION METHODS ========================
  const loadAllData = async () => {
    setLoading(true);
    try {
      const [ensRes, modsRes, affsRes] = await Promise.all([
        authenticatedFetch('http://127.0.0.1:8000/api/enseignants/'),
        authenticatedFetch('http://127.0.0.1:8000/api/modules/'),
        authenticatedFetch('http://127.0.0.1:8000/api/affectations/')
      ]);

      if (!ensRes.ok || !modsRes.ok || !affsRes.ok) throw new Error("API sync rejected.");

      const ensData = await ensRes.json();
      const modsData = await modsRes.json();
      const affsData = await affsRes.json();

      setEnseignants(ensData);
      setModules(modsData);

      // ========================================================================
      // AGREGATION ET RECONSTRUCTION DE LA MATRICE (CM, TD, TP) POUR LE TABLEAU
      // ========================================================================
      const grouped = {};

      affsData.forEach(aff => {
        // Dans ton modèle Django, l'ID du module est dans 'aff.cours'
        const profId = aff.enseignant;
        const coursId = aff.cours; 
        const key = `${profId}-${coursId}`;

        if (!grouped[key]) {
          const foundProf = ensData.find(e => e.id === profId);
          const foundMod = modulesDisponibles.find(m => Number(m.id) === Number(coursId));
          grouped[key] = {
            id: key, // Clé virtuelle pour le composant React
            enseignant: profId,
            module: coursId,
            profNom: foundProf ? `Prof. ${foundProf.user?.first_name} ${foundProf.user?.last_name}` : 'Enseignant Inconnu',
            
            // 🌟 CORRECTION : Extraction sécurisée selon la nouvelle structure de l'API
            moduleNom: foundMod 
              ? (foundMod.label_complet || foundMod.nom || (foundMod.code ? `[${foundMod.code}] ${foundMod.nom}` : 'Module'))
              : 'Module Inconnu',
              
            cm: 0,
            td: 0,
            tp: 0,
            rawIds: [] // Garde en mémoire les vrais IDs de la BDD pour la modification/suppression
        };
        }

        // On accumule les heures selon le type de séance renvoyé par Django
        if (aff.type_seance === 'CM') grouped[key].cm += aff.heures_attribuees;
        if (aff.type_seance === 'TD') grouped[key].td += aff.heures_attribuees;
        if (aff.type_seance === 'TP') grouped[key].tp += aff.heures_attribuees;
        
        grouped[key].rawIds.push(aff.id);
      });

      // On transforme l'objet groupé en tableau pour l'état React
      setAffectations(Object.values(grouped));

    } catch (err) {
      showMessage('Erreur lors de la synchronisation avec le serveur Django', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    loadAllData();
  }, []);

  const showMessage = (text, type) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  // ======================== TEACHER ROUTING OPERATIONS ========================
  const handleSaveEnseignant = async () => {
    if (!enseignantForm.first_name || !enseignantForm.last_name || !enseignantForm.email) return;
    try {
      let response;
      if (editMode && currentItem) {
        response = await authenticatedFetch(`http://127.0.0.1:8000/api/enseignants/${currentItem.id}/`, {
          method: 'PUT',
          body: JSON.stringify({
            user: { first_name: enseignantForm.first_name, last_name: enseignantForm.last_name, email: enseignantForm.email },
            grade: enseignantForm.grade,
            charge_statutaire: parseInt(enseignantForm.charge_statutaire)
          })
        });
      } else {
        response = await authenticatedFetch('http://127.0.0.1:8000/api/enseignants/', {
          method: 'POST',
          body: JSON.stringify({
            user: { first_name: enseignantForm.first_name, last_name: enseignantForm.last_name, email: enseignantForm.email, password: 'Password123!' },
            grade: enseignantForm.grade,
            charge_statutaire: parseInt(enseignantForm.charge_statutaire)
          })
        });
      }

      if (response.ok) {
        showMessage(editMode ? 'Enseignant mis à jour' : 'Enseignant créé avec succès', 'success');
        setShowEnseignantModal(false);
        resetEnseignantForm();
        loadAllData();
      } else {
        const errors = await response.json();
        showMessage(JSON.stringify(errors), 'error');
        if (errors.user) {
          const userErrors = Object.entries(errors.user).map(([field, msg]) => `${field} : ${msg}`).join(', ');
          showMessage(`Erreur Utilisateur (${userErrors})`, 'error');
        } else {
          showMessage(JSON.stringify(errors), 'error');
        }
      }
    } catch (err) {
      showMessage('Échec de la communication réseau.', 'error');
    }
  };

  const handleDeleteEnseignant = async (id) => {
    if (!window.confirm('Supprimer définitivement cet enseignant ?')) return;
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/enseignants/${id}/`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('Enseignant effacé', 'success');
        loadAllData();
      }
    } catch (err) {
      showMessage('Erreur réseau.', 'error');
    }
  };

  const openEditEnseignant = (ens) => {
    setEditMode(true);
    setCurrentItem(ens);
    setEnseignantForm({
      first_name: ens.user?.first_name || '',
      last_name: ens.user?.last_name || '',
      email: ens.user?.email || '',
      grade: ens.grade || 'PA',
      charge_statutaire: ens.charge_statutaire || 240
    });
    setShowEnseignantModal(true);
  };

  const resetEnseignantForm = () => {
    setEnseignantForm({ first_name: '', last_name: '', email: '', grade: 'PA', charge_statutaire: 240 });
    setEditMode(false);
    setCurrentItem(null);
  };

  // ======================== MODULE ROUTING OPERATIONS ========================
  const handleSaveModule = async () => {
    if (!moduleForm.code || !moduleForm.nom) return;
    try {
      let response;
      const payload = { code: moduleForm.code, nom: moduleForm.nom, filiere_id: moduleForm.filiere || null };
      
      if (editMode && currentItem) {
        response = await authenticatedFetch(`http://127.0.0.1:8000/api/modules/${currentItem.id}/`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        response = await authenticatedFetch('http://127.0.0.1:8000/api/modules/', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        showMessage('Module enregistré', 'success');
        setShowModuleModal(false);
        resetModuleForm();
        loadAllData();
      }
    } catch (err) {
      showMessage('Erreur réseau module.', 'error');
    }
  };

  const handleDeleteModule = async (id) => {
    if (!window.confirm('Supprimer ce module ?')) return;
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/modules/${id}/`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('Module effacé', 'success');
        loadAllData();
      }
    } catch (err) {
      showMessage('Erreur réseau.', 'error');
    }
  };

  const openEditModule = (mod) => {
    setEditMode(true);
    setCurrentItem(mod);
    setModuleForm({ code: mod.code, nom: mod.nom, filiere: mod.filiere });
    setShowModuleModal(true);
  };

  const resetModuleForm = () => {
    setModuleForm({ code: '', nom: '', filiere: '' });
    setEditMode(false);
    setCurrentItem(null);
  };

  // ======================== HOUR DISTRIBUTION (AFFECTATIONS) MANAGEMENT ========================
  const currentProfObj = enseignants.find(p => p.id === Number(selectedProf));
  const newHoursTotal = cm + td + tp;
  
  // Calculate potential workload modification ceiling limits dynamically
  const activeEnrolledHours = currentProfObj 
  ? affectations
      .filter(a => Number(a.enseignant) === currentProfObj.id)
      .reduce((sum, a) => sum + (a.cm + a.td + a.tp), 0)
  : 0;
  const oldAssignmentHours = editingAffectation 
  ? (editingAffectation.cm + editingAffectation.td + editingAffectation.tp) 
  : 0;
  const computedLoadPreview = activeEnrolledHours - oldAssignmentHours + newHoursTotal;
  const targetMaxCeiling = currentProfObj ? (currentProfObj.charge_statutaire || 240) : 240;
  const isCeilingBreached = computedLoadPreview > targetMaxCeiling;
  const isProfAlreadyFull = !editingAffectation && currentProfObj && activeEnrolledHours >= targetMaxCeiling;

  const saveAssignmentSubmit = async (e) => {
    e.preventDefault();
    
    // 1. Validation de base : on s'assure que les sélections sont faites
    if (!selectedProf || !selectedModule) {
      showMessage("Veuillez sélectionner un enseignant et un module.", "error");
      return;
    }

    // 2. Si on n'est PAS en mode édition, on bloque si le prof n'a plus de place
    if (!editingAffectation && currentProfObj) {
      if (activeEnrolledHours >= targetMaxCeiling) {
        showMessage("Action impossible : Cet enseignant a déjà atteint son plafond d'heures !", "error");
        return; // 🛑 ON S'ARRÊTE ICI, LE CODE NE CONTINUERA PAS
      }
    }

    // 3. Validation si le total des heures saisies est à zéro
    if (newHoursTotal === 0) {
      showMessage("Veuillez attribuer au moins une heure (CM, TD ou TP).", "error");
      return;
    }
    
    // 4. Validation si la nouvelle saisie dépasse le plafond global
    if (isCeilingBreached) {
      showMessage("Annulation : L'affectation dépasse la charge statutaire maximale de l'enseignant.", 'error');
      return;
    }

    const payload = {
      enseignant: Number(selectedProf),
      module: Number(selectedModule),
      cm: parseInt(cm) || 0,
      td: parseInt(td) || 0,
      tp: parseInt(tp) || 0
    };

    try {
      let response;
      if (editingAffectation) {
        response = await authenticatedFetch(`http://127.0.0.1:8000/api/affectations/${editingAffectation.id}/`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        response = await authenticatedFetch('http://127.0.0.1:8000/api/affectations/', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      if (response.ok) {
        showMessage(editingAffectation ? 'Affectation modifiée' : 'Affectation ajoutée avec succès', 'success');
        resetAffectationForm();
        loadAllData(); 
      } else {
        const apiErr = await response.json();
        showMessage(apiErr.error || JSON.stringify(apiErr), 'error');
      }
    } catch (err) {
      showMessage('Erreur lors du traitement de la répartition.', 'error');
    }
  };

  const handleEditAffectation = (aff) => {
    setEditingAffectation(aff);
    setSelectedProf(aff.enseignant.toString());
    setSelectedModule(aff.module.toString());
    setCm(aff.cm);
    setTd(aff.td);
    setTp(aff.tp);
  };

  const handleDeleteAffectation = async (affectationGroup) => {
    if (!window.confirm('Retirer cette affectation d’heures (CM, TD, TP) ?')) return;
    
    try {
      // 🌟 On récupère le tableau des vrais IDs de la BDD (ex: [15, 16])
      const idsToDelete = affectationGroup.rawIds || [];
      
      if (idsToDelete.length === 0) {
        showMessage("Impossible de supprimer : aucun identifiant réel trouvé.", "error");
        return;
      }

      // 🌟 On lance toutes les requêtes DELETE en parallèle pour nettoyer la BDD
      const deletePromises = idsToDelete.map(id =>
        authenticatedFetch(`http://127.0.0.1:8000/api/affectations/${id}/`, { method: 'DELETE' })
      );

      const responses = await Promise.all(deletePromises);
      
      // On vérifie si toutes les suppressions ont réussi
      if (responses.every(res => res.ok)) {
        showMessage('Affectation complètement supprimée', 'success');
        loadAllData(); // Rechargement de la matrice
      } else {
        showMessage('Certaines lignes n’ont pas pu être supprimées.', 'error');
      }

    } catch (err) {
      showMessage('Erreur serveur lors de la suppression.', 'error');
    }
  };

  const resetAffectationForm = () => {
    setEditingAffectation(null);
    setSelectedProf('');
    setSelectedModule('');
    setCm(0); setTd(0); setTp(0);
  };

  // Variable CSS bindings
  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-800' : 'border-gray-100';
  const inputBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';
  const inputBorder = darkMode ? 'border-gray-700' : 'border-gray-200';

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-24 gap-3">
        <div className="w-10 h-10 border-4 border-[rgb(20,119,171)] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-gray-400">Chargement des matrices de répartition...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Répartition des heures</h1>
        <div className="space-x-2">
          <button onClick={() => { resetEnseignantForm(); setShowEnseignantModal(true); }} className="px-3 py-2 bg-[rgb(20,119,171)] text-white rounded-lg text-sm transition hover:opacity-90">
            <Plus size={16} className="inline mr-1" /> Enseignant
          </button>
          <button onClick={() => { resetModuleForm(); setShowModuleModal(true); }} className="px-3 py-2 bg-[rgb(247,148,30)] text-white rounded-lg text-sm transition hover:opacity-90">
            <Plus size={16} className="inline mr-1" /> Module
          </button>
        </div>
      </div>

      {msg && (
        <div className={`p-3 rounded-xl text-sm flex items-center gap-2 ${msg.type === 'error' ? 'bg-red-50 text-red-800 border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900' : 'bg-green-50 text-green-800 border border-green-200 dark:bg-green-950/30 dark:text-green-300 dark:border-green-900'}`}>
          {msg.type === 'error' ? <AlertTriangle size={16} /> : <CheckCircle size={16} />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Distribution Entry Form */}
        <div className={`lg:col-span-2 ${bgCard} rounded-2xl border ${border} p-6`}>
          <h2 className={`text-lg font-semibold ${textPrimary} mb-4`}>
            {editingAffectation ? 'Modifier l\'affectation sélectionnée' : 'Nouvelle affectation de cours'}
          </h2>
          <form onSubmit={saveAssignmentSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-gray-400 block mb-1">Sélectionner l'Enseignant</label>
              <select value={selectedProf} onChange={(e) => setSelectedProf(e.target.value)} className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} required>
  <option value="">-- Choisir un enseignant --</option>
  {enseignants.map(p => {
    // 🌟 On calcule les heures réelles pour chaque prof dans la liste
    const totalProfHours = affectations
      .filter(a => Number(a.enseignant) === p.id)
      .reduce((sum, a) => sum + (a.cm + a.td + a.tp), 0);

    return (
      <option key={p.id} value={p.id}>
        {p.user?.first_name} {p.user?.last_name} ({totalProfHours}h / {p.charge_statutaire}h)
      </option>
    );
  })}
</select>
          </div>

          <div>
            <label className="text-xs text-gray-400 block mb-1">Sélectionner le Module Cible</label>
            <select 
              value={selectedModule} // 🌟 Liaison avec le bon état pour la validation
              onChange={(e) => {
                // 🌟 On met à jour toutes les variantes possibles pour la sécurité
                if (typeof setSelectedModule === 'function') setSelectedModule(e.target.value);
                if (typeof setModuleSelectionne === 'function') setModuleSelectionne(e.target.value);
              }}
              className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
              required
            >
              <option value="" className={`${inputBg} ${textPrimary}`}>
                -- Sélectionner le Module Cible --
              </option>
              {modulesDisponibles && modulesDisponibles.map((mod) => {
                const txt = mod.label_complet || mod.nom || "Module";
                return (
                  <option 
                    key={mod.id} 
                    value={mod.id} 
                    className={`${inputBg} ${textPrimary}`}
                  >
                    {txt}
                  </option>
                );
              })}
            </select>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={`text-xs ${textMuted} block mb-1 font-bold`}>Cours Magistral (CM)</label>
                <input type="number" min="0" value={cm} onChange={(e) => setCm(Math.max(0, Number(e.target.value)))} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              </div>
              <div>
                <label className={`text-xs ${textMuted} block mb-1 font-bold`}>Travaux Dirigés (TD)</label>
                <input type="number" min="0" value={td} onChange={(e) => setTd(Math.max(0, Number(e.target.value)))} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              </div>
              <div>
                <label className={`text-xs ${textMuted} block mb-1 font-bold`}>Travaux Pratiques (TP)</label>
                <input type="number" min="0" value={tp} onChange={(e) => setTp(Math.max(0, Number(e.target.value)))} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
            <button 
  type="submit" 
  disabled={isCeilingBreached || isProfAlreadyFull} 
  className={`flex-1 py-2.5 rounded-lg text-white font-medium transition ${
    (isCeilingBreached || isProfAlreadyFull) ? 'bg-gray-400 dark:bg-gray-700 cursor-not-allowed opacity-50' : 'bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] hover:opacity-95'
  }`}
>
  {isProfAlreadyFull ? 'Enseignant saturé' : editingAffectation ? 'Mettre à jour l\'affectation' : `Affecter ${newHoursTotal} heures`}
</button>
              {editingAffectation && (
                <button type="button" onClick={resetAffectationForm} className="px-4 py-2 border rounded-lg dark:border-gray-700 text-sm">Annuler</button>
              )}
            </div>
          </form>
        </div>

        {/* Real-time Workload Load Controller */}
        <div className={`${bgCard} rounded-2xl border ${border} p-6 flex flex-col justify-between`}>
          <div>
            <h3 className={`font-semibold ${textPrimary} mb-1`}>Contrôle de charge</h3>
            <p className="text-xs text-gray-500 mb-4">Calcul prévisionnel des volumes horaires cumulés</p>
            {currentProfObj ? (
              <div className="space-y-4">
                <div>
                  <div className="text-3xl font-black tracking-tight">{computedLoadPreview}<span className="text-sm font-normal text-gray-400"> / {targetMaxCeiling}h</span></div>
                  <p className="text-xs text-gray-400 mt-1">État actuel: {activeEnrolledHours}h affectées</p>
                </div>
                
                <div className="w-full bg-gray-200 dark:bg-gray-800 rounded-full h-2.5">
                  <div className={`rounded-full h-2.5 transition-all duration-300 ${isCeilingBreached ? 'bg-red-500' : 'bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)]'}`} style={{ width: `${Math.min((computedLoadPreview / targetMaxCeiling) * 100, 100)}%` }}></div>
                </div>
                
                {isCeilingBreached && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl text-red-600 dark:text-red-400 text-xs flex items-start gap-1.5 font-medium animate-pulse">
                    <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <strong>Dépassement détecté !</strong> Ce volume excède le quota statutaire annuel alloué pour ce grade.
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl text-xs text-gray-400">
                Sélectionnez un enseignant pour afficher sa jauge de charge.
              </div>
            )}
          </div>
          <div className="text-center text-[10px] text-gray-500 mt-4">FSM Volume Horaire Engine</div>
        </div>
      </div>

      {/* Teachers Sub-Table Panel */}
      <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden`}>
        <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/20">
          <h3 className={`font-semibold text-sm ${textPrimary}`}>Synthèse des Enseignants</h3>
          <span className="text-xs px-2 py-0.5 rounded-md bg-gray-200 dark:bg-gray-800 text-gray-500">{enseignants.length} inscrits</span>
        </div>
        <table className="w-full text-left border-collapse">
          <thead className="text-xs text-gray-400 uppercase bg-gray-50/40 dark:bg-gray-800/10 border-b dark:border-gray-800">
            <tr>
              <th className="p-3">Nom Complet</th>
              <th className="p-3">Grade</th>
              <th className="p-3">Volume Horaire Effectif</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">
          {enseignants.map(e => {
  const realHours = affectations
    .filter(a => Number(a.enseignant) === e.id)
    .reduce((sum, a) => sum + (a.cm + a.td + a.tp), 0);

  return (
    <tr key={e.id} className="hover:bg-gray-50/40 dark:hover:bg-gray-800/10">
      <td className="p-3 font-medium">{e.user?.first_name} {e.user?.last_name}</td>
      <td className="p-3 text-xs"><span className="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono">{e.grade}</span></td>
      <td className="p-3">
        <div className="flex items-center gap-1 text-xs">
          <Clock size={12} className="text-gray-400" /> {realHours} / {e.charge_statutaire}h
        </div>
      </td>
      <td className="p-3 text-right">
        <button onClick={() => openEditEnseignant(e)} className="text-blue-500 hover:text-blue-700 mr-3"><Edit size={15} /></button>
        <button onClick={() => handleDeleteEnseignant(e.id)} className="text-red-500 hover:text-red-700"><Trash2 size={15} /></button>
      </td>
    </tr>
  );
})}
          </tbody>
        </table>
      </div>

      {/* Modules Sub-Table Panel */}
      <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden`}>
  <div className="p-4 border-b dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-800/20">
    <h3 className={`font-semibold text-sm ${textPrimary}`}>Index des Modules</h3>
    {/* 🌟 Utilisations de modulesDisponibles au lieu de modules */}
    <span className="text-xs px-2 py-0.5 rounded-md bg-gray-200 dark:bg-gray-800 text-gray-500">
      {(modulesDisponibles || []).length} au catalogue
    </span>
  </div>
  <table className="w-full text-left border-collapse">
    <thead className="text-xs text-gray-400 uppercase bg-gray-50/40 dark:bg-gray-800/10 border-b dark:border-gray-800">
      <tr>
        <th className="p-3">Filière / Code</th>
        <th className="p-3">Intitulé de l'unité</th>
        <th className="p-3 text-right">Actions</th>
      </tr>
    </thead>
    <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">
      {modulesDisponibles && modulesDisponibles.map(m => {
        // 🌟 Extraction adaptative pour le code/filière et le nom
        const codeAffichage = m.filiere || m.code || "---";
        const nomAffichage = m.nom || m.label_complet || "Module sans nom";

        return (
          <tr key={m.id} className="hover:bg-gray-50/40 dark:hover:bg-gray-800/10">
            <td className="p-3 font-mono text-xs font-bold text-gray-500">
              {codeAffichage}
            </td>
            <td className={`p-3 ${textPrimary}`}>
              {nomAffichage}
            </td>
            <td className="p-3 text-right">
              <button onClick={() => openEditModule(m)} className="text-blue-500 hover:text-blue-700 mr-3">
                <Edit size={15} />
              </button>
              <button onClick={() => handleDeleteModule(m.id)} className="text-red-500 hover:text-red-700">
                <Trash2 size={15} />
              </button>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
</div>

      {/* Distribution Matrix History Panel */}
      <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden`}>
        <div className="p-4 border-b dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/20">
          <h3 className={`font-semibold text-sm ${textPrimary}`}>Historique Matriciel des Affectations</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="text-xs text-gray-400 uppercase bg-gray-50/40 dark:bg-gray-800/10 border-b dark:border-gray-800">
              <tr>
                <th className="p-3">Enseignant</th>
                <th className="p-3">Module</th>
                <th className="p-3">Clé de Répartition (CM / TD / TP)</th>
                <th className="p-3">Total Attribué</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-sm">
              {affectations.map(a => {
                // 🌟 CORRECTION DIRECTE : Recherche dynamique du module dans le catalogue fonctionnel
                const targetModuleId = a.module?.id || a.module || a.cours?.id || a.cours;
                const foundMod = modulesDisponibles?.find(m => m.id?.toString() === targetModuleId?.toString());
                
                // Extraction sécurisée du nom
                const nomModuleAffichage = foundMod 
                  ? (foundMod.nom || foundMod.label_complet) 
                  : (a.moduleNom || a.module?.nom || 'Module Inconnu');

                return (
                  <tr key={a.id} className="hover:bg-gray-50/40 dark:hover:bg-gray-800/10">
                    <td className="p-3 font-medium text-gray-700 dark:text-gray-300">{a.profNom || "Enseignant"}</td>
                    
                    {/* 🌟 Affichage du nom corrigé ici */}
                    <td className={`p-3 ${textPrimary}`}>{nomModuleAffichage}</td>
                    
                    <td className="p-3 text-xs text-gray-500 font-mono">
                      <span className="bg-blue-50 dark:bg-blue-950/40 px-1 py-0.5 rounded text-blue-600">CM: {a.cm}h</span> | 
                      <span className="bg-amber-50 dark:bg-amber-950/40 px-1 py-0.5 rounded text-amber-600"> TD: {a.td}h</span> | 
                      <span className="bg-purple-50 dark:bg-purple-950/40 px-1 py-0.5 rounded text-purple-600"> TP: {a.tp}h</span>
                    </td>
                    <td className="p-3 font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">{(a.cm || 0) + (a.td || 0) + (a.tp || 0)}h</td>
                    <td className="p-3 text-right">
                      <button onClick={() => handleEditAffectation(a)} className="text-blue-500 hover:text-blue-700 mr-3"><Edit size={15} /></button>
                      <button 
                        onClick={() => handleDeleteAffectation(a)} 
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {affectations.length === 0 && (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-gray-400 text-xs">Aucune affectation enregistrée dans le système.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: CREATE/EDIT TEACHER PROFILE */}
      {showEnseignantModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
          <div className={`${bgCard} rounded-2xl max-w-md w-full p-6 border ${border} shadow-2xl`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className={`text-xl font-bold ${textPrimary}`}>{editMode ? 'Modifier' : 'Ajouter'} un enseignant</h2>
              <button onClick={() => setShowEnseignantModal(false)} className="text-gray-400 hover:text-gray-200"><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div className="flex gap-2">
                <input type="text" placeholder="Prénom" value={enseignantForm.first_name} onChange={e => setEnseignantForm({...enseignantForm, first_name: e.target.value})} className={`w-1/2 p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
                <input type="text" placeholder="Nom" value={enseignantForm.last_name} onChange={e => setEnseignantForm({...enseignantForm, last_name: e.target.value})} className={`w-1/2 p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              </div>
              <input type="email" placeholder="Adresse Email" value={enseignantForm.email} onChange={e => setEnseignantForm({...enseignantForm, email: e.target.value})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              
              <div className="flex gap-2">
                <div className="w-1/2">
                  <label className="text-[10px] text-gray-400 block mb-0.5">Grade Académique</label>
                  <select value={enseignantForm.grade} onChange={e => {
                    let h = 240;
                    if (e.target.value === 'PES') h = 190;
                    if (e.target.value === 'PH') h = 210;
                    setEnseignantForm({...enseignantForm, grade: e.target.value, charge_statutaire: h});
                  }} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`}>
                    <option value="PA">PA</option>
                    <option value="PH">PH</option>
                    <option value="PES">PES</option>
                  </select>
                </div>
                <div className="w-1/2">
                  <label className="text-[10px] text-gray-400 block mb-0.5">Plafond Statutaire (h)</label>
                  <input type="number" placeholder="Max hours" value={enseignantForm.charge_statutaire} onChange={e => setEnseignantForm({...enseignantForm, charge_statutaire: parseInt(e.target.value) || 0})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
                </div>
              </div>
              <button onClick={handleSaveEnseignant} className="w-full mt-2 py-2 bg-[rgb(20,119,171)] text-white rounded-lg font-medium transition hover:opacity-90">Enregistrer l'enseignant</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE/EDIT MODULE OBJECT */}
      {showModuleModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-xs">
          <div className={`${bgCard} rounded-2xl max-w-md w-full p-6 border ${border} shadow-2xl`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className={`text-xl font-bold ${textPrimary}`}>{editMode ? 'Modifier' : 'Ajouter'} un module</h2>
              <button onClick={() => setShowModuleModal(false)} className="text-gray-400 hover:text-gray-200"><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <input type="text" placeholder="Code unique (ex: INF101)" value={moduleForm.code} onChange={e => setModuleForm({...moduleForm, code: e.target.value.toUpperCase()})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              <input type="text" placeholder="Intitulé du module" value={moduleForm.nom} onChange={e => setModuleForm({...moduleForm, nom: e.target.value})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              <input type="number" placeholder="ID Filière Optionnel (ex: 1)" value={moduleForm.filiere} onChange={e => setModuleForm({...moduleForm, filiere: e.target.value})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              <button onClick={handleSaveModule} className="w-full mt-2 py-2 bg-[rgb(247,148,30)] text-white rounded-lg font-medium transition hover:opacity-90">Enregistrer le module</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default Repartition;