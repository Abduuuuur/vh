from django.shortcuts import render
from rest_framework_simplejwt.views import TokenObtainPairView
from .serializers import CustomTokenObtainPairSerializer, SalleSerializer, EtudiantSerializer, ModuleSerializer, AffectationSerializer, FiliereSerializer, CoursSerializer, EnseignantSerializer  
from .models import Filiere, Cours, Enseignant, JourFerie, HistoriqueVolume,Module, Affectation, Seance, Etudiant, Salle
import calendar
from django.http import HttpResponse
from django.conf import settings  # 👈 AJOUTE CETTE LIGNE
from django.db import transaction, models
from django.db.models import Sum
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated  
from rest_framework import viewsets, status
from django.contrib.auth import get_user_model
from rest_framework.views import APIView
from django.db.models import Sum, Count
from rest_framework.decorators import action, api_view, permission_classes
from datetime import datetime, date
from rest_framework.viewsets import ModelViewSet
from rest_framework.serializers import ModelSerializer
import pandas as pd
from fpdf import FPDF
import os
import json
from rest_framework.permissions import AllowAny
import io
from datetime import timedelta
from django.db.models.functions import Substr, Cast

User = get_user_model()

class CustomTokenObtainPairView(TokenObtainPairView):
    """
    Takes user credentials (email/password) and returns an access JWT,
    a refresh JWT, and the user's role metadata for routing.
    """
    serializer_class = CustomTokenObtainPairSerializer

class FiliereViewSet(viewsets.ModelViewSet):
    queryset = Filiere.objects.all()
    serializer_class = FiliereSerializer

class CoursViewSet(viewsets.ModelViewSet):
    queryset = Cours.objects.all().select_related('filiere')
    serializer_class = CoursSerializer


class ListeTousLesCoursView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        cours = Cours.objects.all().select_related('filiere')
        
        data = []
        for c in cours:
            # 1. Détection automatique : On cherche le premier champ de texte non vide de l'objet
            nom_cours = None
            for field in c._meta.fields:
                # On ignore l'ID, les clés étrangères (comme filiere) et les nombres (heures)
                if field.name not in ['id', 'filiere', 'filiere_id'] and not field.name.startswith('heures'):
                    valeur = getattr(c, field.name, None)
                    if valeur and isinstance(valeur, str) and len(valeur.strip()) > 0:
                        nom_cours = valeur
                        break
            
            # Sécurité si aucun champ textuel n'est trouvé
            if not nom_cours:
                nom_cours = "Module sans nom"
            
            # 2. Récupération du nom de la filière
            nom_filiere = "Général"
            if c.filiere:
                # Même détection automatique pour le nom de la filière
                for field in c.filiere._meta.fields:
                    if field.name != 'id':
                        val = getattr(c.filiere, field.name, None)
                        if val and isinstance(val, str):
                            nom_filiere = val
                            break

            data.append({
                "id": c.id,
                "nom": nom_cours,
                "filiere": nom_filiere,
                "label_complet": f"{nom_cours} ({nom_filiere})"
            })
            
        return Response(data)

# ========================================================================
# ENSEIGNANT VIEWSET (NETTOYÉ ET SÉCURISÉ POUR LA CRÉATION)
# ========================================================================
class EnseignantViewSet(viewsets.ModelViewSet):
    queryset = Enseignant.objects.all().select_related('user')
    serializer_class = EnseignantSerializer
    permission_classes = [IsAuthenticated]
    
    # Indique à Django de chercher le profil via l'ID de son compte User lié (Requis pour React)
    lookup_field = 'pk'

    def create(self, request, *args, **kwargs):
        """
        Création d'un enseignant et de son compte utilisateur lié.
        """
        data = request.data
        user_data = data.get('user')
        grade = data.get('grade', 'PA')
        charge_statutaire = data.get('charge_statutaire', 240)

        if not user_data:
            return Response({"error": "Les détails de l'utilisateur (User) sont obligatoires."}, status=status.HTTP_400_BAD_REQUEST)

        email = user_data.get('email')

        try:
            with transaction.atomic():
                if User.objects.filter(email=email).exists():
                    return Response({"error": "Un utilisateur avec cet email existe déjà."}, status=status.HTTP_400_BAD_REQUEST)
                
                # 1. Création de l'utilisateur avec le rôle explicite
                user = User(
                    email=email,
                    username=email,
                    first_name=user_data.get('first_name', ''),
                    last_name=user_data.get('last_name', '')
                )
                user.set_password(user_data.get('password', 'Password123!'))
                user.role = 'enseignant' # Assurez-vous d'utiliser la valeur EXACTE définie dans ROLE_CHOICES
                user.save()
                
                # 3. Création du profil enseignant lié
                enseignant = Enseignant.objects.create(
                    user=user,
                    grade=grade,
                    charge_statutaire=int(charge_statutaire)
                )
                if not enseignant.id:
                    raise Exception("L'objet Enseignant n'a pas pu être sauvegardé.")
                
                serializer = self.get_serializer(enseignant)
                return Response(serializer.data, status=status.HTTP_201_CREATED)
                
        except Exception as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
    def destroy(self, request, *args, **kwargs):
        # On récupère l'instance par sa clé primaire (pk)
        instance = self.get_object() 
        
        # On supprime l'utilisateur lié
        user = instance.user
        instance.delete() # Supprime l'Enseignant
        user.delete()     # Supprime le User
        
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'], url_path='mon-espace')
    def mon_espace(self, request):
        """
        Génère la structure de données exacte attendue par EspaceEnseignant.jsx
        en utilisant le jeton (Token JWT) de l'utilisateur connecté.
        Accessible via : GET /api/mon-espace/ (si routé manuellement) 
        ou GET /api/enseignants/mon-espace/
        """
        try:
            # 1. Récupération du profil enseignant connecté
            enseignant = Enseignant.objects.select_related('user').get(user=request.user)
            
            # 2. Calcul dynamique des heures réelles attribuées par type de séance
            cm = Affectation.objects.filter(enseignant=enseignant, type_seance='CM').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
            td = Affectation.objects.filter(enseignant=enseignant, type_seance='TD').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
            tp = Affectation.objects.filter(enseignant=enseignant, type_seance='TP').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
            total_heures = cm + td + tp

            # 3. Récupération et formatage des cours associés pour alimenter le tableau
            affectations = Affectation.objects.filter(enseignant=enseignant).select_related('cours')
            
            liste_cours = []
            for aff in affectations:
                # Récupère le code du module de manière sécurisée selon ta structure de modèle Cours
                code_mod = getattr(aff.cours, 'code_module', f"MOD-{aff.cours.id}")
                
                liste_cours.append({
                    "code": code_mod,
                    "intitule": aff.cours.nom_cours,
                    "cm": aff.heures_attribuees if aff.type_seance == 'CM' else 0,
                    "td": aff.heures_attribuees if aff.type_seance == 'TD' else 0,
                    "tp": aff.heures_attribuees if aff.type_seance == 'TP' else 0,
                    "total": aff.heures_attribuees
                })

            # 4. Construction du Payload sur-mesure attendu par le Front
            payload = {
                "nom": f"Prof. {enseignant.user.first_name} {enseignant.user.last_name}".strip() or f"Prof. {enseignant.user.username}",
                "email": enseignant.user.email,
                "statut": enseignant.grade,          # Alimente : Grade : {enseignant?.statut}
                "maxHeures": enseignant.charge_statutaire, # Capacité max de la jauge
                "totalHeures": total_heures,        # Progression de la jauge
                "details": {
                    "cm": cm,
                    "td": td,
                    "tp": tp,
                    "total": total_heures
                },
                "cours": liste_cours
            }

            return Response(payload, status=status.HTTP_200_OK)

        except Enseignant.DoesNotExist:
            return Response(
                {"error": "Aucun profil enseignant rattaché à ce compte."}, 
                status=status.HTTP_404_NOT_FOUND
            )

    @action(detail=True, methods=['get'], url_path='statistiques')
    def statistiques_enseignant(self, request, pk=None):  # 🟢 Remplacez user__id par pk
        """
        Calcul dynamique des statistiques de charge globales pour un enseignant précis.
        """
        # self.get_object() utilise automatiquement le 'pk' fourni dans l'URL
        enseignant = self.get_object() 

        cm = Affectation.objects.filter(enseignant=enseignant, type_seance='CM').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        td = Affectation.objects.filter(enseignant=enseignant, type_seance='TD').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        tp = Affectation.objects.filter(enseignant=enseignant, type_seance='TP').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        total = cm + td + tp

        cours_assures = list(Affectation.objects.filter(enseignant=enseignant)
                             .values_list('cours__nom_cours', flat=True).distinct())

        payload = {
            "total": total,
            "cm": cm,
            "td": td,
            "tp": tp,
            "cours": cours_assures,
            "repartitionParType": [
                {"type": "CM", "heures": cm},
                {"type": "TD", "heures": td},
                {"type": "TP", "heures": tp}
            ]
        }

        return Response(payload, status=status.HTTP_200_OK)
class ModuleViewSet(viewsets.ModelViewSet):
    queryset = Module.objects.all()
    serializer_class = ModuleSerializer

# ========================================================================
# AFFECTATION VIEWSET (BLINDÉ AVEC LE CONTRÔLE DE CHARGE)
# ========================================================================
class AffectationViewSet(viewsets.ModelViewSet):
    queryset = Affectation.objects.all()
    serializer_class = AffectationSerializer

    def create(self, request, *args, **kwargs):
        data = request.data
        enseignant_id = data.get('enseignant')
        module_id = data.get('module')  # correspond à l'ID du Cours

        # Récupération et validation des instances
        try:
            enseignant = Enseignant.objects.get(id=enseignant_id)
            cours = Cours.objects.get(id=module_id)
        except (Enseignant.DoesNotExist, Cours.DoesNotExist):
            return Response(
                {"error": "Enseignant ou Cours introuvable."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        # 🌟 LE BON ENDROIT POUR LE CALCUL DE LA CHARGE EN BDD
        # On fait la somme des heures déjà affectées à ce prof, hors affectations en cours pour ce module
        # (Pour éviter de bloquer les mises à jour ou les rajouts sur le même module)
        heures_deja_affectees = Affectation.objects.filter(
            enseignant=enseignant
        ).exclude(cours=cours).aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        
        # Extraction des heures envoyées par React
        nouvelles_heures = int(data.get('cm', 0)) + int(data.get('td', 0)) + int(data.get('tp', 0))

        # Validation stricte des quotas statutaires
        if heures_deja_affectees >= enseignant.charge_statutaire:
            return Response(
                {"error": f"Action refusée : Cet enseignant a atteint son plafond annuel de {enseignant.charge_statutaire}h."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        if heures_deja_affectees + nouvelles_heures > enseignant.charge_statutaire:
            return Response(
                {"error": f"Refusé : Le volume total demandé ({heures_deja_affectees + nouvelles_heures}h) excède son quota de {enseignant.charge_statutaire}h."}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        heures_map = {
            'CM': int(data.get('cm', 0)),
            'TD': int(data.get('td', 0)),
            'TP': int(data.get('tp', 0)),
        }

        creations = []
        for type_code, volume_heures in heures_map.items():
            if volume_heures > 0:
                affectation, created = Affectation.objects.update_or_create(
                    enseignant=enseignant,
                    cours=cours,
                    type_seance=type_code,
                    defaults={
                        'heures_attribuees': volume_heures,
                        'annee_universitaire': "2026-2027"
                    }
                )
                creations.append(affectation)

        if creations:
            serializer = self.get_serializer(creations[0])
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(
            {"detail": "Aucune heure positive n'a été soumise."}, 
            status=status.HTTP_400_BAD_REQUEST
        )

class DashboardStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        # 1. Comptes généraux
        nb_filieres = Filiere.objects.count()
        nb_enseignants = Enseignant.objects.count()
        
        # 2. Volumes totaux globaux affectés
        total_heures = Affectation.objects.aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        total_cm = Affectation.objects.filter(type_seance='CM').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        total_td = Affectation.objects.filter(type_seance='TD').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        total_tp = Affectation.objects.filter(type_seance='TP').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        
        moyenne_par_enseignant = round(total_heures / nb_enseignants, 1) if nb_enseignants > 0 else 0

        # 3. Répartition par Filière (On remonte au cours puis à la filière)
        repartition_filiere_query = Affectation.objects.values('cours__filiere__nom')\
            .annotate(heures=Sum('heures_attribuees'))\
            .order_by('-heures')
        
        repartition_par_filiere = [
            {"filiere": item['cours__filiere__nom'] or "Inconnue", "heures": item['heures']}
            for item in repartition_filiere_query
        ]

        # Si aucune affectation, envoyer un tableau vide ou par défaut
        if not repartition_par_filiere:
            repartition_par_filiere = [{"filiere": f.nom, "heures": 0} for f in Filiere.objects.all()]

        # 4. Répartition par type d'enseignement
        repartition_par_type = [
            {"type": "CM", "heures": total_cm, "couleur": "#1477ab"},
            {"type": "TD", "heures": total_td, "couleur": "#f7941e"},
            {"type": "TP", "heures": total_tp, "couleur": "#10b981"},
        ]

        # 5. Prévision simple (Exemple : croissance estimée de 8%)
        previsions_annee_suivante = int(total_heures * 1.08)

        return Response({
            "totalHeures": total_heures,
            "totalCM": total_cm,
            "totalTD": total_td,
            "totalTP": total_tp,
            "nbFilieres": nb_filieres,
            "nbEnseignants": nb_enseignants,
            "moyenneParEnseignant": moyenne_par_enseignant,
            "previsionsAnneeSuivante": previsions_annee_suivante,
            "repartitionParFiliere": repartition_par_filiere,
            "repartitionParType": repartition_par_type
        }, status=status.HTTP_200_OK)

class MonEspaceEnseignantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        # 1. Récupérer le profil Enseignant lié à l'utilisateur connecté
        try:
            enseignant = Enseignant.objects.select_related('user').get(user=request.user)
        except Enseignant.DoesNotExist:
            return Response(
                {"error": "Aucun profil enseignant associé à ce compte utilisateur."}, 
                status=status.HTTP_404_NOT_FOUND
            )

        # 2. Calculer les sommes de volumes horaires affectés
        cm = Affectation.objects.filter(enseignant=enseignant, type_seance='CM').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        td = Affectation.objects.filter(enseignant=enseignant, type_seance='TD').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        tp = Affectation.objects.filter(enseignant=enseignant, type_seance='TP').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        total_heures = cm + td + tp

        # 3. Récupérer et regrouper les cours enseignés
        affectations = Affectation.objects.filter(enseignant=enseignant).select_related('cours')
        
        cours_dict = {}
        for aff in affectations:
            c_id = aff.cours.id
            if c_id not in cours_dict:
                # 🌟 CORRECTION ICI : Ajout de 'nom_cours' en priorité absolue
                nom_cours = getattr(aff.cours, 'nom_cours', getattr(aff.cours, 'intitule', getattr(aff.cours, 'nom', 'Cours sans nom')))
                
                cours_dict[c_id] = {
                    "code": getattr(aff.cours, 'code', f"INF{aff.cours.id}"),
                    "intitule": nom_cours,
                    "cm": 0,
                    "td": 0,
                    "tp": 0,
                    "total": 0
                }
            
            # Ajouter les heures selon le type
            type_seance = aff.type_seance.upper()
            if type_seance == 'CM':
                cours_dict[c_id]["cm"] += aff.heures_attribuees
            elif type_seance == 'TD':
                cours_dict[c_id]["td"] += aff.heures_attribuees
            elif type_seance == 'TP':
                cours_dict[c_id]["tp"] += aff.heures_attribuees
                
            cours_dict[c_id]["total"] += aff.heures_attribuees
            
        liste_cours = list(cours_dict.values())

        # 4. Structurer la réponse JSON finale
        data = {
            "id": enseignant.id,
            "nom": f"Prof. {enseignant.user.last_name.upper()} {enseignant.user.first_name}",
            "email": enseignant.user.email,
            "statut": enseignant.grade, 
            "totalHeures": total_heures,
            "maxHeures": enseignant.charge_statutaire,
            "details": {
                "cm": cm,
                "td": td,
                "tp": tp,
                "total": total_heures
            },
            "cours": liste_cours
        }
        
        return Response(data, status=status.HTTP_200_OK)

class MesCoursEnseignantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        try:
            enseignant = Enseignant.objects.get(user=request.user)
        except Enseignant.DoesNotExist:
            return Response(
                {"error": "Profil enseignant introuvable."}, 
                status=status.HTTP_404_NOT_FOUND
            )

        # Récupérer toutes les affectations de cet enseignant
        affectations = Affectation.objects.filter(enseignant=enseignant).select_related('cours')
        
        cours_dict = {}
        for aff in affectations:
            c_id = aff.cours.id
            if c_id not in cours_dict:
                # 🟢 CORRECTION : Accès direct à nom_cours (car il existe réellement)
                nom_cours = aff.cours.nom_cours 
                
                # 🟢 CORRECTION : Accès direct au semestre (votre modèle Cours a un champ 'semestre')
                semestre = aff.cours.semestre 

                cours_dict[c_id] = {
                    "id": c_id,
                    "code": getattr(aff.cours, 'code', f"INF{c_id}"), # Gardez le getattr pour le code s'il est optionnel
                    "intitule": nom_cours, # On utilise le nom réel
                    "cm": 0,
                    "td": 0,
                    "tp": 0,
                    "total": 0,
                    "semestre": semestre # On utilise la valeur réelle
                }
            
            # Agrégation des volumes horaires
            type_seance = aff.type_seance.upper()
            if type_seance == 'CM':
                cours_dict[c_id]["cm"] += aff.heures_attribuees
            elif type_seance == 'TD':
                cours_dict[c_id]["td"] += aff.heures_attribuees
            elif type_seance == 'TP':
                cours_dict[c_id]["tp"] += aff.heures_attribuees
                
            cours_dict[c_id]["total"] += aff.heures_attribuees

        return Response(list(cours_dict.values()), status=status.HTTP_200_OK)
class MonVolumeEnseignantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        try:
            enseignant = Enseignant.objects.get(user=request.user)
        except Enseignant.DoesNotExist:
            return Response({"error": "Profil enseignant introuvable."}, status=status.HTTP_404_NOT_FOUND)

        # Calcul des totaux par catégorie d'enseignement
        cm = Affectation.objects.filter(enseignant=enseignant, type_seance='CM').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        td = Affectation.objects.filter(enseignant=enseignant, type_seance='TD').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        tp = Affectation.objects.filter(enseignant=enseignant, type_seance='TP').aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        
        return Response({
            "cm": cm,
            "td": td,
            "tp": tp,
            "total": cm + td + tp
        }, status=status.HTTP_200_OK)

class StatsComparativesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        # 1. Obtenir l'enseignant connecté
        try:
            enseignant_connecte = Enseignant.objects.get(user=request.user)
        except Enseignant.DoesNotExist:
            return Response({"error": "Profil enseignant introuvable."}, status=status.HTTP_404_NOT_FOUND)

        # 2. Calculer la charge totale de l'enseignant connecté
        ma_charge = Affectation.objects.filter(enseignant=enseignant_connecte).aggregate(
            Sum('heures_attribuees')
        )['heures_attribuees__sum'] or 0

        # 3. Récupérer les statistiques globales du département
        total_heures = Affectation.objects.aggregate(Sum('heures_attribuees'))['heures_attribuees__sum'] or 0
        nb_enseignants = Enseignant.objects.count()
        
        # Éviter la division par zéro si la base de données est vide
        moyenne_par_enseignant = round(total_heures / nb_enseignants) if nb_enseignants > 0 else 0

        return Response({
            "departement": {
                "totalHeures": total_heures,
                "nbEnseignants": nb_enseignants,
                "moyenneParEnseignant": moyenne_par_enseignant
            },
            "maCharge": ma_charge
        }, status=status.HTTP_200_OK)

def get_cached_holidays(year):
    """
    Fonction utilitaire partagée pour lire le fichier JSON des jours fériés.
    """
    json_path = os.path.join(settings.BASE_DIR, 'data', 'holidays.json')
    if os.path.exists(json_path):
        try:
            with open(json_path, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
    
    # Fallback de sécurité si le fichier n'est pas encore généré
    return {
        f"{year}-01-01": "Nouvel An",
        f"{year}-05-01": "Fête du Travail",
        f"{year}-11-06": "Marche Verte",
        f"{year}-11-18": "Fête de l'Indépendance",
    }


class CalendrierEnseignantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        try:
            enseignant = Enseignant.objects.get(user=request.user)
        except Enseignant.DoesNotExist:
            return Response({"error": "Profil introuvable."}, status=status.HTTP_404_NOT_FOUND)

        today = date.today()
        year = int(request.query_params.get('year', today.year))
        month = int(request.query_params.get('month', today.month))

        holidays = get_cached_holidays(year)

        seances = Seance.objects.filter(
            affectation__enseignant=enseignant,
            date_debut_validite__lte=date(year, month, calendar.monthrange(year, month)[1]),
            date_fin_validite__gte=date(year, month, 1)
        ).select_related('affectation__cours__filiere')

        course_events = {}
        num_days = calendar.monthrange(year, month)[1]
        
        # 🟢 Inclus le week-end pour éviter tout KeyError ou anomalie de mapping
        jours_label = {1: "Lundi", 2: "Mardi", 3: "Mercredi", 4: "Jeudi", 5: "Vendredi", 6: "Samedi", 7: "Dimanche"}

        for day in range(1, num_days + 1):
            current_date = date(year, month, day)
            date_str = current_date.strftime("%Y-%m-%d")
            django_weekday = current_date.weekday() + 1 

            for s in seances:
                if s.jour_semaine == django_weekday and s.date_debut_validite <= current_date <= s.date_fin_validite:
                    if date_str in holidays:
                        continue 

                    if date_str not in course_events:
                        course_events[date_str] = []

                    horaire_display = dict(Seance.SLOTS).get(s.creneau, "08:30-10:00")
                    
                    cours_obj = s.affectation.cours
                    nom_cours = "Cours"
                    filiere_nom = ""
                    
                    if cours_obj:
                        nom_cours = getattr(cours_obj, 'nom_cours', getattr(cours_obj, 'nom', getattr(cours_obj, 'intitule', 'Cours')))
                        if getattr(cours_obj, 'filiere', None):
                            filiere_nom = getattr(cours_obj.filiere, 'code', getattr(cours_obj.filiere, 'nom', ''))

                    course_events[date_str].append({
                        "title": nom_cours,
                        "filiere": filiere_nom,  
                        "type": s.affectation.type_seance.upper() if s.affectation and s.affectation.type_seance else "COURS",
                        "salle": s.salle if s.salle else "En ligne", # 🟢 Sécurisé si null en BDD
                        "horaire": horaire_display,
                        "jour_nom": jours_label.get(django_weekday)
                    })

        return Response({"holidays": holidays, "courseEvents": course_events}, status=status.HTTP_200_OK)


# Dans views.py
class CalendrierEtudiantView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        etudiant = request.user.etudiant_profile
        # Récupérer la date de début de semaine depuis les query params
        # Format attendu : YYYY-MM-DD
        start_date_str = request.query_params.get('start_date') 
        
        if not start_date_str:
            return Response({"courseEvents": {}, "holidays": {}})

        start_date = datetime.strptime(start_date_str, '%Y-%m-%d')
        
        # Liste des 5 jours de la semaine (Lundi au Vendredi)
        week_dates = [start_date + timedelta(days=i) for i in range(5)]
        
        courseEvents = {}

        # Pour chaque jour de la semaine, chercher les séances correspondantes
        for date_obj in week_dates:
            day_of_week = date_obj.isoweekday() # 1=Lundi, ..., 5=Vendredi
            date_str = date_obj.strftime('%Y-%m-%d')
            
            # On cherche les séances qui correspondent à ce jour de la semaine
            # ET qui sont dans la période de validité
            seances = Seance.objects.filter(
                affectation__cours__filiere=etudiant.filiere,
                jour_semaine=day_of_week,
                date_debut_validite__lte=date_obj,
                date_fin_validite__gte=date_obj,
                est_annulee=False
            )
            
            for s in seances:
                if date_str not in courseEvents:
                    courseEvents[date_str] = []
                
                courseEvents[date_str].append({
                    "title": s.affectation.cours.nom_cours,
                    "type": s.affectation.type_seance,
                    "horaire": s.get_creneau_display(),
                    "salle": s.salle,
                    "enseignant": s.affectation.enseignant.user.last_name
                })

        return Response({"courseEvents": courseEvents, "holidays": {}})

        
class InscriptionEtudiantView(APIView):
    # Sécurité : Seuls les admins ou les chefs de département connectés peuvent y accéder
    permission_classes = [IsAuthenticated] 

    def post(self, request):
        data = request.data
        
        # Récupération des données du formulaire frontend
        email = data.get('email')
        password = data.get('motDePasse') # Reçu depuis ton formulaire
        first_name = data.get('prenom')
        last_name = data.get('nom')
        cne = data.get('cne')
        nom_filiere = data.get('filiere')
        semestre = data.get('semestre')

        if not email or not password or not first_name or not last_name:
            return Response({"error": "Veuillez remplir tous les champs obligatoires."}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email=email).exists():
            return Response({"error": "Un utilisateur avec cet email existe déjà."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                # 1. Récupération de l'objet Filière réel de la base de données
                filiere_obj, _ = Filiere.objects.get_or_create(nom=nom_filiere)

                # 2. Création de l'utilisateur avec mot de passe haché de manière sécurisée
                # On génère un username par défaut (ex: la partie avant le @ de l'email)
                username = email.split('@')[0]
                user = User.objects.create_user(
                    username=username,
                    email=email,
                    password=password,
                    first_name=first_name,
                    last_name=last_name,
                    role='etudiant' # 🌟 Forcer le rôle à étudiant
                )

                # 3. Création du profil étudiant associé
                Etudiant.objects.create(
                    user=user,
                    filiere=filiere_obj,
                    semestre=semestre
                )

            return Response({"message": "Étudiant inscrit avec succès !"}, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response({"error": f"Erreur lors de l'enregistrement : {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class EtudiantAdminViewSet(ModelViewSet):
    queryset = Etudiant.objects.all().select_related('user', 'filiere')
    serializer_class = EtudiantSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = 'user__id'

    def destroy(self, request, *args, **kwargs):
        """
        Supprime proprement un étudiant et son compte utilisateur lié.
        """
        instance = self.get_object()
        user = instance.user  # On cible le User associé
        
        # Supprimer le User (la cascade OneToOne supprimera le profil Etudiant automatiquement)
        user.delete() 
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['post'], url_path='import')
    def import_excel(self, request):
        """
        Importation en masse d'étudiants via Excel ou CSV avec prise en charge du cycle détaillé.
        """
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({"error": "Aucun fichier n'a été détecté."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if file_obj.name.endswith('.csv'):
                df = pd.read_csv(file_obj)
            else:
                df = pd.read_excel(file_obj)

            df.columns = [str(col).strip().lower() for col in df.columns] # Tout en minuscules pour éviter les soucis de casse
            
            # 🟢 AJOUT : 'cycle_diplome' fait maintenant partie des colonnes requises
            required_columns = ['cne', 'nom', 'prenom', 'email', 'cycle_diplome']
            missing_columns = [col for col in required_columns if col not in df.columns]
            if missing_columns:
                return Response({"error": f"Colonnes manquantes dans le fichier : {', '.join(missing_columns)}"}, status=status.HTTP_400_BAD_REQUEST)

            students_created = 0
            existing_students = []

            with transaction.atomic():
                for index, row in df.iterrows():
                    email = str(row['email']).strip()
                    cne_val = str(row['cne']).strip()
                    nom_val = str(row['nom']).strip().upper()
                    prenom_val = str(row['prenom']).strip().capitalize()
                    
                    # 🟢 Récupération du cycle depuis le Excel
                    cycle_val = str(row['cycle_diplome']).strip()
                    
                    if pd.isna(row['email']) or email == '' or pd.isna(row['cne']) or cne_val == '':
                        continue

                    if User.objects.filter(email=email).exists():
                        existing_students.append(f"- {prenom_val} {nom_val} (CNE: {cne_val})")
                        continue

                    filiere_nom = str(row.get('filiere', 'SDIA')).strip()
                    if pd.isna(row.get('filiere')) or filiere_nom == 'nan':
                        filiere_nom = 'SDIA'

                    semestre_val = str(row.get('semestre', 'S3')).strip()
                    if pd.isna(row.get('semestre')) or semestre_val == 'nan':
                        semestre_val = 'S3'

                    filiere_obj, created = Filiere.objects.get_or_create(nom=filiere_nom)

                    user = User(
                        username=email,
                        email=email,
                        last_name=nom_val,
                        first_name=prenom_val,
                        role='etudiant'
                    )
                    
                    mot_de_passe_genere = f"{cne_val}{cne_val}"
                    user.set_password(mot_de_passe_genere)
                    user.save()

                    # 🟢 Sauvegarde du cycle directement dans le profil Étudiant
                    # Note : Assure-toi que ton modèle Etudiant possède un champ pour stocker cette valeur (ex: type_diplome ou cycle)
                    Etudiant.objects.create(
                        user=user,
                        filiere=filiere_obj,
                        semestre=semestre_val,
                        type_diplome=cycle_val,
                        cne=cne_val # 👈 AJOUTE CETTE LIGNE EXACTEMENT ICI
                    )
                    students_created += 1

            full_message = f"Importation terminée. {students_created} étudiant(s) ajouté(s) avec succès."
            if existing_students:
                doublons_text = "\n".join(existing_students)
                full_message += f"\n\nÉtudiant(s) déjà existant(s) et ignoré(s) :\n{doublons_text}"

            return Response({"message": full_message}, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response({"error": f"Erreur de traitement : {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    # 🔵 NOUVELLE ACTION : ESPACE ÉTUDIANT
    @action(detail=False, methods=['get'], url_path='mon-espace')
    def mon_espace(self, request):
        """
        Récupère les informations du profil de l'étudiant connecté et ses modules associés.
        """
        try:
            etudiant = Etudiant.objects.select_related('user', 'filiere').get(user=request.user)
            
            # Récupérer tous les cours prévus pour sa filière et son semestre actuel
            cours_semestre = Cours.objects.filter(filiere=etudiant.filiere, semestre=etudiant.semestre)
            
            

            liste_modules = []
            for c in cours_semestre:
                liste_modules.append({
        # Remplacez 'code_module' par le champ réel ou utilisez le nom du cours
                    "code": getattr(c, 'nom_cours', f"MOD-{c.id}"), 
                    "intitule": c.nom_cours
            })

            payload = {
                "nom_complet": f"{etudiant.user.first_name} {etudiant.user.last_name}".strip() or etudiant.user.username,
                "email": etudiant.user.email,
                "filiere": etudiant.filiere.nom,
                "semestre": etudiant.semestre,
                "modules": liste_modules,
                "stats": {
                    "total_modules": len(liste_modules),
                    "progres_semestre": 50  # Tu pourras ajuster ou lier ce pourcentage dynamiquement
                }
            }
            return Response(payload, status=status.HTTP_200_OK)

        except Etudiant.DoesNotExist:
            return Response({"error": "Aucun profil étudiant rattaché à ce compte."}, status=status.HTTP_404_NOT_FOUND)

    # 🔵 NOUVELLE ACTION : EMPLOI DU TEMPS
    @action(detail=False, methods=['get'], url_path='emploi-du-temps')
    def emploi_du_temps(self, request):
        
        start_date = request.query_params.get('start')
        end_date = request.query_params.get('end')
        
        # 1. Vérification du profil étudiant
        try:
            etudiant = request.user.etudiant_profile
        except AttributeError:
            return Response({"error": "Profil étudiant non trouvé"}, status=400)

        # 2. Requête filtrée : 
        # On prend les séances de la filière de l'étudiant OU les jours fériés.
        # On utilise .distinct() pour éviter les doublons au niveau SQL.
        seances = Seance.objects.filter(
            models.Q(affectation__cours__filiere=etudiant.filiere) | models.Q(affectation__isnull=True),
            date__range=[start_date, end_date]
        ).distinct().order_by('date', 'creneau')
        
        # 3. Sérialisation des données
        # Le serializer utilisera la logique définie dans SeanceSerializer
        serializer = SeanceSerializer(seances, many=True)
        
        return Response(serializer.data)
class HistoriqueVolumeSerializer(ModelSerializer):
    class Meta:
        model = HistoriqueVolume
        fields = ['annee', 'volume']

class PrevisionViewSet(viewsets.ModelViewSet):
    queryset = HistoriqueVolume.objects.all().order_by('annee')
    serializer_class = HistoriqueVolumeSerializer
    permission_classes = [IsAuthenticated]

    # Action personnalisée pour vider complètement l'historique ou écraser lors de l'import
    @action(detail=False, methods=['delete'], url_path='clear')
    def clear_history(self, request):
        HistoriqueVolume.objects.all().delete()
        return Response({"message": "Historique réinitialisé avec succès."}, status=status.HTTP_200_OK)

    # Permet d'insérer une liste complète (pratique pour l'import CSV du frontend)
    def create(self, request, *args, **kwargs):
        if isinstance(request.data, list):
            # Si le frontend envoie un tableau, on nettoie d'abord et on insère tout en bloc
            HistoriqueVolume.objects.all().delete()
            serializer = self.get_serializer(data=request.data, many=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        # Comportement standard si un seul élément est envoyé
        return super().create(request, *args, **kwargs)

@api_view(['GET'])
@permission_classes([AllowAny])
def get_mon_calendrier(request):
    json_path = os.path.join(settings.BASE_DIR, 'data', 'holidays.json')
    
    if not os.path.exists(json_path):
        return Response({"error": "Fichier holidays.json introuvable. Relancez le scraper."}, status=404)
        
    try:
        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return Response(data)  # 👈 Utilisation de Response au lieu de JsonResponse
    except Exception as e:
        return Response({"error": str(e)}, status=500)


COLOR_TITRE = (20, 119, 171)  # Bleu MyVH #1477AB

class PDFEmploiDuTemps(FPDF):
    def __init__(self, etudiant_data, emploi_data, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.etudiant = etudiant_data
        self.emploi_du_temps = emploi_data

    def header(self):
        # Recherche du logo s'il est dans le répertoire du projet ou statique
        if os.path.exists("logo_umi.png"):
            self.image("logo_umi.png", x=10, y=8, w=25)
        
        self.set_font("Helvetica", "B", 16)
        self.set_text_color(*COLOR_TITRE)
        self.cell(0, 10, "Université Moulay Ismail - Faculté des Sciences de Meknès", new_x='LMARGIN', new_y='NEXT', align="C")
        self.set_font("Helvetica", "B", 14)
        self.cell(0, 10, f"Département d'Informatique - Emploi du temps {self.etudiant['annee_universitaire']}", new_x='LMARGIN', new_y='NEXT', align="C")
        self.ln(8)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(100, 100, 100)
        self.cell(0, 10, f"Page {self.page_no()} - Généré le {datetime.now().strftime('%d/%m/%Y')}", align="C")

    def info_etudiant(self):
        self.set_font("Helvetica", "B", 12)
        self.set_text_color(0, 0, 0)
        self.cell(0, 10, f"Étudiant : {self.etudiant['nom']} (CNE: {self.etudiant['cne']})", new_x='LMARGIN', new_y='NEXT')
        self.cell(0, 10, f"Filière : {self.etudiant['filiere']} - Semestre : {self.etudiant['semestre']}", new_x='LMARGIN', new_y='NEXT')
        self.ln(5)

    def tableau_emploi(self):
        jours_ordre = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]
        
        if not self.emploi_du_temps:
            self.set_font("Helvetica", "I", 12)
            self.cell(0, 10, "Aucun cours programmé pour ce semestre.", align="C")
            return

        # Tri chronologique des horaires
        horaires_set = set(c["horaire"] for c in self.emploi_du_temps)
        horaires_ordre = sorted(horaires_set, key=lambda h: int(h.split('-')[0].split(':')[0])*60 + int(h.split('-')[0].split(':')[1]))
        
        # Matrice d'emploi du temps
        matrix = {j: {} for j in jours_ordre}
        for c in self.emploi_du_temps:
            if c["jour"] in matrix:
                matrix[c["jour"]][c["horaire"]] = c

        col_w_h = 35
        col_w_j = (self.w - 2*self.l_margin - col_w_h) / len(jours_ordre)

        # En-tête du tableau
        self.set_font("Helvetica", "B", 10)
        self.set_fill_color(*COLOR_TITRE)
        self.set_text_color(255, 255, 255)
        self.cell(col_w_h, 10, "Horaire", border=1, align="C", fill=True)
        for j in jours_ordre:
            self.cell(col_w_j, 10, j, border=1, align="C", fill=True)
        self.ln()

        # Lignes du tableau
        self.set_font("Helvetica", "", 9)
        self.set_text_color(0, 0, 0)
        
        for hor in horaires_ordre:
            # Calcul de la hauteur maximale nécessaire pour la ligne
            max_lines = 1
            for j in jours_ordre:
                cours = matrix[j].get(hor)
                if cours:
                    contenu = f"{cours['module']}\n({cours['type']})\n{cours['salle']}\n{cours['prof']}"
                    lines = len(contenu.split('\n'))
                    if lines > max_lines:
                        max_lines = lines
            row_height = max_lines * 5 

            # Cellule Horaire
            self.cell(col_w_h, row_height, hor, border=1, align="C")
            
            # Cellules de cours par jour
            for j in jours_ordre:
                cours = matrix[j].get(hor)
                if cours:
                    contenu = f"{cours['module']}\n({cours['type']})\n{cours['salle']}\n{cours['prof']}"
                    x = self.get_x()
                    y = self.get_y()
                    self.multi_cell(col_w_j, 5, contenu, border=1, align="C")
                    self.set_xy(x + col_w_j, y)
                else:
                    self.cell(col_w_j, row_height, "", border=1)
            self.ln(row_height)
    def generate_pdf_view(request):
    # Récupération des données envoyées par le front
        emploi_data_front = request.data.get('emploi_data') # C'est le scheduleWeek
        etudiant_data = {...} # Récupérez les infos de l'étudiant
        
        # Transformation de la structure "jours -> horaires" vers une liste plate
        formatted_emploi = []
        for jour, horaires in emploi_data_front.items():
            for horaire, details in horaires.items():
                formatted_emploi.append({
                    "jour": jour,
                    "horaire": horaire,
                    "module": details['matiere'],
                    "type": details['type'],
                    "salle": details['salle'],
                    "prof": details['enseignant']
                })
                
        # Appel de votre classe FPDF
        pdf = PDFEmploiDuTemps(etudiant_data, formatted_emploi)
        pdf.add_page()
        pdf.info_etudiant()
        pdf.tableau_emploi()


@api_view(['POST', 'GET'])
@permission_classes([IsAuthenticated])
def generer_emploi_pdf(request):
    user = request.user
    
    # 1. TENTATIVE DE RECUPERATION DES DONNEES REELLES DE TA BASE DJANGO
    try:
        # On extrait le profil lié à l'utilisateur connecté
        etudiant_profil = user.etudiant_profile  # Ajuste le nom du realtionship au besoin
        filiere_nom = etudiant_profil.filiere.nom if etudiant_profil.filiere else "SDIA"
        semestre_nom = etudiant_profil.semestre if etudiant_profil.semestre else "S3"
        
        etudiant = {
            "nom": f"{user.first_name} {user.last_name}" if user.first_name else user.username,
            "cne": getattr(etudiant_profil, 'cne', 'Non renseigné'),
            "filiere": filiere_nom,
            "semestre": semestre_nom,
            "annee_universitaire": "2025-2026"
        }
        
        # Récupération des cours affectés à sa filière et son semestre depuis tes modèles Django
        # Exemple fictif :
        # seances = Seance.objects.filter(filiere=etudiant_profil.filiere, semestre=semestre_nom)
        # emploi_du_temps = [{"jour": s.jour, "horaire": f"{s.debut}-{s.fin}", ...} for s in seances]
        
        # Données Mock Fallback au cas où tes modèles ne sont pas encore totalement peuplés
        emploi_du_temps = [
            {"jour": "Lundi", "horaire": "08:30-10:00", "module": "Algorithmique", "type": "CM", "salle": "Amphi A", "prof": "Prof. JALIL"},
            {"jour": "Lundi", "horaire": "10:15-11:45", "module": "Bases de données", "type": "TD", "salle": "Salle 12", "prof": "Mme. ZEROUAL"},
            {"jour": "Mardi", "horaire": "12:00-13:30", "module": "Web sémantique", "type": "TP", "salle": "Labo 3", "prof": "Dr. BENANI"},
            {"jour": "Mercredi", "horaire": "08:30-10:00", "module": "Algorithmique", "type": "CM", "salle": "Amphi A", "prof": "Prof. JALIL"},
            {"jour": "Jeudi", "horaire": "10:15-11:45", "module": "Bases de données", "type": "TD", "salle": "Salle 12", "prof": "Mme. ZEROUAL"},
            {"jour": "Jeudi", "horaire": "15:45-17:15", "module": "Web sémantique", "type": "TP", "salle": "Labo 3", "prof": "Dr. BENANI"},
        ]
    except Exception:
        # Données de secours globales (tes variables de test) si la structure de table défaillit
        etudiant = {
            "nom": "Ali Etudiant",
            "cne": "M1345678",
            "filiere": "SDIA",
            "semestre": "S3",
            "annee_universitaire": "2025-2026"
        }
        emploi_du_temps = [
            {"jour": "Lundi", "horaire": "08:30-10:00", "module": "Algorithmique", "type": "CM", "salle": "Amphi A", "prof": "Prof. JALIL"},
            {"jour": "Lundi", "horaire": "10:15-11:45", "module": "Bases de données", "type": "TD", "salle": "Salle 12", "prof": "Mme. ZEROUAL"},
            {"jour": "Mardi", "horaire": "12:00-13:30", "module": "Web sémantique", "type": "TP", "salle": "Labo 3", "prof": "Dr. BENANI"},
            {"jour": "Mercredi", "horaire": "08:30-10:00", "module": "Algorithmique", "type": "CM", "salle": "Amphi A", "prof": "Prof. JALIL"},
            {"jour": "Jeudi", "horaire": "10:15-11:45", "module": "Bases de données", "type": "TD", "salle": "Salle 12", "prof": "Mme. ZEROUAL"},
            {"jour": "Jeudi", "horaire": "15:45-17:15", "module": "Web sémantique", "type": "TP", "salle": "Labo 3", "prof": "Dr. BENANI"},
        ]

    # 2. GENERATION DU PDF VIA FPDF2 EN MEMOIRE BUFFER
    pdf = PDFEmploiDuTemps(etudiant_data=etudiant, emploi_data=emploi_du_temps, orientation='L', unit='mm', format='A4')
    pdf.add_page()
    pdf.info_etudiant()
    pdf.tableau_emploi()
    
    # Récupération des octets bruts du PDF
    pdf_bytes = pdf.output(dest='S') 

    filename = f"emploi_{etudiant['filiere']}_{etudiant['semestre']}.pdf"
    
    response = HttpResponse(pdf_bytes, content_type='application/pdf')
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    return response

class SalleViewSet(viewsets.ModelViewSet):
    queryset = Salle.objects.all()
    serializer_class = SalleSerializer


class StatistiquesVolumeHoraire(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        # On prend les 4 premiers caractères ("2026") et on les transforme en entier
        data = Affectation.objects.annotate(
            annee_debut=Cast(Substr('annee_universitaire', 1, 4), output_field=models.IntegerField())
        ).values('annee_debut') \
         .annotate(volume=Sum('heures_attribuees')) \
         .order_by('annee_debut')
        
        # Formatage pour le frontend
        formatted_data = [
            {'annee': item['annee_debut'], 'volume': item['volume']} 
            for item in data
        ]
        return Response(formatted_data)