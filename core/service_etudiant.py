import json
import os
from datetime import date, timedelta
from django.conf import settings
from .models import Affectation, Seance
from django.db import models

def est_jour_ferie(date_test):
    """Vérifie si une date est dans le fichier JSON des jours fériés."""
    json_path = os.path.join(settings.BASE_DIR, 'data', 'holidays.json')
    if not os.path.exists(json_path): return False
    with open(json_path, 'r', encoding='utf-8') as f:
        try:
            holidays = json.load(f)
            return date_test.isoformat() in holidays
        except: return False

def generer_emploi_pour_etudiants():
    print("--- Début génération Emploi Étudiants (Stable & Volume respecté) ---")
    
    # Nettoyage
    Seance.objects.all().delete()
    
    date_debut = date(2026, 2, 1)
    date_fin = date(2026, 6, 15)
    
    # 1. Préparation du suivi des quotas horaires
    heures_cumulees = {aff.id: 0.0 for aff in Affectation.objects.all()}
    modele_semaine = [] # Liste de (jour_iso, creneau, affectation)
    
    affectations = list(Affectation.objects.all())
    creneaux = ['M1', 'M2', 'A1', 'A2']
    
    # 2. Création de la semaine modèle (priorité au volume horaire)
    for jour_iso in range(1, 6): # Lundi à Vendredi
        for aff in affectations:
            # Vérifier le quota avant d'ajouter une séance au modèle
            if heures_cumulees.get(aff.id, 0) + 1.5 > aff.heures_attribuees:
                continue
                
            for creneau in creneaux:
                # Vérification de conflit sur la semaine modèle
                conflit = any(s[0] == jour_iso and s[1] == creneau and 
                             (s[2].enseignant == aff.enseignant or s[2].cours.filiere == aff.cours.filiere) 
                             for s in modele_semaine)
                
                if not conflit:
                    modele_semaine.append((jour_iso, creneau, aff))
                    heures_cumulees[aff.id] += 1.5
                    break 

    # 3. Application du modèle sur tout le semestre
    date_actuelle = date_debut
    while date_actuelle <= date_fin:
        if date_actuelle.isoweekday() <= 5: # Lundi à Vendredi
            if est_jour_ferie(date_actuelle):
                # Séance Férié (Front-end : afficher bloc rouge)
                Seance.objects.create(
                    affectation=None,
                    jour_semaine=date_actuelle.isoweekday(),
                    creneau='M1',
                    salle="FÉRIÉ",
                    date=date_actuelle,
                    date_debut_validite=date_debut,
                    date_fin_validite=date_fin
                )
            else:
                # Séance normale basée sur le modèle
                jour_iso = date_actuelle.isoweekday()
                for item in modele_semaine:
                    if item[0] == jour_iso:
                        aff = item[2]
                        Seance.objects.create(
                            affectation=aff,
                            jour_semaine=jour_iso,
                            creneau=item[1],
                            salle="Amphi A" if aff.type_seance == 'CM' else "Salle 101",
                            date=date_actuelle,
                            date_debut_validite=date_debut,
                            date_fin_validite=date_fin
                        )
        
        date_actuelle += timedelta(days=1)
    
    print("✅ Emploi du temps généré : Stabilité et quotas respectés.")