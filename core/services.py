# core/services.py
import datetime
from .models import Affectation, Seance

def verifier_contraintes_actives(enseignant, filiere, jour, creneau, salle, date_debut, date_fin):
    """
    Vérifie les contraintes fortes (Hard Constraints) :
    1. L'enseignant est libre.
    2. La salle est libre.
    3. La filière (les étudiants) est libre.
    """
    # Contrainte 1 : L'enseignant ne doit pas déjà enseigner ailleurs à ce moment
    if Seance.objects.filter(
        affectation__enseignant=enseignant,
        jour_semaine=jour,
        creneau=creneau,
        date_debut_validite__lte=date_fin,
        date_fin_validite__gte=date_debut
    ).exists():
        return False

    # Contrainte 2 : La salle ne doit pas être occupée
    if Seance.objects.filter(
        salle=salle,
        jour_semaine=jour,
        creneau=creneau,
        date_debut_validite__lte=date_fin,
        date_fin_validite__gte=date_debut
    ).exists():
        return False

    # Contrainte 3 : La filière ne doit pas déjà avoir un autre cours sur ce créneau
    if filiere and Seance.objects.filter(
        affectation__cours__filiere=filiere,
        jour_semaine=jour,
        creneau=creneau,
        date_debut_validite__lte=date_fin,
        date_fin_validite__gte=date_debut
    ).exists():
        return False

    return True

def determiner_locaux_possibles(type_seance):
    type_seance_upper = type_seance.upper()
    if type_seance_upper == 'CM':
        return ["Amphi A", "Amphi B", "Amphi C"]
    elif type_seance_upper == 'TP':
        return ["Labo Info 1", "Labo Info 2", "Labo Info 3"]
    else:
        return ["Salle 101", "Salle 102", "Salle 103", "Salle 104"]

def generer_emploi_du_temps_global():
    print("--- Début de l'algorithme d'affectation MyVH avec gestion des Filières ---")
    
    Seance.objects.all().delete()
    
    date_debut = datetime.date(2026, 2, 1)
    date_fin = datetime.date(2026, 6, 30)

    # Ajout de select_related('cours__filiere') pour optimiser les requêtes SQL
    affectations = Affectation.objects.all().select_related('enseignant', 'cours__filiere')
    
    succes_count = 0
    echec_count = 0

    creneaux_possibles = ['M1', 'M2', 'A1', 'A2']
    jours_possibles = [1, 2, 3, 4, 5] # Lundi à Vendredi

    for aff in affectations:
        salles_candidates = determiner_locaux_possibles(aff.type_seance)
        placé = False

        nom_cours = getattr(aff.cours, 'nom', getattr(aff.cours, 'intitule', 'Cours'))
        filiere = getattr(aff.cours, 'filiere', None)
        nom_filiere = filiere.nom if filiere else "Sans Filière"

        # Recherche d'un créneau disponible respectant TOUTES les contraintes d'interférences
        for jour in jours_possibles:
            if placé:
                break
            for creneau in creneaux_possibles:
                if placé:
                    break
                for salle in salles_candidates:
                    
                    # Passage de la filière dans les paramètres de validation
                    if verifier_contraintes_actives(aff.enseignant, filiere, jour, creneau, salle, date_debut, date_fin):
                        
                        Seance.objects.create(
                            affectation=aff,
                            jour_semaine=jour,
                            creneau=creneau,
                            salle=salle,
                            date_debut_validite=date_debut,
                            date_fin_validite=date_fin
                        )
                        
                        print(f"✅ [ {nom_filiere} ] {nom_cours} ({aff.type_seance}) -> Jour {jour} - {creneau} ({salle})")
                        succes_count += 1
                        placé = True
                        break
        
        if not placé:
            nom_prof = aff.enseignant.user.last_name if (aff.enseignant and aff.enseignant.user) else "Inconnu"
            print(f"❌ Impossible de placer : {nom_cours} ({nom_filiere}) pour {nom_prof} (Emploi du temps saturé)")
            echec_count += 1

    print(f"--- Fin de l'algorithme : {succes_count} placés, {echec_count} échecs ---")
    return {"succes": succes_count, "echecs": echec_count}