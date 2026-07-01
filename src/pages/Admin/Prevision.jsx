import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import {
  Upload, Download, FileText, TrendingUp, Calendar, AlertCircle, CheckCircle, Trash2
} from 'lucide-react';
import Papa from 'papaparse';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import 'jspdf-autotable';
const authenticatedFetch = async (url, options = {}) => {
  const token = localStorage.getItem('accessToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };
  return fetch(url, { ...options, headers });
};

const Previsions = () => {
  const { darkMode } = useTheme();
  const [historique, setHistorique] = useState([]);
  const [model, setModel] = useState(null);
  const [predictionAnnee, setPredictionAnnee] = useState(new Date().getFullYear() + 1);
  const [prediction, setPrediction] = useState(null);
  const [notification, setNotification] = useState(null);

  const calculerPrediction = (data, anneeCible) => {
    if (data.length < 2) return null;
    
    const x = data.map(h => h.annee);
    const y = data.map(h => h.volume);
    const n = x.length;
    
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((a, b, i) => a + b * y[i], 0);
    const sumX2 = x.reduce((a, b) => a + b * b, 0);
    
    const a = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const b = (sumY - a * sumX) / n;
    
    return Math.round(a * anneeCible + b);
  };

  // Chargement depuis localStorage
  const fetchHistorique = async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
  
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/stats/volume/');
      
      if (response.ok) {
        const data = await response.json();
        setHistorique(data);
        
        // --- NOUVEAU : On force le calcul de la prédiction ici ---
        if (data.length >= 2) {
          // Logique de régression manuelle rapide pour calculer la prochaine valeur
          const x = data.map(h => h.annee);
          const y = data.map(h => h.volume);
          const n = x.length;
          const sumX = x.reduce((a, b) => a + b, 0);
          const sumY = y.reduce((a, b) => a + b, 0);
          const sumXY = x.reduce((a, b, i) => a + b * y[i], 0);
          const sumX2 = x.reduce((a, b) => a + b * b, 0);
          
          const a = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
          const b = (sumY - a * sumX) / n;
          
          // Prédiction pour l'année prochaine
          const nextYear = new Date().getFullYear() + 1;
          setPrediction(Math.round(a * nextYear + b));
        }
        // ---------------------------------------------------------
      }
    } catch (err) {
      showNotif("Erreur de connexion.");
    }
  };

  useEffect(() => {
    fetchHistorique();
  }, []);

  const showNotif = (msg, type = 'error') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleImportCSV = (file) => {
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        try {
          const newData = results.data
            .map(row => ({
              annee: parseInt(row.Annee || row.année || row.Year || row.year),
              volume: parseFloat(row.Volume || row.volume || row.Total || row.total)
            }))
            .filter(d => !isNaN(d.annee) && !isNaN(d.volume));
          if (newData.length === 0) throw new Error();
          setHistorique(newData);
          showNotif(`${newData.length} enregistrements importés`, 'success');
        } catch (err) {
          showNotif('Format CSV invalide (colonnes Annee, Volume)');
        }
      },
      error: () => showNotif('Erreur de lecture du fichier CSV')
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.name.endsWith('.csv')) {
      handleImportCSV(file);
    } else {
      showNotif('Veuillez importer un fichier CSV (colonnes Annee, Volume)', 'error');
    }
    e.target.value = '';
  };

  const exportCSV = () => {
    if (!historique.length) return;
    const header = 'Annee,Volume\n';
    const rows = historique.map(h => `${h.annee},${h.volume}`).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, `historique_heures.csv`);
    showNotif('Export CSV effectué', 'success');
  };

  const exportPDF = () => {
    if (!historique.length) return;
  
    const doc = new jsPDF();
    
    // 1. En-tête
    doc.setFontSize(18);
    doc.text("Rapport Complet : Prévisions Volume Horaire", 14, 20);
    
    // 2. Tableau Historique
    doc.setFontSize(14);
    doc.text("Données Historiques", 14, 35);
    autoTable(doc, {
      head: [['Année', 'Volume (heures)']],
      body: historique.map(h => [h.annee, h.volume]),
      startY: 40,
    });
  
    // 3. Calcul des 5 prochaines années
    const last = historique[historique.length - 1];
    const secondLast = historique[historique.length - 2] || last;
    const growth = (last.volume / secondLast.volume) || 1.05; // Croissance basée sur l'historique
    
    const predictions = [];
    for (let i = 1; i <= 5; i++) {
      predictions.push([last.annee + i, Math.round(last.volume * Math.pow(growth, i))]);
    }
  
    // 4. Tableau des Prédictions
    const finalY = doc.lastAutoTable.finalY;
    doc.text("Prévisions sur 5 ans", 14, finalY + 15);
    autoTable(doc, {
      head: [['Année', 'Volume Prévu (h)']],
      body: predictions,
      startY: finalY + 20,
      theme: 'striped',
      headStyles: { fillColor: [20, 119, 171] }
    });
  
    // 5. Section "Informations et Paramètres"
    const finalY2 = doc.lastAutoTable.finalY;
    doc.setFontSize(12);
    doc.text("Informations complémentaires :", 14, finalY2 + 15);
    doc.setFontSize(10);
    doc.text(`Taux de croissance annuel utilisé : ${( (growth - 1) * 100 ).toFixed(1)}%`, 14, finalY2 + 22);
    doc.text(`Méthode : Projection exponentielle basée sur l'historique`, 14, finalY2 + 28);
    doc.text(`Généré le : ${new Date().toLocaleDateString()}`, 14, finalY2 + 34);
  
    doc.save(`rapport_previsions_${new Date().toISOString().slice(0,10)}.pdf`);
    showNotif('PDF complet généré', 'success');
  };

  const resetData = () => {
    if (window.confirm('Supprimer toutes les données historiques ?')) {
      setHistorique([]);
      setModel(null);
      showNotif('Données réinitialisées', 'success');
    }
  };

  const chartData = () => {
    if (historique.length === 0) return [];
  
    // Tri impératif par année pour que la ligne soit droite
    const sortedHistory = [...historique].sort((a, b) => a.annee - b.annee);
    
    // Calcul de croissance si on a assez de données, sinon 5% par défaut
    let growth = 1.05; 
    if (sortedHistory.length >= 2) {
      const last = sortedHistory[sortedHistory.length - 1];
      const prev = sortedHistory[sortedHistory.length - 2];
      growth = last.volume / prev.volume;
    }
  
    const last = sortedHistory[sortedHistory.length - 1];
    
    // Création des points de projection
    const projections = [
      { annee: last.annee + 1, reel: null, tendance: Math.round(last.volume * growth) },
      { annee: last.annee + 2, reel: null, tendance: Math.round(last.volume * growth * growth) }
    ];
  
    // Fusionner tout pour le graphe
    return [...sortedHistory.map(h => ({ annee: h.annee, reel: h.volume, tendance: h.volume })), ...projections];
  };

  // Styles dynamiques (mode sombre) - utilisation systématique
  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const textSecondary = darkMode ? 'text-gray-300' : 'text-gray-700';
  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const inputBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';
  const inputBorder = darkMode ? 'border-gray-600' : 'border-gray-200';
  const buttonPrimary = darkMode ? 'bg-[rgb(247,148,30)] hover:bg-[rgb(247,148,30)]/80' : 'bg-[rgb(20,119,171)] hover:bg-[rgb(20,119,171)]/80';
  const theadBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';

  return (
    <div className="space-y-6">
      {notification && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg text-white ${notification.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {notification.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {notification.msg}
        </div>
      )}

      <div className="flex justify-between items-center flex-wrap gap-3">
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Prévisions (Volume horaire)</h1>
        <div className="flex gap-2 flex-wrap">
          <label className={`${buttonPrimary} text-white px-3 py-2 rounded-lg text-sm cursor-pointer flex items-center gap-2`}>
            <Upload size={16} /> Importer CSV
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <button onClick={exportCSV} className={`${buttonPrimary} text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2`}>
            <Download size={16} /> Export CSV
          </button>
          <button onClick={exportPDF} className={`${buttonPrimary} text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2`}>
            <FileText size={16} /> PDF
          </button>
          <button onClick={resetData} className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-2">
            <Trash2 size={16} /> Réinitialiser
          </button>
        </div>
      </div>

      <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
        <h2 className={`text-lg font-semibold ${textPrimary} mb-4`}>Évolution historique et tendance</h2>
        {historique.length === 0 ? (
          <div className={`text-center py-10 ${textMuted}`}>Aucune donnée. Veuillez importer un fichier CSV (colonnes Annee, Volume).</div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
  <LineChart data={chartData()}>
    <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#374151' : '#e5e7eb'} />
    <XAxis 
      dataKey="annee" 
      type="number"
      domain={['dataMin', 'dataMax']} // Affiche de la première à la dernière année
      tickCount={5}
      stroke={darkMode ? '#9ca3af' : '#6b7280'} 
    />
    <YAxis stroke={darkMode ? '#9ca3af' : '#6b7280'} />
    <Tooltip />
    <Legend />
    {/* Ligne bleue pour les données réelles */}
    <Line type="monotone" dataKey="reel" stroke="#1477ab" name="Réel" strokeWidth={2} />
    {/* Ligne orange pour la projection (connectNulls relie le dernier point réel aux futurs) */}
    <Line type="monotone" dataKey="tendance" stroke="#f7941e" name="Projection" strokeDasharray="5 5" strokeWidth={2} connectNulls={true} />
  </LineChart>
</ResponsiveContainer>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h3 className={`font-semibold ${textPrimary} mb-3 flex items-center gap-2`}>
            <Calendar size={18} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
            Année à prédire
          </h3>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={2026}
              max={2035}
              value={predictionAnnee}
              onChange={(e) => setPredictionAnnee(parseInt(e.target.value))}
              className={`w-32 px-3 py-2 rounded-lg border ${inputBorder} ${inputBg} ${textPrimary}`}
            />
            <span className={textMuted}>heures</span>
          </div>
          {prediction !== null && (
            <div className="mt-4">
              <p className={`text-3xl font-bold ${textPrimary}`}>{prediction} h</p>
              <p className={`text-sm ${textMuted}`}>Prédiction par régression linéaire</p>
            </div>
          )}
        </div>

        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h3 className={`font-semibold ${textPrimary} mb-3 flex items-center gap-2`}>
            <TrendingUp size={18} className="text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]" />
            Modèle statistique
          </h3>
          {model ? (
            <>
              <p className={`font-mono text-sm ${textPrimary}`}>{model.equation}</p>
              <p className={`text-xs ${textMuted} mt-2`}>Régression linéaire simple</p>
            </>
          ) : (
            <p className={textMuted}>Pas assez de données (minimum 2 points)</p>
          )}
        </div>

        <div className={`${bgCard} rounded-2xl border ${border} p-6 shadow-sm`}>
          <h3 className={`font-semibold ${textPrimary} mb-3`}>Actions</h3>
          <button 
  onClick={() => {
    const resultat = calculerPrediction(historique, predictionAnnee);
    if (resultat !== null) {
      setPrediction(resultat);
      showNotif(`Prédiction pour ${predictionAnnee} mise à jour`, 'success');
    } else {
      showNotif("Pas assez de données pour calculer une prédiction.");
    }
  }}
  className={`w-full ${buttonPrimary} text-white py-2 rounded-lg text-sm flex items-center justify-center gap-2`}
>
  <TrendingUp size={16} /> Recalculer
</button>
          <p className={`text-xs ${textMuted} mt-2`}>Données sauvegardées localement. En production, stockage en base.</p>
        </div>
      </div>

      <div className={`${bgCard} rounded-2xl border ${border} overflow-hidden shadow-sm`}>
        <div className={`px-6 py-3 border-b ${border}`}>
          <h3 className={`font-semibold ${textPrimary}`}>Données historiques</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className={`${theadBg} text-xs font-semibold uppercase ${textMuted}`}>
              <tr>
                <th className="p-3">Année</th>
                <th className="p-3">Volume (heures)</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${border}`}>
              {historique.map((h, idx) => (
                <tr key={idx}>
                  <td className={`p-3 ${textPrimary}`}>{h.annee}</td>
                  <td className={`p-3 ${textPrimary}`}>{h.volume} h</td>
                </tr>
              ))}
              {historique.length === 0 && (
                <tr><td colSpan="2" className={`text-center py-6 ${textMuted}`}>Aucune donnée</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Previsions;