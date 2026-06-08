from django.db import models
from django.contrib.auth.models import AbstractUser

# 1. Custom User Model to handle roles (Admin, Chef de Département, Enseignant)
class User(AbstractUser):
    ROLE_CHOICES = (
        ('admin', 'Administrateur'),
        ('chef', 'Chef de Département'),
        ('enseignant', 'Enseignant'),
        ('etudiant', 'Étudiant'), # Ajout du rôle étudiant
    )
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='etudiant')

    cne = models.CharField(max_length=20, unique=True, null=True, blank=True)
    typeDiplome = models.CharField(max_length=20, null=True, blank=True)
    filiere = models.CharField(max_length=50, null=True, blank=True)
    semestre = models.CharField(max_length=10, null=True, blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.get_role_display()})"


# 2. Enseignant Profile Table (Extends User with operational tracking)
class Enseignant(models.Model):
    GRADE_CHOICES = (
        ('PES', 'Professeur de l\'Enseignement Supérieur'),
        ('PH', 'Professeur Habilité'),
        ('PA', 'Professeur Assistant'),
    )
    STATUT_CHOICES = (
        ('permanent', 'Permanent'),
        ('vacataire', 'Vacataire'),
    )
    
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='enseignant_profile')
    grade = models.CharField(max_length=10, choices=GRADE_CHOICES)
    statut = models.CharField(max_length=15, choices=STATUT_CHOICES)
    charge_statutaire = models.PositiveIntegerField(default=240, help_text="Volume horaire annuel obligatoire")

    def __str__(self):
        return f"Pr. {self.user.last_name}"


# 3. Filière Table (e.g., Licence SDIA, Master)
class Filiere(models.Model):
    nom = models.CharField(max_length=100)
    code = models.CharField(max_length=20, unique=True, null=True, blank=True)
    cycle = models.CharField(max_length=50, null=True, blank=True)
    responsable = models.ForeignKey('Enseignant', on_delete=models.SET_NULL, null=True, blank=True)
    
    def __str__(self):
        return self.nom

# 4. Cours / Module Table
class Cours(models.Model):
    SEMESTRE_CHOICES = [(f'S{i}', f'Semestre {i}') for i in range(1, 7)] # S1 to S6
    
    filiere = models.ForeignKey(Filiere, on_delete=models.CASCADE, related_name='cours')
    nom_cours = models.CharField(max_length=150)
    semestre = models.CharField(max_length=2, choices=SEMESTRE_CHOICES)
    
    # Predefined reference volume required for the course
    heures_cm = models.PositiveIntegerField(default=0, help_text="Heures de Cours Magistral")
    heures_td = models.PositiveIntegerField(default=0, help_text="Heures de Travaux Dirigés")
    heures_tp = models.PositiveIntegerField(default=0, help_text="Heures de Travaux Pratiques")

    @property
    def volume_horaire_total(self):
        return self.heures_cm + self.heures_td + self.heures_tp

    def __str__(self):
        return f"{self.nom_cours} ({self.filiere.nom} - {self.semestre})"


# 5. Local Table (Classrooms/Labs)
class Local(models.Model):
    TYPE_LOCAL_CHOICES = (
        ('amphi', 'Amphithéâtre'),
        ('salle_td', 'Salle de TD'),
        ('labo_tp', 'Laboratoire de TP'),
    )
    nom_local = models.CharField(max_length=50, unique=True)
    type_local = models.CharField(max_length=15, choices=TYPE_LOCAL_CHOICES)
    capacite = models.PositiveIntegerField()

    def __str__(self):
        return self.nom_local


# 6. Affectation / Répartition Table (The core relational tracking table)
class Affectation(models.Model):
    TYPE_SEANCE_CHOICES = (
        ('CM', 'Cours Magistral'),
        ('TD', 'Travaux Dirigés'),
        ('TP', 'Travaux Pratiques'),
    )
    
    enseignant = models.ForeignKey(Enseignant, on_delete=models.CASCADE, related_name='affectations')
    cours = models.ForeignKey(Cours, on_delete=models.CASCADE, related_name='affectations')
    local = models.ForeignKey(Local, on_delete=models.SET_NULL, null=True, blank=True)
    type_seance = models.CharField(max_length=2, choices=TYPE_SEANCE_CHOICES)
    heures_attribuees = models.PositiveIntegerField(help_text="Nombre d'heures affectées pour ce type")
    annee_universitaire = models.CharField(max_length=9, default="2026-2027") # Academic year tracking

    def __str__(self):
        return f"{self.enseignant} -> {self.cours.nom_cours} ({self.type_seance})"

class Module(models.Model):
    code = models.CharField(max_length=20, unique=True) # ex: "INF101"
    nom = models.CharField(max_length=100)              # ex: "Algorithmique"

    def __str__(self):
        return f"[{self.code}] {self.nom}"

class Seance(models.Model):
    DAYS_OF_WEEK = [
        (1, 'Lundi'),
        (2, 'Mardi'),
        (3, 'Mercredi'),
        (4, 'Jeudi'),
        (5, 'Vendredi'),
        (6, 'Samedi'),
    ]
    
    SLOTS = [
        ('M1', '08:30 - 10:00'),
        ('M2', '10:15 - 11:45'),
        ('A1', '14:00 - 15:30'),
        ('A2', '15:45 - 17:15'),
    ]

    affectation = models.ForeignKey(
        'Affectation', 
        on_delete=models.CASCADE, 
        related_name='seances',
        null=True, 
        blank=True
    )    
    jour_semaine = models.IntegerField(choices=DAYS_OF_WEEK)
    creneau = models.CharField(max_length=2, choices=SLOTS)
    salle = models.CharField(max_length=50) # Idéalement une ForeignKey vers un modèle Salle
    date_debut_validite = models.DateField(help_text="Début du semestre")
    date_fin_validite = models.DateField(help_text="Fin du semestre")
    date = models.DateField(null=True, blank=True) # La date réelle du cours (ex: 2026-03-02)
    est_annulee = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.affectation.cours.intitule} - {self.get_jour_semaine_display()} {self.creneau}"


class Etudiant(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='etudiant_profile')
    filiere = models.ForeignKey('Filiere', on_delete=models.CASCADE, related_name='etudiants')
    
    # 🟢 CHANGED: Augmentation à 10 pour accepter les formats Master comme 'M1-S1'
    semestre = models.CharField(max_length=10, default='S1') 
    cne = models.CharField(max_length=20, unique=True, null=True, blank=True)
    
    # 🟢 AJOUT : Stocke le type précis (ex: "Licence d'excellence", "Master fondamental")
    type_diplome = models.CharField(max_length=100, null=True, blank=True)

    def __str__(self):
        return f"Étudiant: {self.user.last_name} {self.user.first_name} ({self.filiere.nom} - {self.type_diplome})"


class HistoriqueVolume(models.Model):
    annee = models.PositiveIntegerField(unique=True, help_text="Année universitaire (ex: 2024)")
    volume = models.PositiveIntegerField(help_text="Volume horaire global annuel affecté")

    class Meta:
        ordering = ['annee']

    def __str__(self):
        return f"Année {self.annee} : {self.volume} heures"

class JourFerie(models.Model):
    date = models.DateField(unique=True)
    nom = models.CharField(max_length=100)

    def __str__(self):
        return f"{self.nom} ({self.date})"

class Salle(models.Model):
    code = models.CharField(max_length=20, unique=True)
    nom = models.CharField(max_length=100)
    capacite = models.IntegerField()
    type = models.CharField(max_length=50) # Ex: Amphi, TD, TP
    batiment = models.CharField(max_length=50, blank=True, null=True)

    def __str__(self):
        return self.nom