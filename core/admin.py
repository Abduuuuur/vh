from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin
from .models import User, Enseignant, Filiere, Cours, Local, Affectation, Seance
from django.http import HttpResponseRedirect
from django.urls import path
from .services import generer_emploi_du_temps_global

# Configure custom User Admin layout
class CustomUserAdmin(UserAdmin):
    model = User
    fieldsets = UserAdmin.fieldsets + (
        ('Role Configuration', {'fields': ('role',)}),
    )
    list_display = ['username', 'email', 'first_name', 'last_name', 'role', 'is_staff']
    list_filter = ['role', 'is_staff']

@admin.register(Seance)
class SeanceAdmin(admin.ModelAdmin):
    # Configuration de l'affichage de la table des séances
    list_display = ('get_cours', 'get_enseignant', 'get_jour', 'get_creneau', 'salle')
    list_filter = ('jour_semaine', 'creneau', 'salle')
    change_list_template = "admin/seance_change_list.html"

    def get_cours(self, obj):
        return obj.affectation.cours.nom_cours
    get_cours.short_description = 'Cours'

    def get_enseignant(self, obj):
        return f"{obj.affectation.enseignant.user.first_name} {obj.affectation.enseignant.user.last_name}"
    get_enseignant.short_description = 'Enseignant'

    def get_jour(self, obj):
        return obj.get_jour_semaine_display()
    get_jour.short_description = 'Jour'

    def get_creneau(self, obj):
        return obj.get_creneau_display()
    get_creneau.short_description = 'Créneau Horaire'

    # 1. Injection de la route personnalisée du bouton
    def get_urls(self):
        urls = super().get_urls()
        custom_urls = [
            path('calculer-planning/', self.admin_site.admin_view(self.calculer_planning_view), name='calculer-planning-action'),
        ]
        return custom_urls + urls

    # 2. Action exécutée au clic sur le bouton
    def calculer_planning_view(self, request):
        try:
            resultats = generer_emploi_du_temps_global()
            self.message_user(
                request, 
                f"L'algorithme MyVH a reconstruit le planning : {resultats['succes']} séances créées, {resultats['echecs']} conflits.",
                messages.SUCCESS
            )
        except Exception as e:
            self.message_user(request, f"Erreur lors de l'exécution : {str(e)}", messages.ERROR)
            
        return HttpResponseRedirect("../")

# Register everything to the admin panel
admin.site.register(User, CustomUserAdmin)
admin.site.register(Enseignant)
admin.site.register(Filiere)
admin.site.register(Cours)
admin.site.register(Local)
admin.site.register(Affectation)