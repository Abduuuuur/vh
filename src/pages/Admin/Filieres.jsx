import { useState, useMemo, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Plus, Search, Trash2,Filter, DoorOpen, Edit, GraduationCap, Layers, X, Calculator, AlertCircle } from 'lucide-react';

const Filieres = () => {
  const { darkMode } = useTheme();
  const [activeTab, setActiveTab] = useState('filieres');
  const [search, setSearch] = useState('');

  
  
  // Dynamic database states
  const [filieres, setFilieres] = useState([]);
  const [salles, setSalles] = useState([]);
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [filiereFilter, setFiliereFilter] = useState('');
  const [showSalleModal, setShowSalleModal] = useState(false);
  const [editingSalle, setEditingSalle] = useState(null);
  const typesSalle = ['Amphi', 'Salle de cours', 'Salle TP', 'Salle TD', 'Laboratoire', 'Salle de réunion'];
  const batiments = ['Principal', 'A', 'B', 'C', 'D', 'Science', 'Informatique'];



  const [salleFormData, setSalleFormData] = useState({
    code: '',
    nom: '',
    capacite: 0,
    type: 'Amphi',
    batiment: '',
  });

  const [moduleFormData, setModuleFormData] = useState({
    code: '',
    intitule: '',
    filiereCode: '',
    semestre: 'S1',
    coordonnateurId: '',
    heuresCM: 0, nbGroupesCM: 1,
    heuresTD: 0, nbGroupesTD: 0,
    heuresTP: 0, nbGroupesTP: 0
  });
  const [salleSearch, setSalleSearch] = useState('');
  
  const calculateTotalHours = () => {
    const cm = (parseInt(moduleFormData.heuresCM) || 0) * (parseInt(moduleFormData.nbGroupesCM) || 0);
    const td = (parseInt(moduleFormData.heuresTD) || 0) * (parseInt(moduleFormData.nbGroupesTD) || 0);
    const tp = (parseInt(moduleFormData.heuresTP) || 0) * (parseInt(moduleFormData.nbGroupesTP) || 0);
    return cm + td + tp;
  };
  // État pour gérer l'ouverture/fermeture et le mode édition
  const [editingModule, setEditingModule] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  // Données nécessaires pour les select
  const [enseignants, setEnseignants] = useState([]);
  const allSemestres = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
  
  const [showModal, setShowModal] = useState(false);
  const [newItem, setNewItem] = useState({ code: '', intitule: '', filiereId: '' });
  const [filiereForm, setFiliereForm] = useState({ 
    code: '', 
    intitule: '', 
    cycle: '',        // Ajouté
    responsableId: '',      // Ajouté
    statut: 'Active'        // Ajouté
  });
  const openEditFiliereModal = (filiere) => {
    setEditingItem(filiere); // Maintenant cela fonctionnera
    setFiliereForm({
      code: filiere.code || '',
      intitule: filiere.nom || '',
      cycle: filiere.cycle || 'Licence',
      responsableId: filiere.responsable ? filiere.responsable.id : '',
      statut: filiere.statut || 'Active',
    });
    setShowModal(true);
  };
  // Centralized helper to build default headers
  const getAuthHeaders = () => {
    const token = localStorage.getItem('accessToken');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  };
  
  const resetModals = () => {
    setShowModuleModal(false);
    setEditingModule(null);
    setShowSalleModal(false); // Vérifiez bien cette ligne !
    setEditingSalle(null);
    setModuleFormData({ /* valeur initiale par défaut */ });
  };
  const handleSaveFiliere = async () => {
    if (editingItem) {
      // LOGIQUE DE MODIFICATION (PUT)
      await authenticatedFetch(`http://127.0.0.1:8000/api/filieres/${editingItem.id}/`, {
        method: 'PUT',
        body: JSON.stringify({
          nom: filiereForm.intitule,
          code: filiereForm.code,
          cycle: filiereForm.cycle,
          responsable_id: filiereForm.responsableId
        })
      });
    } else {
      // LOGIQUE D'AJOUT (POST) que vous avez déjà
      await addFiliere();
    }
    fetchData();
    setShowModal(false);
    setEditingItem(null); // IMPORTANT: Réinitialiser après sauvegarde
  };

  const handleSaveModule = async () => {
    // 1. Utilisez le nom de champ correct qui est mis à jour par votre Modal
    const filiereValue = moduleFormData.filiereId || moduleFormData.filiereCode;

    if (!moduleFormData.intitule || !filiereValue) {
        alert("Le nom et la filière sont obligatoires !");
        console.log("Debug:", { intitule: moduleFormData.intitule, filiereValue });
        return;
    }

    const payload = {
        nom_cours: moduleFormData.intitule,
        filiere: parseInt(filiereValue), // Assurez-vous que c'est un ID
        code: moduleFormData.code,       // Vous aviez un champ 'code' dans le modal
        semestre: moduleFormData.semestre || "S1",
        heures_cm: parseInt(moduleFormData.heuresCM) || 0,
        heures_td: parseInt(moduleFormData.heuresTD) || 0,
        heures_tp: parseInt(moduleFormData.heuresTP) || 0
    };
  
    try {
      const url = editingModule 
        ? `http://127.0.0.1:8000/api/cours/${editingModule.id}/` 
        : 'http://127.0.0.1:8000/api/cours/';
        
      const method = editingModule ? 'PUT' : 'POST';
  
      const response = await authenticatedFetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
  
      if (response.ok) {
        await fetchData(); // Recharge la liste
        setShowModuleModal(false);
      } else {
        const errorData = await response.json();
        console.error("Erreur serveur :", errorData);
      }
    } catch (err) {
      console.error("Erreur réseau :", err);
    }
  };

  // Automated interceptor tracking active JWT life metrics
  const authenticatedFetch = async (url, options = {}) => {
    const token = localStorage.getItem('accessToken'); // Assurez-vous que c'est bien la bonne clé
    
    options.headers = {
      ...options.headers,
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : ''
    };
  
    let response = await fetch(url, options);
  
    // 1. Gestion du 401 avec refresh token
    if (response.status === 401) {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        const refreshRes = await fetch('http://127.0.0.1:8000/api/token/refresh/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: refreshToken })
        });
  
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          localStorage.setItem('accessToken', refreshData.access);
          
          // Retry la requête initiale avec le nouveau token
          options.headers['Authorization'] = `Bearer ${refreshData.access}`;
          return await fetch(url, options); 
        }
      }
      // Si refresh échoue, on déconnecte
      window.location.href = '/login';
    }
    
    return response;
  };
  const uniqueFiliereCodes = [...new Set(modules.map(m => m.filiereCode))];

  const buttonPrimary = "bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] hover:opacity-90 transition-all";

  // 1. Fetch All Data from Backend API upon Component Load
  const fetchData = async () => {
    setLoading(true);
    try {
        // 1. Appel en parallèle
        const responses = await Promise.all([
            authenticatedFetch('http://127.0.0.1:8000/api/filieres/'),
            authenticatedFetch('http://127.0.0.1:8000/api/cours/'),
            authenticatedFetch('http://127.0.0.1:8000/api/enseignants/'),
            authenticatedFetch('http://127.0.0.1:8000/api/salles/')
        ]);

        // 2. Vérification systématique des erreurs HTTP
        for (let i = 0; i < responses.length; i++) {
            if (!responses[i].ok) {
                const errorText = await responses[i].text();
                throw new Error(`Erreur API sur requête ${i} (Statut ${responses[i].status}): ${errorText}`);
            }
        }

        // 3. Si tout est OK, on extrait les données
        const [filieresData, modulesData, enseignantsData, sallesData] = await Promise.all(
            responses.map(res => res.json())
        );

        console.log("Données reçues avec succès :");
        console.log("Filières:", filieresData);
        console.log("Modules:", modulesData);

        setFilieres(filieresData);
        setModules(modulesData);
        setEnseignants(enseignantsData);
        setSalles(sallesData);

    } catch (err) {
        console.error("DEBUG FETCH ERROR:", err.message);
        setError("Erreur de chargement : " + err.message);
    } finally {
        setLoading(false);
    }
};
  useEffect(() => {
    fetchData();
  }, []);

  // 2. HTTP POST Request: Add a Filière
  const addFiliere = async () => {
    if (!filiereForm.code || !filiereForm.intitule) return;
    
    try {
        const payload = {
            nom: filiereForm.intitule,
            code: filiereForm.code,
            cycle: filiereForm.cycle,
            responsable_id: filiereForm.responsableId || null 
        };

        const response = await authenticatedFetch('http://127.0.0.1:8000/api/filieres/', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        if (response.ok) {
            await fetchData();
            setShowModal(false);
            setFiliereForm({ code: '', intitule: '', responsableId: '' });
        }
    } catch (err) {
        console.error("Erreur ajout filière:", err);
    }
};
  const handleDeleteSalle = async (id) => {
    if (window.confirm('Supprimer cette salle ?')) {
      try {
        await authenticatedFetch(`http://127.0.0.1:8000/api/salles/${id}/`, {
          method: 'DELETE'
        });
        fetchData(); // Rafraîchir
      } catch (err) {
        console.error("Erreur suppression:", err);
      }
    }
  };

  // 3. HTTP POST Request: Add a Module / Course
  const addModule = async () => {
    // 1. On crée l'objet exactement comme le serializer l'attend
    const payload = {
        nom_cours: moduleFormData.intitule, // Remplacez par le nom exact du champ dans votre modèle
        filiere: parseInt(moduleFormData.filiereId),
        semestre: moduleFormData.semestre || "S1",
        heures_cm: parseInt(moduleFormData.heuresCM) || 0,
        heures_td: parseInt(moduleFormData.heuresTD) || 0,
        heures_tp: parseInt(moduleFormData.heuresTP) || 0
    };

    console.log("Données envoyées :", JSON.stringify(payload)); // Regardez bien ceci dans la console F12

    try {
        const response = await authenticatedFetch('http://127.0.0.1:8000/api/cours/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json', // TRÈS IMPORTANT
            },
            body: JSON.stringify(payload),
        });

        // ... le reste du code
    } catch (err) {
        console.error(err);
    }
};

  // 4. HTTP DELETE Request: Remove an Item
  const deleteItem = async (type, id) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer cet élément ?")) return;
    setError('');
    const endpoint = type === 'filiere' ? 'filieres' : 'cours';
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/${endpoint}/${id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        fetchData();
      } else {
        setError("Impossible de supprimer l'élément ciblé.");
      }
    } catch (err) {
      setError("Erreur réseau survenue.");
    }
  };

  const getFiliereName = (filiereId) => {
    const f = filieres.find(item => item.id === filiereId);
    return f ? f.nom : '-';
  };

  const filteredFilieres = useMemo(() => {
    return filieres.filter(f => {
      // Vérifiez dans votre console F12 les vrais noms, 
      // par exemple : f.nom_filiere au lieu de f.intitule
      const code = (f.code || f.code_filiere || "").toLowerCase(); 
      const intitule = (f.nom || f.intitule || "").toLowerCase(); 
      const searchLower = search.toLowerCase();
      
      return code.includes(searchLower) || intitule.includes(searchLower);
    });
  }, [filieres, search]);

  const handleUpdateFiliere = async () => {
    try {
      const response = await authenticatedFetch(`http://127.0.0.1:8000/api/filieres/${editingItem.id}/`, {
        method: 'PUT',
        body: JSON.stringify({
          nom: filiereForm.intitule,
          code: filiereForm.code,
          cycle: filiereForm.cycle,
          responsable_id: filiereForm.responsableId || null,
          statut: filiereForm.statut
        }),
      });
  
      if (response.ok) {
        await fetchData(); // Recharge la liste
        setShowModal(false);
        setEditingItem(null); // On quitte le mode édition
        setFiliereForm({ code: '', intitule: '', cycle: 'Licence', responsableId: '', statut: 'Active' });
      }
    } catch (err) {
      console.error("Erreur mise à jour:", err);
    }
  };
  const closeModal = () => {
    setShowModal(false);
    setEditingItem(null); // Très important
    setFiliereForm({ code: '', intitule: '', cycle: 'Licence', responsableId: '', statut: 'Active' });
  };


  const openEditSalleModal = (salle) => {
    setEditingSalle(salle);
    setSalleFormData({
      code: salle.code,
      nom: salle.nom,
      capacite: salle.capacite,
      type: salle.type,
      batiment: salle.batiment,
    });
    setShowSalleModal(true);
  };

  const handleSaveSalle = async () => {
    // 1. Validation de base
    if (!salleFormData.code || !salleFormData.nom) {
      alert("Le code et le nom de la salle sont obligatoires !");
      return;
    }
  
    // 2. Préparation du payload
    const payload = {
      code: salleFormData.code,
      nom: salleFormData.nom,
      capacite: parseInt(salleFormData.capacite) || 0,
      type: salleFormData.type,
      batiment: salleFormData.batiment
    };
  
    try {
      // Si editingSalle existe, on fait une modification (PUT), sinon un ajout (POST)
      const url = editingSalle 
        ? `http://127.0.0.1:8000/api/salles/${editingSalle.id}/` 
        : 'http://127.0.0.1:8000/api/salles/';
        
      const method = editingSalle ? 'PUT' : 'POST';
  
      const response = await authenticatedFetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
  
      if (response.ok) {
        // 3. Rafraîchir les données et fermer la modale
        await fetchData(); // Assurez-vous que cette fonction recharge la liste des salles
        resetModals();    // Ferme la modale et réinitialise le state salleFormData
      } else {
        const errorData = await response.json();
        console.error("Erreur serveur :", errorData);
        alert("Erreur lors de l'enregistrement : " + JSON.stringify(errorData));
      }
    } catch (err) {
      console.error("Erreur réseau :", err);
      alert("Impossible de contacter le serveur.");
    }
  };

  

  const filteredModules = useMemo(() => {
    return modules.filter(m => {
      // Utilisez les clés réelles : nom_cours, nom_filiere
      const intitule = (m.nom_cours || m.title || "").toLowerCase(); 
      const nomFiliere = (m.nom_filiere || "").toLowerCase();
      const searchLower = search.toLowerCase();
      
      // Filtrage par recherche textuelle
      const matchSearch = intitule.includes(searchLower) || nomFiliere.includes(searchLower);
      
      // Filtrage par ID de filière (assurez-vous que m.filiere correspond bien à l'ID)
      const matchFiliere = filiereFilter ? String(m.filiere) === String(filiereFilter) : true;
      
      return matchSearch && matchFiliere;
    });
  }, [modules, search, filiereFilter]);
  const filteredSalles = useMemo(() => {
    return salles.filter(s => {
      const code = (s.code || "").toLowerCase();
      const nom = (s.nom || "").toLowerCase();
      const batiment = (s.batiment || "").toLowerCase();
      const searchLower = salleSearch.toLowerCase();
      
      return code.includes(searchLower) || nom.includes(searchLower) || batiment.includes(searchLower);
    });
  }, [salles, salleSearch]);

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const border = darkMode ? 'border-gray-800' : 'border-gray-100';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500'; // <--- AJOUTEZ CETTE LIGNE
  const inputBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';
  const inputBorder = darkMode ? 'border-gray-700' : 'border-gray-200';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Filières & Modules</h1>
        <button 
  onClick={() => {
    if (activeTab === 'filieres') setShowModal(true);
    else if (activeTab === 'modules') setShowModuleModal(true);
    else if (activeTab === 'salles') setShowSalleModal(true);
  }} 
  className="flex items-center gap-2 px-4 py-2 bg-[rgb(20,119,171)] dark:bg-[rgb(247,148,30)] text-white rounded-lg text-sm"
>
  <Plus size={16} /> 
  Ajouter {
    activeTab === 'filieres' ? 'une Filière' : 
    activeTab === 'modules' ? 'un Module' : 
    'une Salle'
  }
</button>
      </div>

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 p-3 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
  <button
    onClick={() => setActiveTab('filieres')}
    className={`pb-2 px-1 text-sm font-medium transition-all duration-200 ${
      activeTab === 'filieres'
        ? 'text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] border-b-2 border-[rgb(20,119,171)] dark:border-[rgb(247,148,30)]'
        : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300 border-b-2 border-transparent'
    }`}
  >
    <span className="flex items-center gap-1">
      <GraduationCap size={16} />
      Filières ({filieres.length})
    </span>
  </button>
  <button
    onClick={() => setActiveTab('modules')}
    className={`pb-2 px-1 text-sm font-medium transition-all duration-200 ${
      activeTab === 'modules'
        ? 'text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] border-b-2 border-[rgb(20,119,171)] dark:border-[rgb(247,148,30)]'
        : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300 border-b-2 border-transparent'
    }`}
  >
    <span className="flex items-center gap-1">
      <Layers size={16} />
      Modules ({modules.length})
    </span>
  </button>
  <button
    onClick={() => setActiveTab('salles')}
    className={`pb-2 px-1 text-sm font-medium transition-all duration-200 ${
      activeTab === 'salles'
        ? 'text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)] border-b-2 border-[rgb(20,119,171)] dark:border-[rgb(247,148,30)]'
        : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300 border-b-2 border-transparent'
    }`}
  >
    <span className="flex items-center gap-1">
      <DoorOpen size={16} />
      Salles ({salles.length})
    </span>
  </button>
</div>
{activeTab === 'modules' && (
          <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-48">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <select
                value={filiereFilter}
                onChange={(e) => setFiliereFilter(e.target.value)}
                className={`w-full pl-9 pr-4 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} text-sm`}
              >
                <option value="">Toutes filières</option>
                {filieres.map(f => (
    <option key={f.id} value={f.id}>{f.nom}</option> // Envoie l'ID (f.id) à l'état
  ))}
              </select>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Rechercher module..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full pl-10 pr-4 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} text-sm`}
              />
            </div>
          </div>
        )}

        {activeTab === 'filieres' && (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Rechercher filière..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`w-full pl-10 pr-4 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} text-sm`}
            />
          </div>
        )}

        {activeTab === 'salles' && (
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Rechercher salle..."
              value={salleSearch}
              onChange={(e) => setSalleSearch(e.target.value)}
              className={`w-full pl-10 pr-4 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} text-sm`}
            />
          </div>
        )}
      </div>
      {/* --- SECTION FILIÈRES --- */}
{activeTab === 'filieres' && (
  <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden shadow-sm`}>
    <table className="w-full text-left">
      <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} border-b ${border}`}>
        <tr>
          <th className="py-3 px-4">Code</th>
          <th className="py-3 px-4">Intitulé</th>
          <th className="py-3 px-4">Cycle</th>
          <th className="py-3 px-4">Responsable</th>
          <th className="py-3 px-4">Actions</th>
        </tr>
      </thead>
      <tbody>
        {/* UTILISEZ filteredFilieres ICI */}
        {filteredFilieres.map(f => (
  <tr key={f.id} className={`${textPrimary} text-sm`}>
    {/* Pas de champ 'code' dans l'objet, on utilise l'ID ou 'N/A' */}
    <td className="py-3 px-4 font-mono font-bold">{f.id}</td> 

    {/* Le nom est bien là */}
    <td className="py-3 px-4">{f.nom.toUpperCase()}</td>

    {/* Le champ cycle est absent, on affiche une valeur par défaut */}
    <td className="p-3">
      {f.cycle ? f.cycle : "—"}
    </td> 

    {/* Le responsable est null, on affiche un message clair */}
    <td className="p-3">
      {f.responsable 
        ? `${f.responsable.user.last_name} ${f.responsable.user.first_name}` 
        : "Non assigné"}
    </td>

    <td className="py-3 px-4">
       <span className="px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-800">
         Active
       </span>
    </td>
    <td className="py-3 px-4 text-right">
    <button 
  onClick={() => openEditFiliereModal(f)} // 'f' est la filière de la ligne actuelle
  className="text-blue-500 hover:text-blue-700"
>
  <Edit size={16} />
</button>
    </td>
  </tr>
))}
      </tbody>
    </table>
  </div>
)}

{/* --- SECTION MODULES --- */}
{activeTab === 'modules' && (
  <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden shadow-sm`}>
    <table className="w-full text-left">
      <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} border-b ${border}`}>
        <tr>
          <th className="py-3 px-4">Intitulé</th>
          <th className="py-3 px-4">Filière</th>
          <th className="py-3 px-4">Semestre</th>
          <th className="py-3 px-4">Volume</th>
        </tr>
      </thead>
      <tbody>
        {/* UTILISEZ filteredModules ICI */}
        {filteredModules.map(m => (
          <tr key={m.id} className={`${textPrimary} text-sm`}>
            <td className="py-3 px-4">{m.nom_cours}</td>
            <td className="py-3 px-4">{m.nom_filiere}</td>
            <td className="py-3 px-4">{m.semestre}</td>
            <td className="py-3 px-4 font-bold">{m.volume_horaire_total} h</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)}

      {/* Tableau des salles */}
      {activeTab === 'salles' && (
        <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden shadow-sm`}>
          <table className="w-full text-left">
            <thead className={`${darkMode ? 'bg-gray-800' : 'bg-gray-50'} border-b ${border}`}>
              <tr className="text-xs font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Nom</th>
                <th className="py-3 px-4">Capacité</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Bâtiment</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {filteredSalles.map(s => (
                <tr key={s.id} className={`${textPrimary} text-sm`}>
                  <td className="py-3 px-4 font-mono">{s.code}</td>
                  <td className="py-3 px-4">{s.nom}</td>
                  <td className="py-3 px-4">{s.capacite} places</td>
                  <td className="py-3 px-4">{s.type}</td>
                  <td className="py-3 px-4">{s.batiment || '—'}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button onClick={() => openEditSalleModal(s)} className="text-blue-500 hover:text-blue-700"><Edit size={16} /></button>
                    <button onClick={() => handleDeleteSalle(s.id)} className="text-red-500 hover:text-red-700"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
              {filteredSalles.length === 0 && (
                <tr><td colSpan={6} className="text-center py-6 text-muted">Aucune salle</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

{/* MODALE FILIÈRE */}
{showModal && (
  <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
    <div className={`${bgCard} rounded-2xl max-w-md w-full p-6 border ${border} shadow-xl`}>
      <div className="flex justify-between items-center mb-6">
        <h2 className={`text-xl font-bold ${textPrimary}`}>Ajouter une filière</h2>
        <button onClick={() => setShowModal(false)} className={textPrimary}><X size={20} /></button>
      </div>

      <div className="space-y-4">
        {/* Code */}
        <div>
          <label className={`block text-xs font-semibold ${textMuted} mb-1 uppercase`}>Code (unique)</label>
          <input type="text" placeholder="Ex: SDIA, GL" value={filiereForm.code} onChange={(e) => setFiliereForm({...filiereForm, code: e.target.value})} className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} outline-none focus:ring-2 focus:ring-blue-500`} />
        </div>

        {/* Intitulé */}
        <div>
          <label className={`block text-xs font-semibold ${textMuted} mb-1 uppercase`}>Intitulé complet</label>
          <input type="text" placeholder="Ex: Sciences des Données et IA" value={filiereForm.intitule} onChange={(e) => setFiliereForm({...filiereForm, intitule: e.target.value})} className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} outline-none focus:ring-2 focus:ring-blue-500`} />
        </div>

        {/* Cycle */}
        <div>
          <label className={`block text-xs font-semibold ${textMuted} mb-1 uppercase`}>Cycle</label>
          <select 
            value={filiereForm.cycle || 'Licence'} 
            onChange={(e) => setFiliereForm({...filiereForm, cycle: e.target.value})}
            className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} outline-none`}
          >
            <option value="Licence">Licence</option>
            <option value="Master">Master</option>
          </select>
        </div>

        {/* Responsable (NOUVEAU) */}
        <div>
          <label className={`block text-xs font-semibold ${textMuted} mb-1 uppercase`}>Responsable</label>
          <select 
            value={filiereForm.responsableId || ''} 
            onChange={(e) => setFiliereForm({...filiereForm, responsableId: e.target.value})}
            className={`w-full p-2.5 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary} outline-none`}
          >
            <option value="">Sélectionner un responsable</option>
            {enseignants.map((ens) => (
              <option key={ens.id} value={ens.id}>
                {ens.user.last_name} {ens.user.first_name} ({ens.grade})
              </option>
            ))}
          </select>
        </div>

        {/* Statut (Radio) */}
        <div>
          <label className={`block text-xs font-semibold ${textMuted} mb-2 uppercase`}>Statut d'accréditation</label>
          <div className="flex gap-4">
            {['Active', 'En cours', 'Suspendue'].map((s) => (
              <label key={s} className={`flex items-center gap-1.5 text-sm ${textPrimary} cursor-pointer`}>
                <input 
                    type="radio" 
                    name="statut" 
                    value={s} 
                    checked={filiereForm.statut === s}
                    onChange={(e) => setFiliereForm({...filiereForm, statut: e.target.value})}
                    className="accent-blue-600" 
                />
                {s}
              </label>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <button onClick={() => setShowModal(false)} className={`px-5 py-2.5 rounded-lg border ${inputBorder} ${textPrimary} hover:bg-gray-100 dark:hover:bg-gray-800 font-medium`}>Annuler</button>
          <button 
  onClick={editingItem ? handleUpdateFiliere : addFiliere} 
  className="px-5 py-2.5 rounded-lg bg-[rgb(20,119,171)] text-white font-medium"
>
  {editingItem ? "Modifier" : "Ajouter"}
</button>        </div>
      </div>
    </div>
  </div>
)}

{/* MODALE MODULE */}
{showModuleModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className={`${bgCard} rounded-2xl max-w-2xl w-full p-6 border ${border} shadow-xl`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className={`text-lg font-bold ${textPrimary}`}>
                {editingModule ? 'Modifier le module' : 'Ajouter un module'}
              </h2>
              <button onClick={resetModals}><X size={20} className={textMuted} /></button>
            </div>
            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Code du module</label>
                  <input type="text" value={moduleFormData.code} onChange={(e) => setModuleFormData({ ...moduleFormData, code: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Ex: INF101" required />
                </div>
                <div>
                  <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Intitulé du module</label>
                  <input type="text" value={moduleFormData.intitule} onChange={(e) => setModuleFormData({ ...moduleFormData, intitule: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Ex: Algorithmique avancée" required />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Filière rattachée</label>
                  <select 
  value={moduleFormData.filiereId} // Utilise bien l'ID dans la valeur
  onChange={(e) => setModuleFormData({ ...moduleFormData, filiereId: e.target.value })} // Met à jour l'ID
  className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} 
  required
>
  <option value="">-- Sélectionner une filière --</option>
  {filieres.map(f => (
    <option key={f.id} value={f.id}>{f.nom}</option> // Envoie l'ID (f.id) à l'état
  ))}
</select>
                </div>
                <div>
                  <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Semestre</label>
                  <select value={moduleFormData.semestre} onChange={(e) => setModuleFormData({ ...moduleFormData, semestre: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`}>
                    {allSemestres.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Coordonnateur du module</label>
                <select value={moduleFormData.coordonnateurId} onChange={(e) => setModuleFormData({ ...moduleFormData, coordonnateurId: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`}>
                  <option value="">-- Aucun --</option>
                  {enseignants.map(ens => (
                    <option key={ens.id} value={ens.id}>{ens.user.last_name} {ens.user.first_name}</option>
                  ))}
                </select>
              </div>

              <div className="border-t pt-4 mt-2">
                <h3 className={`text-md font-semibold ${textPrimary} mb-3 flex items-center gap-2`}>
                  <Calculator size={18} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
                  Formule du volume horaire
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg">
                    <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Cours Magistral (CM)</label>
                    <div className="flex gap-2 items-center">
                      <input type="number" min="0" step="1" value={moduleFormData.heuresCM} onChange={(e) => setModuleFormData({ ...moduleFormData, heuresCM: parseInt(e.target.value) || 0 })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Heures CM" />
                      <span className={textMuted}>x</span>
                      <input type="number" min="1" step="1" value={moduleFormData.nbGroupesCM} onChange={(e) => setModuleFormData({ ...moduleFormData, nbGroupesCM: parseInt(e.target.value) || 1 })} className={`w-20 p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Groupes" />
                    </div>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg">
                    <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Travaux Dirigés (TD)</label>
                    <div className="flex gap-2 items-center">
                      <input type="number" min="0" step="1" value={moduleFormData.heuresTD} onChange={(e) => setModuleFormData({ ...moduleFormData, heuresTD: parseInt(e.target.value) || 0 })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Heures TD" />
                      <span className={textMuted}>x</span>
                      <input type="number" min="0" step="1" value={moduleFormData.nbGroupesTD} onChange={(e) => setModuleFormData({ ...moduleFormData, nbGroupesTD: parseInt(e.target.value) || 0 })} className={`w-20 p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Groupes" />
                    </div>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg">
                    <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Travaux Pratiques (TP)</label>
                    <div className="flex gap-2 items-center">
                      <input type="number" min="0" step="1" value={moduleFormData.heuresTP} onChange={(e) => setModuleFormData({ ...moduleFormData, heuresTP: parseInt(e.target.value) || 0 })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Heures TP" />
                      <span className={textMuted}>x</span>
                      <input type="number" min="0" step="1" value={moduleFormData.nbGroupesTP} onChange={(e) => setModuleFormData({ ...moduleFormData, nbGroupesTP: parseInt(e.target.value) || 0 })} className={`w-20 p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Groupes" />
                    </div>
                  </div>
                </div>
                <div className="mt-3 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm">
                  <span className={textMuted}>Charge totale calculée : </span>
                  <span className="font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
          {calculateTotalHours()} h
        </span>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button onClick={resetModals} className="px-4 py-2 border rounded-lg text-sm">Annuler</button>
                <button onClick={handleSaveModule} className={`px-4 py-2 ${buttonPrimary} text-white rounded-lg text-sm`}>
                  {editingModule ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showSalleModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className={`${bgCard} rounded-2xl max-w-md w-full p-6 border ${border} shadow-xl`}>
            <div className="flex justify-between items-center mb-4">
              <h2 className={`text-lg font-bold ${textPrimary}`}>
                {editingSalle ? 'Modifier la salle' : 'Ajouter une salle'}
              </h2>
              <button onClick={resetModals}><X size={20} className={textMuted} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Code (unique)</label>
                <input type="text" value={salleFormData.code} onChange={(e) => setSalleFormData({ ...salleFormData, code: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Ex: A101, LAB1" required />
              </div>
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Nom de la salle</label>
                <input type="text" value={salleFormData.nom} onChange={(e) => setSalleFormData({ ...salleFormData, nom: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Ex: Amphi A, Labo Info" required />
              </div>
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Capacité (nombre de places)</label>
                <input type="number" min="0" value={salleFormData.capacite} onChange={(e) => setSalleFormData({ ...salleFormData, capacite: parseInt(e.target.value) || 0 })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`} placeholder="Ex: 120" />
              </div>
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Type de salle</label>
                <select value={salleFormData.type} onChange={(e) => setSalleFormData({ ...salleFormData, type: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`}>
                  {typesSalle.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className={`block text-xs font-semibold ${textMuted} mb-1`}>Bâtiment</label>
                <select value={salleFormData.batiment} onChange={(e) => setSalleFormData({ ...salleFormData, batiment: e.target.value })} className={`w-full p-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`}>
                  <option value="">Sélectionner un bâtiment</option>
                  {batiments.map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={resetModals} className="px-4 py-2 border rounded-lg text-sm">Annuler</button>
                <button onClick={handleSaveSalle} className={`px-4 py-2 ${buttonPrimary} text-white rounded-lg text-sm`}>
                  {editingSalle ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
  
};


export default Filieres;