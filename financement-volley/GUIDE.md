# Tirage des paniers de Pâques — mise en ligne (15 minutes, gratuit)

Un seul site pour tout le club, une seule feuille Google :

| Page | Pour qui | Adresse | Accès |
|---|---|---|---|
| **Formulaire de vente** | Parents / athlètes | `https://script.google.com/macros/s/…/exec` | Mot de passe de l'équipe |
| **Tableau de bord** | Gérant·es et responsable du club | la même adresse + `?page=gerant` | Code gérant ou code administrateur |

Le mot de passe que le parent entre indique l'équipe : la vente est enregistrée au nom de
cette équipe, avec des numéros de billet attribués automatiquement.

**Qui fait quoi**
- **Responsable du club (administrateur)** : installe le site une fois, crée les équipes et donne un code gérant à chaque gérant·e.
- **Gérant·e** : choisit le mot de passe des parents de son équipe, ajoute ses athlètes, suit ses ventes et l'argent reçu.
- **Parents** : entrent le mot de passe une fois, puis enregistrent leurs ventes.

---

## 1. Installer (responsable du club, avec son compte Google)

> ⚠ La page ne fonctionne **que par le lien Google** (étape 3). Si on ouvre le fichier
> `Client.html` directement sur l'ordinateur, il ne marchera pas.

1. Aller sur <https://sheets.new> → nommer la feuille « Paniers de Pâques 2027 ».
2. Dans la feuille : menu **Extensions → Apps Script**.
3. Dans l'éditeur :
   - Remplacer tout le contenu de `Code.gs` par le fichier **Code.gs**.
   - **＋ → HTML**, nommer le fichier exactement `Client`, coller **Client.html** (en remplaçant tout).
   - **＋ → HTML**, nommer le fichier exactement `Gerant`, coller **Gerant.html**.
   - 💾 Enregistrer.
4. En haut, choisir la fonction **setup** → **Exécuter** → autoriser
   (*Paramètres avancés → Accéder au projet → Autoriser* ; c'est votre propre script).
   Les onglets **Équipes**, **Athlètes**, **Ventes** et **Config** apparaissent dans la feuille.
5. Pour tester tout de suite (créé automatiquement par **setup**) :
   - **Code universel `club2027`** : ouvre le tableau de bord ET le formulaire (on choisit l'équipe dans le formulaire).
   - **Équipe test** : mot de passe parents `test`, code gérant `gerant-test`, athlète « Athlète test ».
   Une fois les tests finis, effacer les lignes « Équipe test » dans les onglets Équipes, Athlètes et Ventes.
6. Onglet **Config** : **changer le code administrateur** `club2027` avant de partager le site.

## 2. Mettre en ligne

1. Apps Script : **Déployer → Nouveau déploiement** → ⚙ **Application Web**.
2. *Exécuter en tant que* : **Moi** · *Qui a accès* : **Tout le monde**.
3. **Déployer** → copier l'**URL de l'application Web** (elle finit par `/exec`).
   - Formulaire des parents : cette URL.
   - Tableau de bord : cette URL + `?page=gerant`.

> Pour une mise à jour du code : **Déployer → Gérer les déploiements → ✏ → Version : Nouvelle version → Déployer**.
> Ne pas utiliser le lien « Test » (`/dev`) : il ne marche que pour vous.

## 3. Créer les équipes (administrateur)

Ouvrir le tableau de bord → entrer le code administrateur → onglet **Équipes du club** →
ajouter chaque équipe avec un **code gérant**. Envoyer à chaque gérant·e :
le lien du tableau de bord + son code gérant.

## 4. Chaque gérant·e

Tableau de bord → son code gérant → onglet **Mon équipe** :
1. **Choisir le mot de passe des parents** (au moins 4 caractères, différent des autres équipes).
2. Ajouter ses athlètes.
3. Envoyer aux parents : le lien du formulaire (ou le lien personnel de l'athlète) + le mot de passe.

Ensuite :
- **Résumé** : total vendu, argent reçu / à recevoir, part du club (premier 100 $ de chaque
  athlète) et part des athlètes (ce qui dépasse).
- **Ventes** : un clic sur « À recevoir » le passe à « Reçu ✓ » quand l'argent arrive.

L'administrateur voit toutes les équipes (menu **Équipe** en haut), la feuille Google et
l'onglet **Tirage** pour le 4 avril (tirage parmi tous les billets du club, ou d'une seule équipe).

## 5. Parents

1. Ouvrir le lien → entrer le mot de passe de l'équipe (mémorisé sur le téléphone).
2. Pour chaque vente : nom, téléphone, nombre de billets → **Enregistrer la vente**.
   Le prix est calculé tout seul (5 $ le billet, 20 $ les 5).
3. « Copier le reçu » pour texter les numéros de billet à l'acheteur.
4. Remettre l'argent à la gérante avant le 15 mars 2027.

## Si ça ne s'ouvre pas

| Symptôme | Solution |
|---|---|
| Reste sur « Chargement… » ou message « doit être ouverte avec le lien » | Utiliser le lien `/exec` de l'étape 2, pas le fichier. |
| « Vous devez avoir l'autorisation » / demande de connexion Google | Redéployer avec *Qui a accès : Tout le monde*. |
| Erreur « Script function not found: doGet » | Le contenu de `Code.gs` n'a pas été collé ou enregistré. |
| « No HTML file named Client » | Renommer les fichiers HTML exactement `Client` et `Gerant`. |
| Erreur après avoir modifié le code | Faire une **nouvelle version** du déploiement (voir étape 2). |
| Page vide sur un ordi connecté à plusieurs comptes Google | Ouvrir le lien en navigation privée. |

## Confidentialité

- Les noms et téléphones ne sont visibles que dans la feuille et le tableau de bord protégé.
  Le formulaire n'affiche jamais les ventes des autres.
- Un·e gérant·e ne voit que son équipe. Changer un mot de passe ou un code prend effet tout de suite.
