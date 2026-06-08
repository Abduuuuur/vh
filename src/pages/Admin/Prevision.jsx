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
import 'jspdf-autotable';

const Previsions = () => {
  const { darkMode } = useTheme();
  const [historique, setHistorique] = useState([]);
  const [model, setModel] = useState(null);
  const [predictionAnnee, setPredictionAnnee] = useState(2026);
  const [prediction, setPrediction] = useState(null);
  const [notification, setNotification] = useState(null);

  // Chargement depuis localStorage
  const fetchHistorique = async () => {
    try {
      const response = await authenticatedFetch('http://127.0.0.1:8000/api/stats/volume/');
      if (response.ok) {
        const data = await response.json();
        setHistorique(data); // Vos données viennent maintenant de la BDD
      }
    } catch (err) {
      showNotif("Erreur lors de la récupération des données historiques");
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
    doc.setFontSize(16);
    doc.text("Prévisions volume horaire - Département Informatique", 14, 20);
    doc.setFontSize(12);
    doc.text(`Date : ${new Date().toLocaleDateString()}`, 14, 30);
    const tableData = historique.map(h => [h.annee, h.volume]);
    doc.autoTable({
      head: [['Année', 'Volume (heures)']],
      body: tableData,
      startY: 40,
    });
    let finalY = doc.lastAutoTable.finalY + 10;
    if (prediction) {
      doc.text(`Prédiction pour ${predictionAnnee} : ${prediction} heures`, 14, finalY);
      finalY += 10;
      if (model) doc.text(`Modèle : ${model.equation}`, 14, finalY);
    }
    doc.save(`previsions_${new Date().toISOString().slice(0,10)}.pdf`);
    showNotif('PDF généré', 'success');
  };

  const resetData = () => {
    if (window.confirm('Supprimer toutes les données historiques ?')) {
      setHistorique([]);
      setModel(null);
      showNotif('Données réinitialisées', 'success');
    }
  };

  const chartData = () => {
    if (!historique.length) return [];
    const points = historique.map(h => ({ annee: h.annee, reel: h.volume, tendance: null }));
    if (model && historique.length >= 2) {
      const annees = historique.map(h => h.annee);
      const minAnnee = Math.min(...annees);
      const maxAnnee = Math.max(...annees);
      const regressionPoints = [];
      for (let an = minAnnee; an <= maxAnnee; an++) {
        regressionPoints.push({ annee: an, tendance: model.a * an + model.b });
      }
      return points.map(p => {
        const reg = regressionPoints.find(r => r.annee === p.annee);
        return { ...p, tendance: reg ? reg.tendance : null };
      });
    }
    return points;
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
              <XAxis dataKey="annee" stroke={darkMode ? '#9ca3af' : '#6b7280'} />
              <YAxis stroke={darkMode ? '#9ca3af' : '#6b7280'} />
              <Tooltip contentStyle={{ backgroundColor: darkMode ? '#1f2937' : '#fff', borderColor: darkMode ? '#374151' : '#e5e7eb' }} />
              <Legend />
              <Line type="monotone" dataKey="reel" stroke="#1477ab" name="Historique" strokeWidth={2} dot={{ r: 4 }} />
              {model && <Line type="monotone" dataKey="tendance" stroke="#f7941e" name="Tendance linéaire" strokeDasharray="5 5" strokeWidth={2} />}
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
          <button onClick={() => window.location.reload()} className={`w-full ${buttonPrimary} text-white py-2 rounded-lg text-sm flex items-center justify-center gap-2`}>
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