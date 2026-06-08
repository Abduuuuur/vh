# core/management/commands/generer_planning.py
from django.core.management.base import BaseCommand
from core.services import generer_emploi_du_temps_global

class Command(BaseCommand):
    help = "Exécute l'algorithme d'optimisation et de génération du planning MyVH sous contraintes"

    def handle(self, *args, **options):
        self.stdout.write(self.style.WARNING("Lancement du moteur de planification MyVH..."))
        
        # Appel de notre service d'architecture
        resultats = generer_emploi_du_temps_global()
        
        self.stdout.write(
            self.style.SUCCESS(
                f"Opération terminée avec succès !\n"
                f"-> Séances planifiées : {resultats['succes']}\n"
                f"-> Conflits non résolus : {resultats['echecs']}"
            )
        )