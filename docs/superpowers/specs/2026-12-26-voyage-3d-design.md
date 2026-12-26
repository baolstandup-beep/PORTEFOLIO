# Conception : portfolio CABD en 3D

**Pourquoi.** Un client vient juger des réalisations : elles deviennent de vrais objets au lieu de photos plates.
Direction approuvée le 26/12/2026 (« Vos créations en 3D »).

**Objectifs.** Un studio sombre, traversé au défilement, avec un arrêt par projet ; puis toute la page actuelle
(textes, portrait, 50 réalisations, témoignages, formulaire WhatsApp) en style sombre.
**Hors objectifs.** Pas de film généré, pas de crédits, pas de nouvelle bibliothèque, pas de mise en ligne.
**À éviter.** Visuel inventé présenté comme un travail du client, défilement bloqué, texte illisible, page vide sans WebGL.

**Approches.** (1) Temps réel avec les vrais visuels redressés, 0 crédit : choisie. (2) Film Higgsfield d'un logo en
verre, 180 à 270 crédits : écartée, les réalisations passaient au second plan.

**Voyage, 6 chapitres.** 0 lettres CABD qui s'écartent · 1 sachet KhelCom qui pivote · 2 cartes NGS · 3 brochure
SETRANS qui s'ouvre · 4 affiche Barcelone en abribus · 5 galerie de réalisations.
Le sachet pivote sans montrer son dos : la face arrière n'existe pas dans les fichiers.

**Style.** Noir, blanc, bordeaux en seul accent. Archivo et Manrope ; Caveat seulement dans la signature du logo.
**Secours.** Sans WebGL, sans JavaScript, en mouvement réduit ou en économie de données : chaque chapitre montre sa photo.
**Contraintes.** CSP `'self'` (aucun style en ligne dans le HTML), build sans dépendance, mobile 390 px sans débordement,
contraste ≥ 4,5:1, rendu arrêté quand le voyage n'est plus à l'écran.
