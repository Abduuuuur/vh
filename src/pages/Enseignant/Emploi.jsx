import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Clock, MapPin, Users, Mic, BookOpen, Loader2, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';

// Helpers pour les semaines
function getWeekInfo(date) {
  const startOfWeek = new Date(date);
  const day = startOfWeek.getDay();
  const diffToMonday = (day === 0 ? -6 : 1 - day);
  startOfWeek.setDate(date.getDate() + diffToMonday);
  const weekNumber = getWeekNumber(startOfWeek);
  const weekKey = `${startOfWeek.getFullYear()}-W${weekNumber.toString().padStart(2,'0')}`;
  const weekDates = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    weekDates.push(d);
  }
  return { weekKey, weekDates, weekNumber };
}

function getWeekNumber(date) {
  const temp = new Date(date);
  temp.setHours(0,0,0,0);
  temp.setDate(temp.getDate() + 3 - (temp.getDay() + 6) % 7);
  const firstThursday = temp;
  const year = firstThursday.getFullYear();
  const firstJan = new Date(year, 0, 1);
  const days = Math.floor((firstThursday - firstJan) / 86400000);
  return Math.ceil((days + firstJan.getDay() + 1) / 7);
}

const Emploi = () => {
  const { darkMode } = useTheme();
  const [currentWeekStart, setCurrentWeekStart] = useState(new Date(2026, 4, 18)); 
  const [scheduleWeek, setScheduleWeek] = useState({});
  const [holidays, setHolidays] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [weekInfo, setWeekInfo] = useState({ weekKey: '', weekDates: [], weekNumber: 0 });

  useEffect(() => {
    setWeekInfo(getWeekInfo(currentWeekStart));
  }, [currentWeekStart]);

  useEffect(() => {
    const fetchWeekData = async () => {
      if (weekInfo.weekDates.length === 0) return;
      
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;

        const targetDate = weekInfo.weekDates[2] || currentWeekStart;
        const queryParams = `?year=${targetDate.getFullYear()}&month=${targetDate.getMonth() + 1}`;

        const response = await fetch(`http://127.0.0.1:8000/api/mon-calendrier/${queryParams}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });

        if (!response.ok) throw new Error("Erreur de communication avec le serveur.");
        
        const data = await response.json();
        setHolidays(data.holidays || {});

        const structuredWeek = {};
        const joursIndexés = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

        weekInfo.weekDates.forEach((dateObj, idx) => {
          const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
          const nomJour = joursIndexés[idx];
          
          structuredWeek[nomJour] = {};

          if (data.courseEvents && data.courseEvents[dateStr]) {
            data.courseEvents[dateStr].forEach(ev => {
              const cleanHoraireKey = ev.horaire.replace(/\s+/g, '');
              
              // Si le titre vaut "Cours", on affiche une info plus parlante (ex: "CM - sdia") 
              // en attendant de corriger le nom du module côté Django backend
              const nomAffiche = ev.title === "Cours" 
                ? `${ev.type} ${ev.filiere ? ev.filiere.toUpperCase() : ''}`
                : (ev.title || "Séance");
          
              structuredWeek[nomJour][cleanHoraireKey] = {
                matiere: nomAffiche, 
                type: ev.type,
                salle: ev.salle || "Non spécifiée",
                groupe: ev.filiere ? ev.filiere.toUpperCase() : "N/A"
              };
            });
          }
        });

        setScheduleWeek(structuredWeek);
      } catch (err) {
        console.error(err);
        setError("Impossible de charger l'emploi du temps depuis la base de données.");
      } finally {
        setLoading(false);
      }
    };

    fetchWeekData();
  }, [weekInfo.weekKey]);

  const prevWeek = () => {
    const newDate = new Date(currentWeekStart);
    newDate.setDate(currentWeekStart.getDate() - 7);
    setCurrentWeekStart(newDate);
  };
  
  const nextWeek = () => {
    const newDate = new Date(currentWeekStart);
    newDate.setDate(currentWeekStart.getDate() + 7);
    setCurrentWeekStart(newDate);
  };

  const horaires = ['08:30-10:00', '10:15-11:45', '12:00-13:30', '14:00-15:30', '15:45-17:15'];
  const jours = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

  const getTypeColor = (type) => {
    switch (type) {
      case 'CM': return 'bg-[rgb(20,119,171)]/10 dark:bg-[rgb(20,119,171)]/20 border-l-[rgb(20,119,171)]';
      case 'TD': return 'bg-[rgb(247,148,30)]/10 dark:bg-[rgb(247,148,30)]/20 border-l-[rgb(247,148,30)]';
      case 'TP': return 'bg-green-100/60 dark:bg-green-900/30 border-l-green-600';
      default: return 'bg-gray-100 dark:bg-gray-800/50 border-l-gray-500';
    }
  };

  const getTypeIcon = (type) => {
    if (type === 'CM') return <Mic size={12} />;
    if (type === 'TD') return <Users size={12} />;
    if (type === 'TP') return <BookOpen size={12} />;
    return null;
  };

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const headerBg = darkMode ? 'bg-gray-800' : 'bg-gray-50';

  const startDate = weekInfo.weekDates[0];
  const endDate = weekInfo.weekDates[4];
  const dateRangeDisplay = startDate && endDate
    ? `du ${startDate.toLocaleDateString('fr-FR')} au ${endDate.toLocaleDateString('fr-FR')}`
    : '';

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

  return (
    <div className="space-y-6">
      <h1 className={`text-2xl font-bold ${textPrimary}`}>Mon emploi du temps</h1>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <button onClick={prevWeek} className={`p-2 rounded-lg ${bgCard} border ${border} ${textPrimary} hover:bg-gray-100 dark:hover:bg-gray-800 transition`}>
          <ChevronLeft size={20} />
        </button>
        <div className={`flex-1 text-center px-4 py-2 rounded-lg ${bgCard} border ${border} ${textPrimary} font-medium`}>
          Semaine {weekInfo.weekNumber} – {dateRangeDisplay}
        </div>
        <button onClick={nextWeek} className={`p-2 rounded-lg ${bgCard} border ${border} ${textPrimary} hover:bg-gray-100 dark:hover:bg-gray-800 transition`}>
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="overflow-x-auto">
        <div className={`min-w-[800px] ${bgCard} rounded-2xl border ${border} shadow-sm`}>
          <table className="w-full text-left">
            <thead>
              <tr className={`${headerBg} border-b ${border}`}>
                <th className="p-3 text-sm font-semibold text-muted w-1/5">Horaire</th>
                {jours.map((jour, idx) => {
                  const dateObj = weekInfo.weekDates[idx];
                  const dateStr = dateObj ? `${dateObj.getFullYear()}-${String(dateObj.getMonth()+1).padStart(2,'0')}-${String(dateObj.getDate()).padStart(2,'0')}` : '';
                  const holiday = holidays[dateStr];
                  
                  return (
                    <th key={jour} className="p-3 text-sm font-semibold text-center text-primary">
                      <div>{jour}</div>
                      <div className="text-xs font-normal text-muted">{dateObj?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</div>
                      {holiday && <div className="text-xs text-red-600 dark:text-red-400 flex items-center justify-center gap-1 mt-1"><Calendar size={12} /> {holiday}</div>}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {horaires.map(horaire => (
                <tr key={horaire} className={`border-b ${border}`}>
                  <td className={`p-3 text-sm font-medium ${textPrimary}`}>
                    <div className="flex items-center gap-2"><Clock size={14} className={textMuted} />{horaire}</div>
                  </td>
                  {jours.map((jour, idx) => {
                    const dateObj = weekInfo.weekDates[idx];
                    const dateStr = dateObj ? `${dateObj.getFullYear()}-${String(dateObj.getMonth()+1).padStart(2,'0')}-${String(dateObj.getDate()).padStart(2,'0')}` : '';
                    const holiday = holidays[dateStr];
                    const cours = scheduleWeek[jour]?.[horaire];
                    
                    if (holiday) {
                      return (
                        <td key={`${jour}-${horaire}`} className="p-3 align-top bg-red-50 dark:bg-red-950/20">
                          <div className="text-xs text-center text-red-700 dark:text-red-300 flex flex-col items-center gap-1">
                            <Calendar size={16} /><span>Jour férié</span>
                          </div>
                        </td>
                      );
                    }
                    return (
                      <td key={`${jour}-${horaire}`} className="p-3 align-top">
                        {cours ? (
                          <div className={`p-2 rounded-lg border-l-4 shadow-sm ${getTypeColor(cours.type)}`}>
                            {/* Affichage explicite de l'intitulé du module */}
                            <div className="font-bold text-sm !text-slate-900 dark:!text-black leading-tight uppercase tracking-wide">
  {cours.matiere}
</div>
                            
                            <div className="flex items-center gap-1 text-[11px] font-semibold text-black-700 dark:text-black-300">
                              {getTypeIcon(cours.type)}<span>{cours.type}</span>
                            </div>
                            
                            <div className="flex items-center gap-1 text-[11px] mt-0.5 text-black-600 dark:text-black-400">
                              <MapPin size={10} /><span>{cours.salle}</span>
                            </div>
                            
                            {cours.groupe && (
                              <div className="text-[10px] mt-1 inline-block font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-black-300">
                                {cours.groupe}
                              </div>
                            )}
                          </div>
                        ) : <div className="text-xs text-muted text-center py-4">—</div>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 justify-center text-xs">
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-[rgb(20,119,171)]"></div><span className={textMuted}>CM</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-[rgb(247,148,30)]"></div><span className={textMuted}>TD</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-600"></div><span className={textMuted}>TP</span></div>
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500"></div><span className={textMuted}>Jour férié / Vacances</span></div>
      </div>
    </div>
  );
};

export default Emploi;