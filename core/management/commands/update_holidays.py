# votre_app/management/commands/update_holidays.py
import os
import json
import re
from datetime import datetime
import pandas as pd
from django.core.management.base import BaseCommand
from django.conf import settings
from hijri_converter import Hijri

class Command(BaseCommand):
    help = "Script d'exportation TOTAL et absolu de toutes les fêtes sans exception."

    def handle(self, *args, **options):
        url = "https://www.mmsp.gov.ma/fr/nos-metiers/horaires-de-travail-et-jours-f%C3%A9ri%C3%A9s"
        self.stdout.write("Extraction totale et brute de toutes les données du site...")

        holidays_data = {}
        current_year = datetime.now().year  # 2026

        # Liste de correspondances très large pour attraper n'importe quelle variante textuelle
        months_gregorian = {
            "janvier": "01", "janv": "01",
            "février": "02", "fevrier": "02", "févr": "02",
            "mars": "03",
            "avril": "04", "avr": "04",
            "mai": "05",
            "juin": "06",
            "juillet": "07", "juil": "07",
            "août": "08", "aout": "08",
            "septembre": "09", "sept": "09",
            "octobre": "10", "oct": "10",
            "novembre": "11", "nov": "11",
            "décembre": "12", "decembre": "12", "déc": "12"
        }

        months_hijri = {
            "moharram": 1, "mouharram": 1,
            "rabii al awal": 3, "rabii 1": 3, "rabia i": 3, "rabia 1": 3, "rabiaâ i": 3,
            "rabii athani": 4, "rabii 2": 4, "rabia ii": 4, "rabia 2": 4,
            "joumada i": 5, "joumada 1": 5,
            "joumada ii": 6, "joumada 2": 6,
            "rajab": 7,
            "chaabane": 8,
            "ramadan": 9,
            "chawal": 10, "chouwal": 10, "choual": 10,
            "dou al qiada": 11, "dhou l-qi": 11, "kaada": 11,
            "dou al hijja": 12, "dhou l-hijja": 12, "hijja": 12
        }

        try:
            tables = pd.read_html(url)
            
            for df in tables:
                for index, row in df.iterrows():
                    try:
                        # On fusionne TOUTES les colonnes de la ligne en un seul bloc de texte brut
                        ligne_complete_texte = " ".join([str(val).lower().strip() for val in row.values if pd.notna(val)])
                        
                        # Nom de la fête (généralement la première colonne)
                        fete_nom = str(row.iloc[0]).strip()
                        
                        # Sécurité élémentaire pour sauter les lignes d'en-tête vides
                        if "désignation" in ligne_complete_texte or "jours fériés" in fete_nom.lower() or len(fete_nom) < 3:
                            continue

                        # Nettoyage global immédiat des expressions piégeuses
                        ligne_complete_texte = ligne_complete_texte.replace("1er", "1").replace("premier", "1")

                        # On extrait absolument TOUS les nombres présents dans la ligne
                        tous_les_nombres = [int(n) for n in re.findall(r'\d+', ligne_complete_texte)]
                        if not tous_les_nombres:
                            continue
                        
                        # Le premier nombre de la ligne est systématiquement considéré comme le Jour J
                        jour_base = tous_les_nombres[0]

                        # Détection du nombre de jours accordés (colonne 3 ou chercher s'il y a un autre chiffre comme '2')
                        nb_jours = 1
                        if len(tous_les_nombres) > 1:
                            # Si le dernier chiffre de la ligne est un 2 ou un 1 isolé (durée de la fête)
                            if tous_les_nombres[-1] in [1, 2, 3]:
                                nb_jours = tous_les_nombres[-1]

                        # --- DETECTER ET CONVERTIR SI C'EST DE L'HÉGIRE ---
                        matched_hijri = False
                        for mois_nom, mois_index in months_hijri.items():
                            if mois_nom in ligne_complete_texte:
                                matched_hijri = True
                                base_hijri_year = current_year - 579
                                
                                # On boucle selon la durée de la fête pour générer tous les jours d'absence
                                for offset in range(nb_jours):
                                    try:
                                        greg_date = Hijri(base_hijri_year, mois_index, jour_base + offset).to_gregorian()
                                        if greg_date.year < current_year:
                                            greg_date = Hijri(base_hijri_year + 1, mois_index, jour_base + offset).to_gregorian()
                                        
                                        label = fete_nom if offset == 0 else f"{fete_nom} (2ème Jour)"
                                        holidays_data[greg_date.isoformat()] = label
                                    except Exception:
                                        try:
                                            greg_date = Hijri(base_hijri_year + 1, mois_index, jour_base + offset).to_gregorian()
                                            label = fete_nom if offset == 0 else f"{fete_nom} (2ème Jour)"
                                            holidays_data[greg_date.isoformat()] = label
                                        except Exception:
                                            pass
                                break

                        # --- DETECTER ET ENREGISTRER SI C'EST GRÉGORIEN (Ex: Fête du travail, 1 mai) ---
                        if not matched_hijri:
                            for mois_nom, mois_code in months_gregorian.items():
                                if mois_nom in ligne_complete_texte:
                                    date_cle = f"{current_year}-{mois_code}-{str(jour_base).zfill(2)}"
                                    holidays_data[date_cle] = fete_nom
                                    break

                    except Exception:
                        continue

            # Sauvegarde forcée dans le fichier JSON
            data_dir = os.path.join(settings.BASE_DIR, 'data')
            os.makedirs(data_dir, exist_ok=True)
            json_path = os.path.join(data_dir, 'holidays.json')

            with open(json_path, 'w', encoding='utf-8') as f:
                json.dump(holidays_data, f, ensure_ascii=False, indent=4)

            self.stdout.write(self.style.SUCCESS(f"🚀 EXPORTATION RÉUSSIE ! {len(holidays_data)} dates capturées pour 2026."))

        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Erreur fatale : {str(e)}"))