import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, MapPin, Mic, Users, BookOpen, Loader2 } from 'lucide-react';

// Helpers de rendu graphique stables
const getEventTypeColor = (type) => {
  switch (type) {
    case 'CM': return 'border-l-[rgb(20,119,171)] bg-[rgb(20,119,171)]/5 text-[rgb(20,119,171)] dark:text-blue-400';
    case 'TD': return 'border-l-[rgb(247,148,30)] bg-[rgb(247,148,30)]/5 text-[rgb(247,148,30)] dark:text-amber-400';
    case 'TP': return 'border-l-green-600 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400';
    default: return 'border-l-gray-400 bg-gray-50 dark:bg-gray-800/50';
  }
};

const getEventTypeIcon = (type) => {
  if (type === 'CM') return <Mic size={12} />;
  if (type === 'TD') return <Users size={12} />;
  if (type === 'TP') return <BookOpen size={12} />;
  return <CalendarIcon size={12} />;
};

const Calendrier = () => {
  const { darkMode } = useTheme();
  const [currentDate, setCurrentDate] = useState(new Date(2026, 4, 1)); // Fixé par défaut sur Mai 2026 pour correspondre aux données exemples
  const [holidays, setHolidays] = useState({});
  const [courseEvents, setCourseEvents] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchCalendrierData = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('accessToken');
        const cleanToken = token && token.startsWith('"{') ? JSON.parse(token) : token;
  
        // On passe le mois (index 0-11 donc +1) et l'année en paramètres de requête !
        const queryParams = `?year=${currentDate.getFullYear()}&month=${currentDate.getMonth() + 1}`;
        
        const response = await fetch(`http://127.0.0.1:8000/api/mon-calendrier/${queryParams}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': cleanToken ? `Bearer ${cleanToken}` : '',
          }
        });
  
        if (!response.ok) throw new Error("Erreur serveur");
        const data = await response.json();
        setHolidays(data.holidays || {});
        setCourseEvents(data.courseEvents || {});
      } catch (err) {
        console.error(err);
        setError("Impossible de charger le calendrier.");
      } finally {
        setLoading(false);
      }
    };
  
    fetchCalendrierData();
  }, [currentDate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // dimanche=0

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const weekDays = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

  const getDateKey = (y, m, d) => `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

  const bgCard = darkMode ? 'bg-[rgb(24,27,29)]' : 'bg-white';
  const textPrimary = darkMode ? 'text-white' : 'text-gray-900';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-600';
  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const hoverBg = darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-50';
  const holidayBg = darkMode ? 'bg-red-950/20 border-red-900/50' : 'bg-red-50/70 border-red-100';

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
      <div>
        <h1 className={`text-2xl font-bold ${textPrimary}`}>Calendrier universitaire</h1>
        <p className={`${textMuted} mt-1`}>Consultez vos séances d'enseignement programmées et les jours de congés.</p>
      </div>

      <div className={`${bgCard} rounded-2xl border ${border} shadow-sm p-6`}>
        {/* Navigation Mois */}
        <div className="flex justify-between items-center mb-6">
          <button onClick={prevMonth} className={`p-2 rounded-lg ${hoverBg} border ${border} transition`}>
            <ChevronLeft size={20} className={textPrimary} />
          </button>
          <h2 className={`text-xl font-bold ${textPrimary} tracking-tight`}>
            {monthNames[month]} {year}
          </h2>
          <button onClick={nextMonth} className={`p-2 rounded-lg ${hoverBg} border ${border} transition`}>
            <ChevronRight size={20} className={textPrimary} />
          </button>
        </div>

        {/* Jours de la Semaine */}
        <div className="grid grid-cols-7 gap-2 mb-2">
          {weekDays.map(day => (
            <div key={day} className={`text-center text-xs font-bold uppercase tracking-wider ${textMuted} py-2`}>{day}</div>
          ))}
        </div>

        {/* Grille du Calendrier */}
        <div className="grid grid-cols-7 gap-2">
          {/* Remplissage jours vides mois précédent */}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="p-2 h-36 bg-gray-50/50 dark:bg-gray-800/20 rounded-xl border border-dashed border-gray-200 dark:border-gray-800"></div>
          ))}
          
          {/* Rendu des jours réels */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateKey = getDateKey(year, month, day);
            const holiday = holidays[dateKey];
            const events = courseEvents[dateKey] || [];

            return (
              <div
                key={day}
                className={`p-2 min-h-36 rounded-xl border ${border} ${hoverBg} transition flex flex-col justify-between ${
                  holiday ? `${holidayBg} border-l-4 border-l-red-500` : ''
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-1">
                    <span className={`text-xs font-bold ${textPrimary}`}>{day}</span>
                    {holiday && (
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300">
                        Férié
                      </span>
                    )}
                  </div>
                  {holiday && (
                    <div className="text-[11px] text-red-600 dark:text-red-400 font-medium leading-tight">{holiday}</div>
                  )}
                  
                  {/* Liste des séances d'enseignement */}
                  <div className="space-y-1.5 mt-1">
                    {events.map((ev, idx) => {
                      // extraction sécurisée de la filière et du nom du module
                      const filiereLabel = ev.filiere || ev.module?.filiere || ev.cours?.filiere;
                      const moduleLabel = ev.title || ev.moduleNom || ev.module?.nom || ev.module?.label_complet || ev.cours?.nom;

                      return (
                        <div
                          key={idx}
                          className={`p-1.5 rounded-lg text-[11px] border-l-4 shadow-sm flex flex-col gap-0.5 ${getEventTypeColor(ev.type)}`}
                        >
                          {/* Filière et Module */}
                          <div className="font-bold leading-tight text-[11px]">
                            {filiereLabel && (
                              <span className="text-[10px] font-extrabold uppercase px-1 py-0.2 rounded mr-1 bg-black/5 dark:bg-white/10 text-black-700 dark:text-black-300">
                                {filiereLabel}
                              </span>
                            )}
                          </div>

                          {/* Type de séance (CM/TD/TP) */}
                          <div className="flex items-center gap-1 font-semibold text-[10px] mt-0.5 opacity-90">
                            {getEventTypeIcon(ev.type)}
                            <span>{ev.type || "Séance"}</span>
                          </div>

                          {/* Horaire */}
                          <div className="flex items-center gap-1 opacity-80 font-medium text-[10px]">
                            <Clock size={10} /> {ev.horaire}
                          </div>

                          {/* Salle */}
                          {ev.salle && (
                            <div className="flex items-center gap-1 opacity-80 font-medium text-[10px]">
                              <MapPin size={10} /> {ev.salle}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Légende */}
      <div className="flex flex-wrap gap-5 justify-center text-xs font-medium">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-[rgb(20,119,171)]"></div><span className={textMuted}>Cours Magistraux (CM)</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-[rgb(247,148,30)]"></div><span className={textMuted}>Travaux Dirigés (TD)</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-green-600"></div><span className={textMuted}>Travaux Pratiques (TP)</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-red-500"></div><span className={textMuted}>Congés & Vacances</span></div>
      </div>
    </div>
  );
};

export default Calendrier;