import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Welcome from './pages/Welcome';
import Login from './pages/Auth/Login';

// Layouts
import AdminLayout from './components/AdminLayout';
import EnseignantLayout from './components/EnseignantLayout';
import StudentLayout from './components/StudentLayout';


// Pages Admin
import Dashboard from './pages/Admin/Dashboard';
import Filieres from './pages/Admin/Filieres';
import Etudiants from './pages/Admin/Etudiants';
import Enseignants from './pages/Admin/Enseignants';
import Repartition from './pages/Admin/Repartition';
import Statistiques from './pages/Admin/Statistiques';   // À décommenter plus tard
import Prevision from './pages/Admin/Prevision';

// Pages Enseignant
import EspaceEnseignant from './pages/Enseignant/EspaceEnseignant';
import MesCours from './pages/Enseignant/MesCours';
import MonVolume from './pages/Enseignant/MonVolume';
import StatistiquesGlobales from './pages/Enseignant/StatistiquesGlobales';
import Calendrier from './pages/Enseignant/Calendrier';
import Emploi from './pages/Enseignant/Emploi';


import EspaceEtudiant from './pages/Etudiant/EspaceEtudiant';
import EmploiEtudiant from './pages/Etudiant/EmploiEtudiant';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <Routes>
            <Route path="/" element={<Welcome />} />
            <Route path="/login" element={<Login />} />

            {/* Espace Admin */}
            <Route element={<ProtectedRoute allowedRoles={['Admin', 'ChefDepartement']} />}>
              <Route element={<AdminLayout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/filieres" element={<Filieres />} />
                <Route path="/etudiants" element={<Etudiants />} />
                <Route path="/enseignants" element={<Enseignants />} />
                <Route path="/repartition" element={<Repartition />} />
                <Route path="/statistiques" element={<Statistiques />} />
                <Route path="/prevision" element={<Prevision />} />

                
                {/* Routes admin temporairement désactivées */}
              </Route>
            </Route>

            {/* Espace Enseignant */}
            <Route element={<ProtectedRoute allowedRoles={['Enseignant']} />}>
              <Route element={<EnseignantLayout />}>
                <Route path="/espace-enseignant" element={<EspaceEnseignant />} />
                <Route path="/espace-enseignant/cours" element={<MesCours />} />
                <Route path="/espace-enseignant/volume" element={<MonVolume />} />
                <Route path="/espace-enseignant/statistiques" element={<StatistiquesGlobales />} />
                <Route path="/espace-enseignant/calendrier" element={<Calendrier />} />
                <Route path="/espace-enseignant/emploi" element={<Emploi />} />
              </Route>
            </Route>
            <Route element={<ProtectedRoute allowedRoles={['Etudiant']} />}>
                <Route element={<StudentLayout />}>
                  <Route path="/espace-etudiant" element={<EspaceEtudiant />} />
                  <Route path="/espace-etudiant/emploi" element={<EmploiEtudiant />} />
                </Route>
              </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;