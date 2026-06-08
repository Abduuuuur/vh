import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUp,
  Moon,
  Sun,
  LogIn,
  GraduationCap,
  Clock,
  Users,
  BarChart3,
  Mail,
  Phone,
  MapPin,
  ExternalLink,
} from "lucide-react";

export default function Welcome() {
  // Mode sombre
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved === "dark";
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  // Scroll to top
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Couleurs exactes
  const orange = "rgb(247, 148, 30)";
  const blue = "rgb(20, 119, 171)";
  const darkBg = "rgb(24, 27, 29)";

  // Coordonnées de l'université (Meknès)
  const universityLocation = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3307.1234567890123!2d-5.547123456789012!3d33.89512345678901!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMzPCsDUzJzQyLjQiTiA1wrAzMic0OS42Ikc!5e0!3m2!1sfr!2sma!4v1234567890123!5m2!1sfr!2sma";

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        darkMode ? "bg-[rgb(24,27,29)] text-gray-200" : "bg-white text-gray-800"
      }`}
    >
      {/* En-tête avec logo et boutons */}
      <header
        className={`sticky top-0 z-50 backdrop-blur-md border-b ${
          darkMode ? "bg-[rgb(24,27,29)]/90 border-gray-700" : "bg-white/90 border-gray-200"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          {/* Logo + texte */}
          <div className="flex items-center space-x-3">
            <div >
             <img src="../logo.png" alt="Logo Université" className="h-10 w-auto object-contain" />
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Université Moulay Ismaïl
              </div>
              <div className="text-sm font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
                Département d'Informatique
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            {/* Bouton mode sombre */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
              aria-label="Changer de thème"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            {/* Bouton login */}
            <Link
              to="/login"
              className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-[rgb(247,148,30)] text-white font-medium hover:opacity-90 transition shadow-md"
            >
              <LogIn size={18} />
              <span>Connexion</span>
            </Link>
          </div>
        </div>
      </header>

{/* Section Héro (présentation du projet) */}
<section
  className="relative overflow-hidden"
  style={{
    background: `linear-gradient(135deg, ${blue} 0%, ${orange} 100%)`,
  }}
>
  <div className="absolute inset-0 bg-black/20"></div>
  <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28 text-white">
    <div className="max-w-3xl">
      <h1 className="text-2xl md:text-3xl lg:text-4xl font-serif font-bold tracking-wide leading-tight mb-6 text-white drop-shadow-sm">
        Organisation et suivi du{" "}
        <br />

        <span className="text-[rgb(247,148,30)]">volume horaire</span>
        <br />
        des enseignements
      </h1>
      <p className="text-lg md:text-xl text-gray-100 mb-8 leading-relaxed">
        Application web dédiée au département d'informatique pour répartir
        équitablement les charges d’enseignement, générer des statistiques
        et prévoir les besoins futurs.
      </p>
      <div className="flex flex-wrap gap-4">
        <Link
          to="/login"
          className="inline-flex items-center px-6 py-3 bg-white text-[rgb(20,119,171)] font-semibold rounded-lg shadow-lg hover:shadow-xl transition"
        >
          Accéder à la plateforme
          <ExternalLink size={18} className="ml-2" />
        </Link>
      </div>
    </div>
  </div>
  <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white dark:from-[rgb(24,27,29)]"></div>
</section>

{/* Section fonctionnalités principales */}
<section id="fonctionnalites" className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
  <div className="text-center mb-12">
    <h2 className="text-3xl font-bold text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
      Fonctionnalités clés
    </h2>
    <p className="mt-2 text-gray-600 dark:text-gray-400">
      Une plateforme complète pour la gestion du volume horaire
    </p>
  </div>

  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
    {[
      {
        icon: Users,
        title: "Gestion centralisée",
        desc: "Administration des filières, modules, enseignants et étudiants dans une interface unifiée, avec import CSV/Excel.",
      },
      {
        icon: Clock,
        title: "Répartition dynamique",
        desc: "Affectation des heures CM, TD, TP avec contrôle automatique du plafond et historique des modifications.",
      },
      {
        icon: BarChart3,
        title: "Statistiques & prévisions",
        desc: "Analyse des volumes horaires, top enseignants, projection par régression linéaire, export PDF/CSV.",
      },
    ].map((item, idx) => (
        <div
          key={idx}
          className={`p-6 rounded-2xl shadow-md transition-all hover:shadow-xl ${
            darkMode
              ? "bg-[rgb(24,27,29)] border border-gray-700"
              : "bg-white border border-gray-100"
          }`}
        >
        <div
          className="w-12 h-12 rounded-lg flex items-center justify-center mb-4"
          style={{ backgroundColor: `${orange}20`, color: orange }}
        >
          <item.icon size={24} />
        </div>
        <h3 className="text-xl font-bold mb-2">{item.title}</h3>
        <p className="text-gray-600 dark:text-gray-600">{item.desc}</p>
      </div>
    ))}
  </div>
</section>
      {/* Footer (style screenshot) */}
      <footer
        className={`border-t ${
          darkMode ? "border-gray-800 bg-[rgb(24,27,29)]" : "border-gray-200 bg-gray-50"
        } py-10 px-4 sm:px-6 lg:px-8`}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Contact */}
          <div>
            <h3 className="font-bold text-lg mb-4 text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
              Contact
            </h3>
            <ul className="space-y-2 text-sm">
              <li className="flex items-start space-x-2">
                <MapPin size={16} className="mt-0.5 text-gray-500" />
                <span>B.P. 11201 Zitoune, Meknès, Maroc</span>
              </li>
              <li className="flex items-center space-x-2">
                <Phone size={16} className="text-gray-500" />
                <span>+212 5 35 53 73 21</span>
              </li>
              <li className="flex items-center space-x-2">
                <Phone size={16} className="text-gray-500" />
                <span>+212 5 35 53 88 70</span>
              </li>
              <li className="flex items-center space-x-2">
                <Mail size={16} className="text-gray-500" />
                <a href="mailto:fs-contact@umi.ac.ma" className="hover:underline">
                  fs-contact@umi.ac.ma
                </a>
              </li>
            </ul>
          </div>

          {/* Accès Rapide */}
          <div>
            <h3 className="font-bold text-lg mb-4 text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
              Accès Rapide
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#" className="hover:underline">
                  Actualités
                </a>
              </li>
              <li>
                <a href="#" className="hover:underline">
                  Espace Étudiant
                </a>
              </li>
              <li>
                <a 
                  href="https://www.fs-umi.ac.ma/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:underline flex items-center space-x-1"
                >
                  <span>Formation</span>
                  <ExternalLink size={12} />
                </a>
              </li>
            </ul>
          </div>

          {/* Google Maps intégré */}
          <div>
            <h3 className="font-bold text-lg mb-4 text-[rgb(20,119,171)] dark:text-[rgb(247,148,30)]">
              Open in Maps
            </h3>
            <div className="rounded-lg overflow-hidden shadow-md">
              <iframe
                title="Université Moulay Ismaïl - Faculté des Sciences de Meknès"
                src={universityLocation}
                width="100%"
                height="200"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
            <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              <a 
                href="https://www.google.com/maps/place/Facult%C3%A9+des+Sciences+de+Mekn%C3%A8s/@33.895123,-5.547123,15z" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:underline flex items-center space-x-1"
              >
                <span>Voir sur Google Maps</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-8 pt-6 border-t border-gray-200 dark:border-gray-800 text-center text-sm text-gray-500">
          © {new Date().getFullYear()} Faculté des Sciences de Meknès – Département d'Informatique
        </div>
      </footer>

      {/* Bouton retour en haut */}
      <button
        onClick={scrollToTop}
        className="fixed bottom-6 right-6 p-3 rounded-full shadow-lg transition-all hover:scale-110 z-40"
        style={{ backgroundColor: orange, color: "white" }}
        aria-label="Retour en haut"
      >
        <ArrowUp size={20} />
      </button>
    </div>
  );
}