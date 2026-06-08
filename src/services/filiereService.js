let mockFilieres = [
  { id: 1, codeFiliere: "SDIA", intituleFiliere: "Sciences des Données et Intelligence Artificielle" },
  { id: 2, codeFiliere: "SMI", intituleFiliere: "Sciences Mathématiques et Informatique" }
];

let mockModules = [
  { id: 101, codeModule: "M_SDIA1", intituleModule: "Algorithmique & Structures de Données", filiereCode: "SDIA" },
  { id: 102, codeModule: "M_SDIA2", intituleModule: "Bases de Données & SQL Avançé", filiereCode: "SDIA" },
  { id: 103, codeModule: "M_SMI1", intituleModule: "Algèbre Linéaire & Analyse", filiereCode: "SMI" }
];

export const filiereService = {
  // --- GESTION DES FILIÈRES ---
  getAllFilieres: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockFilieres]), 200));
  },
  createFiliere: async (data) => {
    return new Promise((resolve) => {
      const newFiliere = { id: Date.now(), ...data };
      mockFilieres.push(newFiliere);
      resolve(newFiliere);
    });
  },
  deleteFiliere: async (id) => {
    return new Promise((resolve) => {
      mockFilieres = mockFilieres.filter(f => f.id !== id);
      resolve({ success: true });
    });
  },

  // --- GESTION DES MODULES ---
  getAllModules: async () => {
    return new Promise((resolve) => setTimeout(() => resolve([...mockModules]), 200));
  },
  createModule: async (data) => {
    return new Promise((resolve) => {
      const newModule = { id: Date.now(), ...data };
      mockModules.push(newModule);
      resolve(newModule);
    });
  },
  deleteModule: async (id) => {
    return new Promise((resolve) => {
      mockModules = mockModules.filter(m => m.id !== id);
      resolve({ success: true });
    });
  }
};