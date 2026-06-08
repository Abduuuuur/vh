// src/pages/Etudiant/EmploiEtudiant.jsx
import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Loader2 } from 'lucide-react';
import axios from 'axios';

const EmploiEtudiant = () => {
  const { darkMode } = useTheme();
  const [schedule, setSchedule] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSchedule = async () => {
      setLoading(true);
      try {
        const today = new Date();
        const response = await axios.get(`/api/calendrier-etudiant/?year=${today.getFullYear()}&month=${today.getMonth() + 1}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        
        // DEBUG: On affiche ce que l'API renvoie vraiment
        console.log("DEBUG API RESPONSE:", response.data);
        setSchedule(response.data.courseEvents || {});
      } catch (err) {
        console.error("Erreur API:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSchedule();
  }, []);

  if (loading) return <div className="p-10 text-center">Chargement...</div>;

  return (
    <div className={`p-4 ${darkMode ? 'text-white' : 'text-black'}`}>
      <h1 className="text-xl font-bold mb-4">Emploi du temps (Debug)</h1>
      
      {/* Affichage brut pour voir ce qu'on a */}
      <pre className="bg-gray-800 text-white p-4 text-xs overflow-auto h-96">
        {JSON.stringify(schedule, null, 2)}
      </pre>

      <p className="mt-4 text-sm">
        Si la case ci-dessus est vide ({} ou undefined), 
        c'est que ton backend `CalendrierEtudiantView` ne trouve rien.
      </p>
    </div>
  );
};

export default EmploiEtudiant;