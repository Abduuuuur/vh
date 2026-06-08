import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Mail, Lock, AlertCircle, ArrowRight, ArrowLeft, Sun, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  // État local pour le mode sombre
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'dark';
  });

  // CHANGED: Renamed state from username to email to align with backend configurations
  const [email, setEmail] = useState('');
  const [step, setStep] = useState('username');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Sauvegarde du thème dans localStorage
  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    localStorage.setItem('theme', newMode ? 'dark' : 'light');
  };

  const handleUsernameSubmit = (e) => {
    e.preventDefault();
    // CHANGED: Validation updated for email parameter
    if (!email.trim()) {
      setError("Veuillez saisir votre adresse email.");
      return;
    }
    setError('');
    setStep('password');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const success = await login(email, password);
      
      if (success) {
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          
          // 🟢 CORRECTION DES REDIRECTIONS PAR RÔLE
          if (user.role === 'Enseignant') {
            navigate('/espace-enseignant', { replace: true });
          } else if (user.role === 'Etudiant') {
            navigate('/espace-etudiant', { replace: true }); // 👈 Redirection exacte vers ta page !
          } else if (user.role === 'Admin' || user.role === 'ChefDepartement') {
            navigate('/dashboard', { replace: true });
          } else {
            navigate('/dashboard', { replace: true });
          }
        } else {
          navigate('/dashboard');
        }
      } else {
        setError("Identifiants incorrects.");
        setStep('username');
        setPassword('');
      }
    } catch (err) {
      setError("Une erreur réseau est survenue.");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToUsername = () => {
    setStep('username');
    setPassword('');
    setError('');
  };

  // Classes dynamiques selon le mode
  const bgGradient = darkMode
    ? "bg-gradient-to-br from-[rgb(10,50,80)] to-[rgb(80,40,10)]"
    : "bg-gradient-to-br from-[rgb(20,119,171)] to-[rgb(247,148,30)]";
  
  const cardBg = darkMode ? "bg-[rgb(24,27,29)]" : "bg-white";
  const textPrimary = darkMode ? "text-white" : "text-gray-900";
  const textSecondary = darkMode ? "text-gray-300" : "text-gray-700";
  const textMuted = darkMode ? "text-gray-400" : "text-gray-600";
  const borderColor = darkMode ? "border-gray-700" : "border-gray-200";
  const inputBg = darkMode ? "bg-gray-800" : "bg-gray-50";
  const inputBorder = darkMode ? "border-gray-600" : "border-gray-300";
  const inputText = darkMode ? "text-white" : "text-gray-900";
  const focusRing = darkMode ? "focus:ring-[rgb(247,148,30)]" : "focus:ring-[rgb(20,119,171)]";
  const buttonBg = darkMode ? "bg-[rgb(247,148,30)] hover:bg-[rgb(247,148,30)]/90" : "bg-[rgb(20,119,171)] hover:bg-[rgb(20,119,171)]/90";
  const linkColor = darkMode ? "text-[rgb(247,148,30)]" : "text-[rgb(20,119,171)]";

  return (
    <div className={`min-h-screen ${bgGradient} flex flex-col items-center justify-center p-4 transition-colors duration-300 relative`}>
      
      <button
        onClick={toggleDarkMode}
        className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 transition"
        aria-label="Changer de thème"
      >
        {darkMode ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <div className="text-center mb-8">
        <Link to="/">
          <img src="/logo.png" alt="Logo Université" className="h-16 w-auto mx-auto mb-3" />
        </Link> 
        <div className="text-white/90 text-sm font-medium tracking-wide">Université Moulay Ismail</div>
        <div className="text-white/80 text-xs">Département d'Informatique</div>
      </div>

      <div className={`${cardBg} rounded-2xl shadow-2xl w-full max-w-md p-8 border border-white/20 ${borderColor} transition-colors`}>
        
        <div className="mb-6">
          <h2 className={`text-2xl font-bold ${textPrimary}`}>
            {step === 'username' ? 'Se connecter' : 'Vérification'}
          </h2>
          <p className={`${textMuted} text-sm mt-1`}>
            {step === 'username' 
              ? 'Entrez votre identifiant' 
              : `Bienvenue, ${email}`}
          </p>
        </div>

        {error && (
          <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 p-3 rounded-xl text-sm flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {step === 'username' && (
          <form onSubmit={handleUsernameSubmit} className="space-y-6">
            <div>
              <label className={`block text-sm font-medium ${textSecondary} mb-1`}>
                Adresse email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="email" // CHANGED: Native HTML verification set to 'email' type
                  placeholder="ex: nom@fsm.umi.ac.ma"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 border ${inputBorder} rounded-xl ${inputBg} ${inputText} focus:ring-2 ${focusRing} focus:border-transparent transition`}
                  autoFocus
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className={`w-full py-2.5 ${buttonBg} text-white font-medium rounded-xl transition flex items-center justify-center gap-2`}
            >
              <span>Suivant</span>
              <ArrowRight size={16} />
            </button>
            <div className="text-center text-sm">
              <a href="#" className={`${linkColor} hover:underline`}>
                Mot de passe oublié ?
              </a>
            </div>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-6">
            <div>
              <label className={`block text-sm font-medium ${textSecondary} mb-1`}>
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full pl-10 pr-4 py-2.5 border ${inputBorder} rounded-xl ${inputBg} ${inputText} focus:ring-2 ${focusRing} focus:border-transparent transition`}
                  autoFocus
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className={`w-full py-2.5 ${buttonBg} disabled:opacity-70 text-white font-medium rounded-xl transition flex items-center justify-center gap-2`}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <span>Se connecter</span>
                  <Lock size={16} />
                </>
              )}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={handleBackToUsername}
                className={`${textMuted} hover:${linkColor} flex items-center gap-1 transition`}
              >
                <ArrowLeft size={14} />
                <span>Autre compte</span>
              </button>
              <a href="#" className={`${linkColor} hover:underline`}>
                Mot de passe oublié ?
              </a>
            </div>
          </form>
        )}

        <div className={`mt-8 pt-4 border-t ${borderColor} text-center text-xs ${textMuted}`}>
          <span>© 2026 Université Moulay Ismaïl</span>
          <span className="mx-2">•</span>
          <a href="#" className="hover:underline">Conditions d'utilisation</a>
          <span className="mx-2">•</span>
          <a href="#" className="hover:underline">Confidentialité</a>
        </div>
      </div>
    </div>
  );
};

export default Login;