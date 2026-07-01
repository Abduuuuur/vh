// src/pages/Admin/Etudiants.jsx
import { useState, useEffect, useMemo, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';

import {
  Users, AlertTriangle, Layers, Plus, Search,
  Edit, Trash2, Calendar, X, CheckCircle, AlertCircle, Upload
} from 'lucide-react';

const INITIAL_FORM = {
  id: null, cne: '', nom: '', prenom: '', email: '', motDePasse: '',
  typeDiplome: 'Licence', filiere: '', semestre: 'S3', groupes: []
};

const Etudiants = () => {
  const { darkMode } = useTheme();

  // États dynamiques connectés à la base de données
  const [etudiants, setEtudiants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [error, setError] = useState('');
  const [notification, setNotification] = useState(null);
  
  const [filters, setFilters] = useState({ search: '', filiere: '', typeDiplome: '' });
  const [activeModal, setActiveModal] = useState(null); // 'form', 'affect'
  const [formData, setFormData] = useState(INITIAL_FORM);
  const fileInputRef = useRef(null);

  const showNotif = (msg, type = 'error') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };
  const [filieres, setFilieres] = useState([]);

  // ==========================================
  // GESTION DU CYCLE DE VIE DES TOKENS JWT (INTERCEPTEUR)
  // ==========================================
  const getAuthHeaders = () => {
    const token = localStorage.getItem('accessToken');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };

  const authenticatedFetch = async (url, options = {}) => {
    options.headers = {
      ...getAuthHeaders(),
      ...options.headers
    };

    let response = await fetch(url, options);

    if (response.status === 401) {
      console.warn("Access token expired in Etudiants. Retrying with refresh token...");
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
            console.error("Refresh token expired. Redirecting to login...");
            localStorage.clear();
            window.location.href = '/login';
          }
        } catch (err) {
          console.error("Network error during token refresh:", err);
        }
      }
    }

    return response;
  };

  // ==========================================
  // OPÉRATIONS CRUD SYNC AVEC LE BACKEND
  // ==========================================
  const fetchEtudiants = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/etudiants/');
      if (response.ok) {
        const data = await response.json();
        setEtudiants(Array.isArray(data) ? data : []);
      } else {
        throw new Error("Impossible de charger la liste des étudiants.");
      }
    } catch (err) {
      console.error(err);
      setError("Une erreur réseau s'est produite lors de la synchronisation des étudiants.");
    } finally {
      setLoading(false);
    }
  };

  const fetchFilieres = async () => {
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/filieres/');
      if (response.ok) {
        const data = await response.json();
        setFilieres(data);
        
        // Configurer une filière par défaut dans INITIAL_FORM dès qu'elles sont chargées
        if (data.length > 0 && !INITIAL_FORM.filiere) {
          INITIAL_FORM.filiere = data[0].nom;
        }
      } else {
        console.error("Impossible de charger les filières.");
      }
    } catch (error) {
      console.error("Erreur lors de la récupération des filières:", error);
    }
  };

  useEffect(() => {
    fetchEtudiants();
    fetchFilieres();
  }, []);

  const handleSave = async () => {
    if (!formData.cne || !formData.nom || !formData.prenom || !formData.email || !formData.filiere) {
      return showNotif('Tous les champs obligatoires doivent être remplis (incluant la filière) !');
    }
    if (!formData.id && !formData.motDePasse) {
      return showNotif('Le mot de passe est obligatoire pour une nouvelle inscription !');
    }

    setError('');
    const payload = {
      cne: formData.cne,
      nom: formData.nom,
      prenom: formData.prenom,
      email: formData.email,
      filiere: formData.filiere,
      semestre: formData.semestre,
      type_diplome: formData.typeDiplome, // Correspond au nom dans votre BDD/Serializer
      mot_de_passe: formData.motDePasse   // Si nécessaire pour la création
  };

  try {
      if (formData.id) {
          // Modification (PUT)
          const response = await authenticatedFetch(`http://127.0.0.1:8000/api/etudiants/${formData.id}/`, {
              method: 'PUT',
              body: JSON.stringify(payload) // 🟢 On envoie le payload filtré
          });

          if (response.ok) {
              showNotif('Étudiant modifié avec succès', 'success');
              await fetchEtudiants();
              closeModal();
          } else {
              const errData = await response.json();
              setError(JSON.stringify(errData));
          }
      } else {
          // Inscription (POST)
          const response = await authenticatedFetch('http://127.0.0.1:8000/api/etudiants/', {
              method: 'POST',
              body: JSON.stringify(payload) // 🟢 On envoie le payload filtré
          });
          // ... (suite du code)
      }
  } catch (err) {
      setError("Erreur réseau détectée.");
  }
};

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer définitivement cet étudiant et son compte utilisateur ?')) return;
    setError('');
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/etudiants/${id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        showNotif('Étudiant supprimé', 'success');
        fetchEtudiants();
      } else {
        setError("Impossible de supprimer l'étudiant ciblé.");
      }
    } catch (err) {
      setError("Erreur de connexion lors de la suppression.");
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
  
    // Optionnel : Petite sécurité côté Frontend pour éviter d'envoyer n'importe quoi
    const allowedExtensions = /(\.xlsx|\.xls|\.csv)$/i;
    if (!allowedExtensions.exec(file.name)) {
      setError("Format invalide. Veuillez sélectionner un fichier Excel (.xlsx, .xls) ou CSV.");
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
  
    setImportLoading(true);
    setError('');
    
    const fileData = new FormData();
    // 'file' doit correspondre exactement à la clé attendue par ton backend Django (ex: request.FILES['file'])
    fileData.append('file', file); 
  
    try {
      const token = localStorage.getItem('accessToken');
      
      // CRUCIAL : On ne met SURTOUT PAS de 'Content-Type' ici. 
      // Le navigateur va le définir lui-même sur 'multipart/form-data; boundary=----...'
      const response = await fetch('http://127.0.0.1:8000/api/etudiants/import/', {
        method: 'POST',
        headers: {
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: fileData, // Contient le fichier encapsulé
      });
  
      // Gestion du token expiré (Optionnel mais recommandé si ton backend renvoie un 401)
      if (response.status === 401) {
        // Tu peux appeler ta logique de refresh ici si nécessaire
        setError("Votre session a expiré. Veuillez vous reconnecter.");
        return;
      }
  
      const result = await response.json();
      
      if (response.ok) {
        showNotif(result.message || 'Importation réussie', 'success');
        fetchEtudiants(); // Recharge la table pour voir les nouveaux étudiants
      } else {
        // Si le backend renvoie des détails sur l'erreur (ex: "Ligne 4: CNE déjà existant")
        setError(result.error || result.detail || "Erreur lors de l'importation du fichier.");
      }
    } catch (err) {
      console.error("Erreur d'importation:", err);
      setError("Erreur réseau ou serveur inaccessible lors de l'importation.");
    } finally {
      setImportLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = ''; // Reset l'input pour pouvoir ré-uploader le même fichier
    }
  };

  // Helper pour diviser dynamiquement les filières de la BDD selon leur type de diplôme
  const filteredFilieresForForm = useMemo(() => {
    return filieres.filter(f => {
      if (f.typeDiplome) {
        return f.typeDiplome === formData.typeDiplome;
      }
      if (formData.typeDiplome === 'Master') {
        return ['Génie Logiciel', 'SSI', 'Master'].some(keyword => f.nom.includes(keyword));
      } else {
        return !['Génie Logiciel', 'SSI'].includes(f.nom);
      }
    });
  }, [filieres, formData.typeDiplome]);

  // Déclenché quand l'admin change de cycle dans la modale d'ajout
  const handleCycleChangeInForm = (cycle) => {
    const filtered = filieres.filter(f => {
      if (f.typeDiplome) return f.typeDiplome === cycle;
      return cycle === 'Master' ? ['Génie Logiciel', 'SSI'].includes(f.nom) : !['Génie Logiciel', 'SSI'].includes(f.nom);
    });
    
    setFormData(p => ({
      ...p,
      typeDiplome: cycle,
      semestre: cycle === 'Licence' ? 'S3' : 'M1-S1',
      filiere: filtered.length > 0 ? filtered[0].nom : ''
    }));
  };

  // ==========================================
  // FILTRAGES ET KPIS
  // ==========================================
  const kpis = useMemo(() => {
    const list = etudiants || [];
    return {
      total: list.length,
      // Utilise .toLowerCase() et .includes() pour être totalement flexible
      licence: list.filter(e => e?.typeDiplome?.toLowerCase().includes('licence')).length,
      master: list.filter(e => e?.typeDiplome?.toLowerCase().includes('master')).length,
    };
  }, [etudiants]);

  const filteredEtudiants = useMemo(() => {
    const list = etudiants || [];
    return list.filter(e => {
      if (!e) return false;
      const matchSearch = `${e.nom || ''} ${e.prenom || ''} ${e.cne || ''} ${e.email || ''}`.toLowerCase().includes(filters.search.toLowerCase());
      const matchFiliere = filters.filiere ? e.filiere === filters.filiere : true;
      const matchDiplome = filters.typeDiplome ? e.typeDiplome === filters.typeDiplome : true;
      return matchSearch && matchFiliere && matchDiplome;
    });
  }, [etudiants, filters]);

  const availableGroupes = useMemo(() => {
    return [];
  }, []);

  const handleToggleGroupe = (groupeNom) => {
    showNotif(`Affectation au groupe ${groupeNom} à lier avec votre table d'affectations.`, 'success');
  };

  const openFormModal = (etudiant = null) => {
    if (etudiant) {
      setFormData({
        ...etudiant,
        motDePasse: '' // Ne pas préremplir le mot de passe en édition
      });
    } else {
      // Pré-sélectionner la première filière disponible du cycle par défaut (Licence)
      const defaultFiliere = filieres.find(f => f.typeDiplome === 'Licence' || !['Génie Logiciel', 'SSI'].includes(f.nom))?.nom || '';
      setFormData({
        ...INITIAL_FORM,
        filiere: defaultFiliere
      });
    }
    setActiveModal('form');
  };

  const closeModal = () => {
    setActiveModal(null);
    setFormData(INITIAL_FORM);
  };

  const s = {
    card: darkMode ? 'bg-[rgb(24,27,29)] border-gray-700' : 'bg-white border-gray-200',
    txt: darkMode ? 'text-white' : 'text-gray-900',
    muted: darkMode ? 'text-gray-400' : 'text-gray-600',
    border: darkMode ? 'border-gray-700' : 'border-gray-200',
    input: darkMode ? 'bg-gray-800 border-gray-600 text-white' : 'bg-gray-50 border-gray-200 text-gray-900',
    btnPrimary: darkMode ? 'bg-[rgb(247,148,30)] hover:bg-[rgb(247,148,30)]/80' : 'bg-[rgb(20,119,171)] hover:bg-[rgb(20,119,171)]/80',
  };

  return (
    <div className="space-y-6">
      {notification && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg text-white ${notification.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {notification.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {notification.msg}
        </div>
      )}

      {/* Cartes KPI */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className={`${s.card} rounded-2xl border p-5 flex justify-between items-center`}>
          <div><p className={`${s.muted} text-xs uppercase font-semibold`}>Total Informatique</p><p className={`text-3xl font-bold ${s.txt}`}>{kpis.total}</p></div>
          <Users size={32} className="text-blue-500" />
        </div>
        <div className={`${s.card} rounded-2xl border p-5 flex justify-between items-center`}>
          <div><p className={`${s.muted} text-xs uppercase font-semibold`}>Cycle Licence</p><p className={`text-3xl font-bold text-green-500`}>{kpis.licence}</p></div>
          <Layers size={32} className="text-green-500" />
        </div>
        <div className={`${s.card} rounded-2xl border p-5 flex justify-between items-center`}>
          <div><p className={`${s.muted} text-xs uppercase font-semibold`}>Cycle Master</p><p className={`text-3xl font-bold text-orange-500`}>{kpis.master}</p></div>
          <AlertTriangle size={32} className="text-orange-500" />
        </div>
      </div>

      {/* Barre d'Actions d'importation et d'ajout */}
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div className="flex gap-2">
          <button onClick={() => openFormModal()} className={`${s.btnPrimary} text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm`}>
            <Plus size={16} /> Inscrire un étudiant
          </button>
          <div className="flex gap-2">
  {/* Ton bouton visible */}
  <button 
    onClick={() => fileInputRef.current?.click()} 
    disabled={importLoading} 
    className={`${s.btnPrimary} text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm disabled:opacity-50`}
  >
    <Upload size={16} /> 
    {importLoading ? 'Import en cours...' : 'Importer Excel/CSV'}
  </button>

  {/* L'input natif invisible qui porte la ref et l'événement */}
  <input 
    type="file" 
    ref={fileInputRef} 
    onChange={handleFileUpload} 
    accept=".xlsx, .xls, .csv" 
    className="hidden" 
  />
</div>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls, .csv" className="hidden" />
        </div>
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input type="text" placeholder="Rechercher..." value={filters.search} onChange={(e) => setFilters(p => ({ ...p, search: e.target.value }))} className={`w-full pl-9 pr-4 py-2 text-sm rounded-lg border ${s.input}`} />
        </div>
      </div>

      {/* Gestion des erreurs centralisée */}
      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 p-3 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Filtres de sélection par cycle */}
      <div className="flex flex-wrap gap-3">
        <select 
          value={filters.typeDiplome} 
          onChange={(e) => setFilters(p => ({ ...p, typeDiplome: e.target.value, filiere: '' }))} 
          className={`px-3 py-1.5 text-sm rounded-lg border ${s.input}`}
        >
          <option value="">Tous cycles</option>
          <option value="Licence">Licence</option>
          <option value="Master">Master</option>
        </select>

        <select 
          value={filters.filiere} 
          onChange={(e) => setFilters(p => ({ ...p, filiere: e.target.value }))} 
          className={`px-3 py-1.5 text-sm rounded-lg border ${s.input}`}
        >
          <option value="">Toutes filières</option>
          {filieres
            .filter((f) => {
              if (!filters.typeDiplome) return true;
              if (f.typeDiplome) return f.typeDiplome === filters.typeDiplome;
              return filters.typeDiplome === 'Master' ? ['Génie Logiciel', 'SSI'].includes(f.nom) : !['Génie Logiciel', 'SSI'].includes(f.nom);
            })
            .map((f) => (
              <option key={f.id} value={f.nom}>{f.nom}</option>
            ))
          }
        </select>
      </div>

      {/* Loader ou Tableau principal */}
      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-4 border-[rgb(20,119,171)] border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className={`${s.card} rounded-2xl border shadow-sm`}>
            <table className="w-full text-left border-collapse">
              <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} border-b ${s.border} text-xs font-semibold uppercase ${s.muted}`}>
                <tr><th className="p-4">CNE</th><th className="p-4">Nom & Prénom</th><th className="p-4">Cycle & Filière</th><th className="p-4">Semestre</th><th className="p-4">Groupes</th><th className="p-4 text-right">Actions</th></tr>
              </thead>
              <tbody className={`divide-y ${s.border} text-sm ${s.txt}`}>
                {filteredEtudiants.map(e => (
                  <tr key={e.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30">
<td className="p-4 font-mono text-xs font-semibold text-gray-700 dark:text-gray-300">
  {e.cne || e.CNE || <span className="text-gray-400 italic text-xs">Absent</span>}
</td>                    <td className="p-4"><div className="font-medium">{e.prenom} {e.nom}</div><div className="text-xs text-gray-400">{e.email}</div></td>
                    <td className="p-4"><span className={`text-xs px-2 py-0.5 rounded mr-2 ${e.typeDiplome === 'Master' ? 'bg-orange-500/10 text-orange-500' : 'bg-green-500/10 text-green-500'}`}>{e.typeDiplome}</span>{e.filiere}</td>
                    <td className="p-4">{e.semestre}</td>
                    <td className="p-4">{(e.groupes || []).length === 0 ? <span className="text-xs text-red-500 bg-red-500/10 px-2 py-0.5 rounded">Non configuré</span> : <div className="flex flex-wrap gap-1">{e.groupes.map(g => <span key={g} className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">{g}</span>)}</div>}</td>
                    <td className="p-4 text-right space-x-3">
                      <button onClick={() => openFormModal(e)} className="text-blue-500"><Edit size={16} /></button>
                      <button onClick={() => { setFormData(e); setActiveModal('affect'); }} className="text-green-500"><Calendar size={16} /></button>
                      <button onClick={() => handleDelete(e.id)} className="text-red-500"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODALE FORMULAIRE INSCRIPTION / MODIFICATION */}
      {activeModal === 'form' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className={`${s.card} rounded-2xl max-w-md w-full p-6 border shadow-2xl`}>
            <div className="flex justify-between items-center mb-4"><h2 className={`text-lg font-bold ${s.txt}`}>{formData.id ? 'Modifier' : 'Inscrire'} un étudiant</h2><button onClick={closeModal}><X size={20} className={s.muted} /></button></div>
            <div className="space-y-4">
              <input type="text" placeholder="CNE" value={formData.cne} onChange={e => setFormData(p => ({ ...p, cne: e.target.value }))} className={`w-full p-2.5 text-sm rounded-lg border ${s.input}`} />
              <div className="grid grid-cols-2 gap-3"><input placeholder="Nom" value={formData.nom} onChange={e => setFormData(p => ({ ...p, nom: e.target.value }))} className={`p-2.5 rounded-lg border ${s.input}`} /><input placeholder="Prénom" value={formData.prenom} onChange={e => setFormData(p => ({ ...p, prenom: e.target.value }))} className={`p-2.5 rounded-lg border ${s.input}`} /></div>
              <input type="email" placeholder="Email" value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))} className={`w-full p-2.5 rounded-lg border ${s.input}`} />
              <input type="text" placeholder={formData.id ? "Nouveau mot de passe (Optionnel)" : "Mot de passe"} value={formData.motDePasse} onChange={e => setFormData(p => ({ ...p, motDePasse: e.target.value }))} className={`w-full p-2.5 rounded-lg border ${s.input}`} />
              
              {/* Choix du Cycle */}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => handleCycleChangeInForm('Licence')} className={`p-2 text-xs font-medium rounded-lg border ${formData.typeDiplome === 'Licence' ? 'bg-green-500 text-white' : s.input}`}>Licence</button>
                <button type="button" onClick={() => handleCycleChangeInForm('Master')} className={`p-2 text-xs font-medium rounded-lg border ${formData.typeDiplome === 'Master' ? 'bg-orange-500 text-white' : s.input}`}>Master</button>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                {/* 🟢 LISTE DES FILIÈRES ADAPTÉE ET SURVEILLÉE DYNAMIQUEMENT DEPUIS LA BDD */}
                <select value={formData.filiere} onChange={e => setFormData(p => ({ ...p, filiere: e.target.value }))} className={`p-2.5 text-sm rounded-lg border ${s.input}`}>
                  {filteredFilieresForForm.length === 0 ? (
                    <option value="">Aucune filière trouvée</option>
                  ) : (
                    filteredFilieresForForm.map(f => (
                      <option key={f.id} value={f.nom}>{f.nom}</option>
                    ))
                  )}
                </select>

                {/* Choix des Semestres */}
                <select value={formData.semestre} onChange={e => setFormData(p => ({ ...p, semestre: e.target.value }))} className={`p-2.5 text-sm rounded-lg border ${s.input}`}>
                  {formData.typeDiplome === 'Licence' ? ['S1','S2','S3','S4','S5','S6'].map(s => <option key={s}>{s}</option>) : ['M1-S1','M1-S2','M2-S1','M2-S2'].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              
              <button onClick={handleSave} className={`w-full py-2.5 mt-2 ${s.btnPrimary} text-white font-medium rounded-lg`}>{formData.id ? 'Mettre à jour' : 'Inscrire'}</button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE AFFECTATION DES GROUPES */}
      {activeModal === 'affect' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className={`${s.card} rounded-2xl max-w-md w-full p-6 border shadow-2xl`}>
            <div className="flex justify-between items-center mb-4"><h2 className={`text-lg font-bold ${s.txt}`}>Groupes de {formData.prenom} {formData.nom}</h2><button onClick={closeModal}><X size={20} className={s.muted} /></button></div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {availableGroupes.map(g => (
                <label key={g.id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800/60 cursor-pointer">
                  <div className="flex items-center gap-3"><input type="checkbox" checked={(formData.groupes || []).includes(g.nom)} onChange={() => handleToggleGroupe(g.nom)} className="w-4 h-4 rounded text-blue-600" /><span className={`text-sm font-medium ${s.txt}`}>{g.nom} <span className="text-xs text-gray-400">({g.type})</span></span></div>
                  <span className={`text-xs px-2 py-0.5 rounded-md ${g.actuel >= g.capacite ? 'bg-red-500/10 text-red-500' : 'bg-gray-100 dark:bg-gray-800 ' + s.muted}`}>{g.actuel} / {g.capacite} inscrits</span>
                </label>
              ))}
              {availableGroupes.length === 0 && <div className={`text-center py-6 text-sm ${s.muted}`}>Aucun groupe disponible pour cette filière.</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default Etudiants;