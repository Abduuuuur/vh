import { createContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Synchronously read localStorage immediately when the component mounts
  useEffect(() => {
    const initializeAuth = () => {
      try {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('accessToken');

        // Only auto-login if BOTH the user details and the token exist
        if (storedUser && token) {
          setUser(JSON.parse(storedUser));
        } else {
          // If a clean session doesn't exist, ensure storage is clear
          localStorage.removeItem('user');
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
        }
      } catch (err) {
        console.error("Error reading authentication session:", err);
      } finally {
        // CRITICAL: Only set loading to false AFTER trying to read storage
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const refreshAccessToken = async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) return null;
  
      const response = await fetch('http://127.0.0.1:8000/api/token/refresh/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken }),
      });
  
      const data = await response.json();
  
      if (response.ok) {
        console.log("Access token silently refreshed!");
        localStorage.setItem('accessToken', data.access);
        return data.access;
      } else {
        // If the refresh token itself is expired, force log out
        logout();
        return null;
      }
    } catch (err) {
      console.error("Failed to refresh token:", err);
      return null;
    }
  };

  const login = async (email, password) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/login/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        // Mappage des rôles pour le Frontend
        let mappedRole = data.role;
        if (data.role === 'admin') mappedRole = 'Admin';
        if (data.role === 'chef') mappedRole = 'ChefDepartement';
        if (data.role === 'enseignant') mappedRole = 'Enseignant';
        if (data.role === 'etudiant') mappedRole = 'Etudiant'; // 🟢 Ajout du rôle Étudiant

        // Construction de l'objet utilisateur global
        const userData = { 
          id: data.user_id,
          email: data.email, 
          role: mappedRole,
          first_name: data.first_name,
          last_name: data.last_name,
          // Profil enseignant si existant
          profileId: data.enseignant_profile_id || null,
          
          // 🟢 Attributs spécifiques à l'étudiant (récupérés si le backend les fournit au login)
          cne: data.cne || null,
          filiere: data.filiere || null,
          semestre: data.semestre || null,
          typeDiplome: data.typeDiplome || null
        };

        localStorage.setItem('accessToken', data.access);
        localStorage.setItem('refreshToken', data.refresh);
        localStorage.setItem('user', JSON.stringify(userData));
        
        setUser(userData);
        return true;
      } else {
        console.error("Backend error response:", data);
        return false;
      }
    } catch (err) {
      console.error("Network connectivity error:", err);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshAccessToken, loading }}>
      {/* CRITICAL FRONTEND PROTECTION: 
          Do not render the React tree until the authentication check is 100% finished. 
          This stops private routes from instantly booting unauthenticated sessions out.
      */}
      {!loading ? children : (
        <div className="min-h-screen bg-gray-900 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-[rgb(20,119,171)] border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}
    </AuthContext.Provider>
  );
};