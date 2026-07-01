from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, Enseignant, Filiere, Cours, Local, Affectation, Module, Etudiant, Seance, Salle
from django.core.exceptions import ValidationError



class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    # Dynamically change the authentication field label to look for 'email'
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field] = serializers.EmailField()

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['role'] = user.role
        return token

    def validate(self, attrs):
        # Authenticates using email and password behind the scenes
        data = super().validate(attrs)

        # Include metadata in the JSON response for your React application
        data['user_id'] = self.user.id
        data['email'] = self.user.email
        data['first_name'] = self.user.first_name
        data['last_name'] = self.user.last_name
        data['role'] = self.user.role

        # Profil Enseignant existant
        if self.user.role == 'enseignant' and hasattr(self.user, 'enseignant_profile'):
            data['enseignant_profile_id'] = self.user.enseignant_profile.id

        # 🟢 AJOUT : Hydratation des données pour le rôle Étudiant
        elif self.user.role == 'etudiant':
            try:
                # Récupère le profil étudiant lié à l'utilisateur connecté
                profil_etudiant = Etudiant.objects.select_related('filiere').get(user=self.user)
                data['filiere'] = profil_etudiant.filiere.nom if profil_etudiant.filiere else None
                data['semestre'] = profil_etudiant.semestre
                data['cne'] = getattr(profil_etudiant, 'cne', None)  # Renvoie le CNE si le champ existe
                data['typeDiplome'] = "Licence d'Excellence"
            except Etudiant.DoesNotExist:
                # Sécurité si le compte User existe mais qu'aucun profil étudiant n'est encore lié
                data['filiere'] = None
                data['semestre'] = None
                data['cne'] = None
                data['typeDiplome'] = None

        return data

class CoursSerializer(serializers.ModelSerializer):
    volume_horaire_total = serializers.ReadOnlyField()
    nom_filiere = serializers.CharField(source='filiere.nom', read_only=True)

    class Meta:
        model = Cours
        fields = ['id', 'nom_cours', 'semestre', 'heures_cm', 'heures_td', 'heures_tp', 'volume_horaire_total', 'filiere', 'nom_filiere']


class UserShortSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'email', 'role']

class EnseignantSerializer(serializers.ModelSerializer):
    user = UserShortSerializer(read_only=True)
    heures_attribuees = serializers.SerializerMethodField()

    class Meta:
        model = Enseignant
        fields = ['id', 'user', 'grade', 'charge_statutaire', 'heures_attribuees']

    def get_heures_attribuees(self, obj):
        # On fait la somme des 'heures_attribuees' de toutes les affectations liées à cet enseignant
        from django.db.models import Sum
        total = obj.affectations.aggregate(total=Sum('heures_attribuees'))['total']
        return total if total is not None else 0

    

# Serializer for academic branches
class FiliereSerializer(serializers.ModelSerializer):
    # 'cours' est le related_name dans le modèle Cours
    cours = CoursSerializer(many=True, read_only=True)
    responsable = EnseignantSerializer(read_only=True)
    responsable_id = serializers.PrimaryKeyRelatedField(
        queryset=Enseignant.objects.all(), source='responsable', write_only=True
    )

    class Meta:
        model = Filiere
        fields = ['id', 'nom', 'code', 'cycle', 'responsable', 'responsable_id', 'cours']
class ModuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Module
        fields = ['id', 'code', 'nom']

class AffectationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Affectation
        fields = ['id', 'enseignant', 'cours', 'type_seance', 'heures_attribuees', 'annee_universitaire']


class EtudiantSerializer(serializers.ModelSerializer):
    # Récupération des informations depuis le modèle User lié
    id = serializers.IntegerField(source='user.id', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    nom = serializers.CharField(source='user.last_name', read_only=True)
    prenom = serializers.CharField(source='user.first_name', read_only=True)
    
    # 🟢 SOLUTION : On remplace 'filiere.code' par 'filiere.nom'
    filiere = serializers.CharField(source='filiere.nom', read_only=True) 
    typeDiplome = serializers.CharField(source='type_diplome', read_only=True)

    class Meta:
        model = Etudiant
        # Les champs que ton tableau React (Etudiants.jsx) va lire
        fields = ['id', 'cne', 'nom', 'prenom', 'email', 'filiere', 'semestre', 'typeDiplome']

    def create(self, validated_data):
        user_data = validated_data.pop('user')
        filiere_data = validated_data.pop('filiere')
        
        user_data['role'] = 'etudiant'
        user_data['username'] = user_data['email']
        password = user_data.pop('password', 'PassStudent123')
        
        user = User.objects.create(**user_data)
        user.set_password(password)
        user.save()
        
        # 🟢 Synchronisation ici aussi pour la création manuelle (recherche par nom)
        from .models import Filiere
        filiere_obj, _ = Filiere.objects.get_or_create(nom=filiere_data['nom'])
        
        etudiant = Etudiant.objects.create(user=user, filiere=filiere_obj, **validated_data)
        return etudiant

    def update(self, instance, validated_data):
        # 1. Mise à jour manuelle des données User (si présentes dans la requête)
        # On accède aux données via le dictionnaire 'initial_data' du serializer
        user_data = self.initial_data
        if 'email' in user_data:
            instance.user.email = user_data['email']
        if 'nom' in user_data:
            instance.user.last_name = user_data['nom']
        if 'prenom' in user_data:
            instance.user.first_name = user_data['prenom']
        instance.user.save()

        # 2. Mise à jour de la Filiere (si présente)
        if 'filiere' in user_data:
            from .models import Filiere
            filiere_obj, _ = Filiere.objects.get_or_create(nom=user_data['filiere'])
            instance.filiere = filiere_obj
            instance.save()

        # 3. Mise à jour automatique des champs restants (cne, semestre, etc.)
        return super().update(instance, validated_data)


class SeanceSerializer(serializers.ModelSerializer):
    # On récupère les données via la relation ForeignKey 'affectation'
    # allow_null=True est CRUCIAL pour les jours fériés où affectation est None
    matiere = serializers.CharField(source='affectation.cours.nom_cours', allow_null=True)
    type = serializers.CharField(source='affectation.type_seance', allow_null=True)
    prof = serializers.CharField(source='affectation.enseignant.user.get_full_name', allow_null=True)
    
    # On renvoie le jour et l'horaire pour que le Front-end puisse les placer
    jour = serializers.SerializerMethodField()
    horaire = serializers.CharField(source='get_creneau_display')

    class Meta:
        model = Seance
        fields = ['jour', 'horaire', 'matiere', 'type', 'salle', 'prof']

    def get_jour(self, obj):
        # Renvoie le nom du jour en anglais pour correspondre à ton 'mappingJours' dans React
        return obj.get_jour_semaine_display()

class SalleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Salle
        fields = '__all__'

def validate_email(value):
    if not value.endswith('@edu.umi.ma'):
        raise ValidationError("Email invalide. Doit finir par @edu.umi.ma")