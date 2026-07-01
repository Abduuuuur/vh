from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    CustomTokenObtainPairView, ListeTousLesCoursView, 
    CalendrierEnseignantView, StatsComparativesView, MonVolumeEnseignantView, 
    MesCoursEnseignantView, FiliereViewSet, DashboardStatsView, 
    CoursViewSet, EnseignantViewSet, ModuleViewSet, 
    AffectationViewSet, EtudiantAdminViewSet,StatistiquesVolumeHoraire, InscriptionEtudiantView, PrevisionViewSet, CalendrierEtudiantView, SalleViewSet
)

# Initialize the automatic router
router = DefaultRouter()
router.register(r'filieres', FiliereViewSet, basename='filiere')
router.register(r'cours', CoursViewSet, basename='cours')
router.register(r'enseignants', EnseignantViewSet, basename='enseignant')
router.register(r'modules', ModuleViewSet, basename='module')
router.register(r'affectations', AffectationViewSet, basename='affectation')
router.register(r'etudiants', EtudiantAdminViewSet, basename='etudiants')
router.register(r'previsions-historique', PrevisionViewSet, basename='previsions-historique')
router.register(r'salles', SalleViewSet)

urlpatterns = [
    # 1. Auth endpoints
    path('login/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    
    # 2. Routes statiques spécifiques
    path('etudiants/inscrire/', InscriptionEtudiantView.as_view(), name='inscrire_etudiant'),
    path('stats/', DashboardStatsView.as_view(), name='dashboard-stats'),
    path('stats-comparatives/', StatsComparativesView.as_view(), name='stats-comparatives'),
    
    # Endpoints Enseignants
    path('mon-espace/', EnseignantViewSet.as_view({'get': 'mon_espace'}), name='mon-espace-enseignant'),
    path('mes-cours/', MesCoursEnseignantView.as_view(), name='mes-cours-enseignant'),
    path('mon-volume/', MonVolumeEnseignantView.as_view(), name='mon-volume-enseignant'),
    path('tous-les-modules/', ListeTousLesCoursView.as_view(), name='liste-tous-les-modules'),
    
    # ✨ LA CORRECTION ICI : L'URL appelée par ton fetch React charge maintenant la bonne vue complexe !
    path('mon-calendrier/', CalendrierEnseignantView.as_view(), name='mon-calendrier-enseignant'),
    path('calendrier-etudiant/', CalendrierEtudiantView.as_view(), name='calendrier-etudiant'),

    # Endpoints Frontend Étudiant
    path('etudiant/mon-espace/', EtudiantAdminViewSet.as_view({'get': 'mon_espace'}), name='etudiant-espace'),
    path('etudiant/emploi-du-temps/', EtudiantAdminViewSet.as_view({'get': 'emploi_du_temps'}), name='etudiant-emploi-du-temps'),
    path('stats/volume/', StatistiquesVolumeHoraire.as_view(), name='stats-volume'),
    # 3. Inclusion du routeur
    path('', include(router.urls)),
]