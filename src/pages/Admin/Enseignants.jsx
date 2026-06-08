import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Search, Trash2, Mail, Clock, UserPlus, AlertCircle } from 'lucide-react';

const Enseignants = () => {
  const { darkMode } = useTheme();
  const [search, setSearch] = useState('');
  
  // Dynamic database states
  const [profs, setProfs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [showModal, setShowModal] = useState(false);
  const [newProf, setNewProf] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: 'Password123!', // Default temporary password for newly provisioned accounts
    grade: 'PA',
    charge_statutaire: 240
  });

  // Centralized helper to extract headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('accessToken');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  // JWT Interceptor for processing expired token renewals
  const authenticatedFetch = async (url, options = {}) => {
    options.headers = {
      ...getAuthHeaders(),
      ...options.headers
    };

    let response = await fetch(url, options);

    if (response.status === 401) {
      console.warn("Access token expired on teachers view. Requesting replacement...");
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
          console.error("Network fallback failure:", err);
        }
      }
    }
    return response;
  };

  // 1. Fetch Teacher Profiles from API
  const fetchEnseignants = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/enseignants/');
      if (!response.ok) throw new Error("Impossible de récupérer la liste des enseignants.");
      
      const data = await response.json();
      setProfs(data);
    } catch (err) {
      console.error(err);
      setError("Erreur réseau lors de la récupération des données enseignants.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnseignants();
  }, []);

  const updateCharge = async (id, nouvelleValeur) => {
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/enseignants/${id}/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ charge_statutaire: parseInt(nouvelleValeur) })
      });
  
      if (response.ok) {
        fetchEnseignants(); // Recharge la liste pour refléter le changement
      } else {
        alert("Erreur lors de la mise à jour");
      }
    } catch (err) {
      console.error("Erreur réseau:", err);
    }
  };

  // 2. HTTP POST Request: Provision an account and profile
  const addProf = async () => {
    // 1. Validation de base
    if (!newProf.first_name || !newProf.last_name || !newProf.email) {
      setError("Veuillez remplir le prénom, le nom et l'adresse email.");
      return;
    }
  
    // 2. Validation du domaine email
    if (!newProf.email.endsWith('@edu.umi.ma')) {
      setError("L'adresse email doit obligatoirement se terminer par @edu.umi.ma");
      return;
    }
  
    // 3. GÉNÉRATION AUTOMATIQUE DU MOT DE PASSE (Prénom + Nom)
    // On met tout en minuscules pour éviter les erreurs de casse
    const generatedPassword = `${newProf.first_name.toLowerCase()}${newProf.last_name.toLowerCase()}`;
  
    setError('');
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/enseignants/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: {
            email: newProf.email,
            first_name: newProf.first_name,
            last_name: newProf.last_name,
            password: generatedPassword, // Utilisation du mot de passe généré
          },
          grade: newProf.grade,
          charge_statutaire: parseInt(newProf.charge_statutaire),
        })
      });
  
      if (response.ok) {
        await fetchEnseignants();
        setShowModal(false);
        setNewProf({
          first_name: '',
          last_name: '',
          email: '',
          password: 'Password123!', // Valeur par défaut pour le prochain
          grade: 'PA',
          charge_statutaire: 240
        });
      } else {
        const errData = await response.json();
        setError(errData.detail || "Erreur lors de la création.");
      }
    } catch (err) {
      setError("Erreur de connexion avec le serveur.");
    }
  };

  // 3. HTTP DELETE Request: Remove Profile/User from records
  const deleteProf = async (id) => {
    if (!window.confirm('Supprimer définitivement cet enseignant ?')) return;
    setError('');
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/enseignants/${id}/`, {
        method: 'DELETE'
      });

      if (response.ok) {
        fetchEnseignants();
      } else {
        setError("Échec de la suppression de l'enseignant ciblé.");
      }
    } catch (err) {
      setError("Erreur réseau survenue.");
    }
  };

  // Dynamic row-by-row item search filtering logic
  const filtered = profs.filter(p => {
    const fullName = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.toLowerCase();
    const email = (p.user?.email || '').toLowerCase();
    return fullName.includes(search.toLowerCase()) || email.includes(search.toLowerCase());
  });

  // Theme variable bindings
  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const border = darkMode ? 'border-gray-800' : 'border-gray-100';
  const inputBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';
  const inputBorder = darkMode ? 'border-gray-700' : 'border-gray-200';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Enseignants</h1>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] text-white rounded-lg text-sm">
          <UserPlus size={16} /> Ajouter
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 p-3 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
        <input type="text" placeholder="Rechercher par nom ou email..." value={search} onChange={(e) => setSearch(e.target.value)} className={`w-full pl-10 pr-4 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} focus:ring-2 focus:ring-[rgb(20,119,171)] dark:focus:ring-[rgb(247,148,30)]`} />
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-4 border-[rgb(20,119,171)] border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden`}>
          <table className="w-full text-left">
            <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} border-b ${border}`}>
              <tr className="text-xs font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Nom Complet</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Grade / Statut</th>
                <th className="py-3 px-4">Volume Horaire Planifié</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {filtered.map(p => {
                const totalHoursCalculated = p.heures_attribuees || 0; 
                const targetMax = p.charge_statutaire || 240;
                const ratio = Math.min((totalHoursCalculated / targetMax) * 100, 100);

                return (
                  <tr key={p.id} className={`${textPrimary} text-sm`}>
                    <td className="py-3 px-4 font-medium">
                      {p.user?.first_name} {p.user?.last_name}
                    </td>
                    <td className="py-3 px-4 items-center gap-1">
                      <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                        <Mail size={13} /> {p.user?.email}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200">
                        Grade: {p.grade}
                      </span>
                    </td>
                    <td className="py-3 px-4">
  <div className="flex items-center gap-2 text-xs font-medium">
    <Clock size={13} className="text-gray-400" />
    <span>{totalHoursCalculated} / {targetMax}h</span>
  </div>
  
  {/* Barre de progression */}
  <div className="w-32 bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 mt-1 overflow-hidden">
    <div 
      className={`h-full rounded-full transition-all duration-500 ${
        ratio >= 100 ? 'bg-red-500' : 'bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)]'
      }`} 
      style={{ width: `${ratio}%` }}
    ></div>
  </div>
</td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={() => deleteProf(p.id)} className="text-red-500 hover:text-red-700 transition">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="5" className="text-center py-8 text-gray-500 text-sm">Aucun enseignant trouvé.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className={`${bgCard} rounded-2xl p-6 w-full max-w-md border ${border}`}>
            <h2 className={`text-xl font-bold ${textPrimary} mb-4`}>Ajouter un enseignant</h2>
            <div className="space-y-3">
              <div className="flex gap-2">
                <input type="text" placeholder="Prénom" value={newProf.first_name} onChange={(e) => setNewProf({...newProf, first_name: e.target.value})} className={`w-1/2 p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
                <input type="text" placeholder="Nom" value={newProf.last_name} onChange={(e) => setNewProf({...newProf, last_name: e.target.value})} className={`w-1/2 p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              </div>
              <input type="email" placeholder="Adresse Email (ex: nom@fsm.ma)" value={newProf.email} onChange={(e) => setNewProf({...newProf, email: e.target.value})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
              
              <div className="flex gap-2">
                <div className="w-1/2">
                  <label className="text-xs text-gray-400 block mb-1">Grade Académique</label>
                  <select value={newProf.grade} onChange={(e) => {
                    let targetHours = 240;
                    if (e.target.value === 'PES') targetHours = 190;
                    if (e.target.value === 'PH') targetHours = 210;
                    setNewProf({...newProf, grade: e.target.value, charge_statutaire: targetHours});
                  }} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`}>
                    <option value="PA">PA (Prof Assistant)</option>
                    <option value="PH">PH (Habilité)</option>
                    <option value="PES">PES (Enseignement Sup.)</option>
                  </select>
                </div>
                <div className="w-1/2">
                  <label className="text-xs text-gray-400 block mb-1">Charge Annuelle (h)</label>
                  <input type="number" placeholder="Heures obligatoires" value={newProf.charge_statutaire} onChange={(e) => setNewProf({...newProf, charge_statutaire: parseInt(e.target.value) || 0})} className={`w-full p-2 rounded border ${inputBorder} ${inputBg} ${textPrimary}`} />
                </div>
              </div>

              <div className="bg-gray-100 dark:bg-gray-800/60 p-2.5 rounded-lg text-xs text-gray-400 border border-dashed dark:border-gray-700">
  💡 Le mot de passe sera généré automatiquement : 
  <span className="font-mono font-bold text-gray-300">
    {newProf.first_name.toLowerCase()}{newProf.last_name.toLowerCase()}
  </span>
</div>

              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowModal(false)} className="px-4 py-2 border rounded-lg dark:border-gray-700">Annuler</button>
                <button onClick={addProf} className="px-4 py-2 bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] text-white rounded-lg">Ajouter</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Enseignants;