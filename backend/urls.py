"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from core.views import get_mon_calendrier, generer_emploi_pdf

urlpatterns = [
    # 1. Routes globales prioritaires (Aucun conflit avec les routeurs DRF)
    path('api/etudiant/emploi-pdf/', generer_emploi_pdf, name='etudiant-emploi-pdf-global'),
    path('api/vacances-json/', get_mon_calendrier, name='vacances-json'),

    # 2. Administration
    path('admin/', admin.site.urls),
    
    # 3. Inclusion de ton application core (Tout commencera par /api/)
    path('api/', include('core.urls')),
]
