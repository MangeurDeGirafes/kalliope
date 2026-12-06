# Tirage des paniers de Pâques — mise en ligne (15 minutes, gratuit)

Deux pages, une seule feuille Google :

| Page | Pour qui | Adresse |
|---|---|---|
| **Formulaire de vente** | Parents / athlètes | `https://script.google.com/macros/s/…/exec` |
| **Tableau de bord** | Gérant·e (protégé par code) | la même adresse + `?page=gerant` |

Chaque vente s'ajoute automatiquement dans la feuille Google de la gérante, avec des
numéros de billet attribués automatiquement (plus de billets papier). Personne n'a besoin
de compte Google pour remplir le formulaire.

---

## 1. Créer la feuille (à faire par la gérante, avec son compte Google)

1. Aller sur <https://sheets.new> → nommer la feuille « Paniers de Pâques 2027 ».
2. Menu **Extensions → Apps Script**.
3. Dans l'éditeur qui s'ouvre :
   - Remplacer tout le contenu de `Code.gs` par le contenu du fichier **Code.gs**.
   - Cliquer **＋ → HTML**, nommer le fichier `Client` (sans .html), coller **Client.html**.
   - Cliquer **＋ → HTML**, nommer le fichier `Gerant`, coller **Gerant.html**.
   - Cliquer 💾 (Enregistrer).
4. En haut, choisir la fonction **setup** puis **Exécuter**. Google demande des autorisations :
   *Examiner les autorisations → choisir son compte → Paramètres avancés → Accéder au projet
   (non sécurisé) → Autoriser*. (C'est normal : c'est votre propre script.)
   → Les onglets **Ventes**, **Athlètes** et **Config** apparaissent dans la feuille.

## 2. Configurer

Dans la feuille :

- Onglet **Config** : **changer le code gérant** (par défaut `paques2027`) et écrire le nom de l'équipe.
- Onglet **Athlètes** : un nom par ligne (colonne A). L'objectif (colonne B) est de 100 $ si vide.
  On peut aussi les ajouter plus tard depuis le tableau de bord.

## 3. Mettre en ligne

1. Dans Apps Script : **Déployer → Nouveau déploiement** → ⚙ type **Application Web**.
2. *Exécuter en tant que* : **Moi** · *Qui a accès* : **Tout le monde**.
3. **Déployer** → copier l'**URL de l'application Web**. C'est le lien du formulaire.
4. Le tableau de bord : la même URL suivie de `?page=gerant`.

> Si on modifie le code plus tard : **Déployer → Gérer les déploiements → ✏ → Version : Nouvelle version → Déployer**
> (l'adresse reste la même).

## 4. Utilisation

**Parents / athlètes**
- Ouvrir le lien personnel de l'athlète (onglet « Équipe et liens » du tableau de bord → **Copier**) :
  le nom de l'athlète est déjà choisi. Astuce : l'ajouter à l'écran d'accueil du téléphone.
- Pour chaque vente : nom, téléphone, nombre de billets → **Enregistrer la vente**.
  Le prix est calculé tout seul (1 billet 5 $, 5 billets 20 $, 6 billets 25 $, etc.).
- L'écran de confirmation donne les numéros de billet ; le bouton « Copier le reçu » permet de
  les texter à l'acheteur.
- L'argent (comptant ou virement Interac) est toujours remis à la gérante, avant le 15 mars 2027.

**Gérant·e**
- **Résumé** : total vendu, argent reçu / à recevoir, part du club (premier 100 $ de chaque athlète)
  et part des athlètes (tout ce qui dépasse), progression de chaque athlète.
- **Ventes** : recherche, filtres, et un clic sur « À recevoir » le passe à « Reçu ✓ » quand
  l'argent arrive — c'est la conciliation. Bouton « Supprimer » pour une erreur (deux clics).
- **Tirage** (4 avril) : « Tirer un billet » choisit au hasard parmi tous les billets vendus,
  affiche le nom et le téléphone du gagnant ; un billet déjà tiré ne ressort pas.
  Idéal à projeter en direct.
- La feuille Google reste la source officielle : on peut la consulter, la trier ou la
  télécharger en Excel (Fichier → Télécharger → .xlsx) en tout temps.

## Confidentialité

- Les noms et téléphones ne sont visibles que dans la feuille de la gérante et dans le tableau
  de bord protégé par code. Le formulaire public n'affiche jamais les ventes des autres.
- Ne partagez pas le code gérant ; changez-le dans **Config** au besoin (effet immédiat).
- Après le tirage, la gérante peut effacer l'onglet Ventes.
