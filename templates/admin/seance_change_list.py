{% extends "admin/change_list.html" %}
{% block object-tools-items %}
    {{ block.super }}
    <li>
        <a href="calculer-planning/" class="addlink" style="background-color: #f7941e; color: white; font-weight: bold; border-radius: 8px; padding: 10px 15px;">
            🚀 Lancer l'Algorithme de Planning
        </a>
    </li>
{% endblock %}