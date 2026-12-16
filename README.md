# CryptoBox

Outil de chiffrement et de cryptanalyse (TP USTHB) en JavaScript : chiffrements classiques, RSA
jouet et empreintes SHA-256. Tous les chiffrements, RSA compris, sont **codés à la main, sans
bibliothèque de cryptographie**. Seule exception, demandée par le sujet : SHA-256 utilise la
bibliothèque standard du navigateur (Web Crypto). C'est une page web statique : un onglet par
algorithme, aucune donnée envoyée sur le réseau.

**Essayer en ligne : https://walidozich.github.io/tp-bsd/** (GitHub Pages, rien à installer).

| Onglet           | Fonctions                                                                            | Séance   |
| ---------------- | ------------------------------------------------------------------------------------ | -------- |
| César            | chiffrer, déchiffrer, force brute sur les 25 clés                                    | brique 1 |
| Substitution     | chiffrer, déchiffrer, validation de la clé (26 lettres)                              | brique 1 |
| Transposition    | chiffrer, déchiffrer avec un mot-clé                                                 | brique 1 |
| Vigenère         | chiffrer, déchiffrer, ponctuation conservée                                          | brique 2 |
| Casseur Vigenère | retrouver la clé ; longueur inconnue : L choisie seule                               | brique 2 |
| RSA              | fabriquer les clés, chiffrer, déchiffrer (nombres, mots)                             | brique 3 |
| Casse RSA        | retrouver p, q, d depuis la clé publique (n, e)                                      | brique 3 |
| SHA-256          | empreinte d'un texte, comparer deux fichiers, retrouver un mot de passe de 4 lettres | brique 3 |

## Lancer l'outil

Prérequis : Node.js 24+ (tests, lint), Python 3 (petit serveur local), un navigateur récent.

```sh
git clone https://github.com/walidozich/tp-bsd.git
cd tp-bsd
npm install      # outils de développement uniquement (ESLint, Prettier)
npm start        # puis ouvrir http://127.0.0.1:8137
```

Ouvrir `index.html` par double-clic (`file://`) **ne marche pas** : les navigateurs bloquent les
modules JavaScript chargés depuis `file://`. Il faut passer par `npm start`.

Tests :

```sh
npm test           # 98 tests de la logique (Node, sans navigateur)
npm run test:e2e   # 43 tests de l'interface dans Chrome headless (nécessite google-chrome)
npm run lint       # ESLint
```

## Conventions

- Alphabet `A` à `Z`, rang `A = 0`, …, `Z = 25`. Toute saisie est mise en majuscules et les accents
  sont retirés (`É` → `E`, `Ç` → `C`, `Œ` → `OE`). Le texte normalisé est affiché s'il diffère de la
  saisie.
- **César, substitution, transposition** : tout ce qui n'est pas une lettre est supprimé.
- **Vigenère** : espaces, chiffres et ponctuation sont **recopiés tels quels** et ne consomment pas
  de lettre de clé (`Clé à l'école` devient `CLE A L'ECOLE`).

## Comment fonctionnent les algorithmes

Toute la logique est dans `src/ciphers/` : des fonctions pures (texte en entrée, texte en sortie),
sans accès à la page. L'interface (`src/ui/`) ne fait que lire les champs et afficher les
résultats. Les erreurs de clé sont levées en `RangeError` avec un message en français, affiché sous
le formulaire.

### César (`src/ciphers/caesar.js`)

Chaque lettre est décalée de `k` : `C = (M + k) mod 26`, et `M = (C − k) mod 26` pour déchiffrer.
Le modulo est « mathématique » (`((x % 26) + 26) % 26`) pour que les clés négatives ou supérieures à
25 marchent aussi.

**Force brute** : on déchiffre avec `k = 1` à `25` et l'outil **choisit seul la bonne clé**. Chaque
candidat reçoit un score de « français » (`src/ciphers/french.js`), le plus petit gagne et sa
ligne est mise en évidence :

- **χ²** : on compare les fréquences des lettres du candidat à celles du français (E ≈ 15 %, A, S,
  I ≈ 7,5 %…). Plus l'écart est petit, plus le texte ressemble à du français.
- **Mots courants** : la part des lettres couvertes par ~120 mots français très fréquents (`LE`,
  `DE`, `EST`, `BON`, `JOUR`…), calculée par programmation dynamique.
- **Score = χ² × (1 − couverture)**. Les deux ensemble sont plus fiables sur un texte court :
  pour `ERQMRXU`, le χ² seul préfère `ANMINTQ`, mais `BON` + `JOUR` couvrent tout `BONJOUR`.

Fiabilité mesurée (extraits au hasard, clés au hasard, 300 essais par longueur) : 92 % à 7 lettres,
97 % à 10, 100 % dès 20 lettres. Le tableau complet reste affiché pour vérifier.

![César, force brute](docs/screenshots/cesar-force-brute.png)

### Substitution (`src/ciphers/substitution.js`)

La clé est un alphabet de 26 lettres : `A` devient `clé[0]`, `B` devient `clé[1]`, etc. Pour
déchiffrer, on construit la table inverse (`inverse[clé[i]] = i`). Avant tout, la clé est vérifiée :
exactement 26 lettres, chacune une seule fois ; sinon l'outil indique la longueur reçue, ou les
lettres en double et celles qui manquent.

![Substitution](docs/screenshots/substitution.png)

### Transposition par colonnes (`src/ciphers/transposition.js`)

1. On écrit le message en lignes sous le mot-clé ; la dernière ligne est complétée par des `X`.
2. On numérote les colonnes dans l'ordre alphabétique des lettres du mot-clé (lettres égales : de
   gauche à droite, grâce au tri stable de JavaScript).
3. On lit chaque colonne de haut en bas, dans cet ordre.

Exemple `PORTE` : ordre E, O, P, R, T. `RENDE / ZVOUS / AMIDI` se lit `ESI EVM RZA NOI DUD`.
Le déchiffrement remplit la grille colonne par colonne dans le même ordre, puis la lit ligne par
ligne. Les `X` de remplissage ne sont pas retirés (impossible de les distinguer d'un vrai `X`).

![Transposition](docs/screenshots/transposition.png)

### Vigenère (`src/ciphers/vigenere.js`)

`C = (M + clé[j]) mod 26`, où `j` est un compteur qui **n'avance que sur les lettres** : sur un
espace, une virgule ou un chiffre, le caractère est recopié et `j` ne bouge pas.

| Clé   | Clair              | Chiffré            |
| ----- | ------------------ | ------------------ |
| `CLE` | `ATTAQUE A L'AUBE` | `CEXCBYG L P'CFFG` |
| `TP`  | `LA CLE, 14H`      | `EP VAX, 14W`      |

![Vigenère](docs/screenshots/vigenere.png)

### Casseur de Vigenère (`src/ciphers/vigenere-breaker.js`)

**Longueur de clé `L` connue** (`breakVigenere`) :

1. On garde seulement les lettres du texte chiffré.
2. On découpe en `L` colonnes : lettres 1, 1+L, 1+2L… dans la colonne 1, lettres 2, 2+L… dans la
   colonne 2, etc. Chaque colonne a été chiffrée avec **une seule** lettre de clé : c'est un César.
3. On compte les 26 lettres de chaque colonne. En français le `E` est de loin la lettre la plus
   fréquente (environ 15 à 18 %), donc la lettre la plus fréquente d'une colonne est un `E` chiffré.
   En cas d'égalité, la première lettre dans l'ordre alphabétique est retenue.
4. Décalage = cette lettre − `E` (on ajoute 26 si c'est négatif) ; la lettre de clé est la lettre
   de ce rang.
5. On assemble les `L` lettres : c'est la clé. L'outil déchiffre aussitôt le texte avec le module
   Vigenère pour vérifier qu'il est lisible, et affiche le tableau de chaque colonne.

![Casseur, longueur connue](docs/screenshots/casseur-longueur-connue.png)

**Longueur inconnue** (`autoKeyLength`, bonus) : le programme choisit seul la longueur.

1. Pour chaque `L = 2` à `10`, il applique le casseur, puis déchiffre le début du texte (1000
   lettres au plus) avec la clé trouvée.
2. Il mesure l'écart entre les fréquences des lettres obtenues et celles du français (χ², par
   lettre, `french.js`). Un texte français donne environ 0,05 ; une mauvaise longueur donne plus
   de 1.
3. Une longueur est **lisible** si χ² < 0,75 (marquée ✓ dans le tableau).
4. Il retient la **plus petite** longueur lisible : ses multiples sont lisibles aussi (la clé
   répétée, par exemple `CLE` puis `CLECLE`). Il affiche aussitôt sa clé, le tableau des colonnes
   et le texte déchiffré complet.
5. Si aucune longueur n'est lisible (texte trop court, ou clé de plus de 10 lettres), il le dit
   et n'en choisit aucune.

Le tableau garde la clé, le début du texte et le χ² de chaque `L` ; le bouton « Choisir » relance
le casseur pour une autre longueur.

![Casseur, longueur inconnue](docs/screenshots/casseur-longueur-inconnue.png)

Limite : la méthode est statistique. Sur un texte trop court, ou dont chaque colonne contient peu
de lettres, le `E` peut ne pas être majoritaire et une lettre de clé peut être fausse.

### RSA jouet (`src/ciphers/rsa.js`)

Codé à la main : pas de bibliothèque RSA, pas d'opérateur de puissance ni de fonction de
puissance modulaire toute faite.

**Fabriquer les clés** (`makeKeys(p, q, e)`) :

1. `p` et `q` doivent être premiers (aucun diviseur de 2 à √p) et différents, sinon
   `φ = (p − 1) × (q − 1)` serait faux.
2. `n = p × q`, qui doit dépasser 25 (une lettre `A = 0` … `Z = 25` par nombre).
3. `φ = (p − 1) × (q − 1)`.
4. Vérifier `e` : aucun nombre de 2 à `e` ne doit diviser à la fois `e` et `φ`. Sinon l'outil
   nomme le diviseur commun (`5 divise à la fois e et φ = 40`).
5. Trouver `d` : essayer `d = 1, 2, 3…` jusqu'à ce que `(e × d) mod φ = 1`.

| p   | q   | e   | n    | φ    | d    |
| --- | --- | --- | ---- | ---- | ---- |
| 5   | 11  | 3   | 55   | 40   | 27   |
| 61  | 53  | 17  | 3233 | 3120 | 2753 |

**Chiffrer et déchiffrer** (`powerMod`, `rsaApply`) :

- `puissance_mod(m, e, n)` : `r = 1`, puis répéter `e` fois `r = (r × m) mod n`.
- Chiffrer : `c = puissance_mod(m, e, n)`. Déchiffrer : `m = puissance_mod(c, d, n)`.
- La clé vient de l'étape 1 ou se tape à la main : une clé privée `(n, d)` donnée suffit pour
  déchiffrer, sans `p` ni `q`.
- Le message est une suite de nombres (séparés par des espaces ou des virgules, chacun entre 0 et
  `n − 1`) ou un mot : chaque lettre devient un nombre (`A = 0` … `Z = 25`) chiffré seul. Après
  déchiffrement, les nombres sont remis en lettres s'ils sont tous ≤ 25 ; sinon l'outil signale
  ceux qui dépassent (signe d'une mauvaise clé).

| Clé              | Clair | Chiffré  |
| ---------------- | ----- | -------- |
| n = 55, e = 3    | `9`   | `14`     |
| n = 55, e = 3    | `BSD` | `1 2 27` |
| n = 3233, e = 17 | `65`  | `2790`   |

Les calculs utilisent les nombres de JavaScript, exacts jusqu'à 2^53 : comme `r × m < n × n`,
`n` est limité à 94 906 265, largement assez pour un RSA jouet.

![RSA, clés puis chiffrement de BSD](docs/screenshots/rsa-chiffrer.png)

**Casser une clé publique** (`breakRsa(n, e)`, onglet Casse RSA) : seule `(n, e)` est connue.

1. Essayer les diviseurs `2, 3, 4…` jusqu'à `√n` : le premier qui divise `n` est `p`.
2. `q = n / p`, puis `φ` et `d` exactement comme pour fabriquer les clés (`q` doit être premier
   et `e` valable).
3. Déchiffrer avec `(n, d)` et remettre en lettres.

Exemple : `n = 3233`, `e = 17` → `p = 53` (3233 mod 53 = 0), `q = 61`, `φ = 3120`, `d = 2753`.
C'est rapide parce que `n` est petit : au plus `√n` essais, soit 98 ici. Avec les vraies clés de
plusieurs centaines de chiffres, ce serait impossible.

![Casse RSA sur la clé publique (3233, 17)](docs/screenshots/casse-rsa.png)

### SHA-256 (`src/ciphers/sha256.js`)

SHA-256 est une **fonction de hachage**, pas un chiffrement : elle transforme n'importe quelle
donnée en une **empreinte** de 256 bits (64 chiffres hexadécimaux), et on ne peut pas revenir en
arrière. Le sujet demande ici la bibliothèque standard du langage : l'outil appelle
`crypto.subtle.digest("SHA-256", …)` (Web Crypto, intégrée au navigateur et à Node), sans paquet
npm.

**Empreinte d'un texte** (`sha256Hex`) : le texte est pris **tel quel**, sans normalisation,
converti en octets UTF-8 (`é` = 2 octets), puis haché. L'empreinte est affichée en hexadécimal
minuscule. Changer une seule lettre (`BSD` → `BSd`) change toute l'empreinte.

| Texte        | SHA-256                                                            |
| ------------ | ------------------------------------------------------------------ |
| `abc`        | `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` |
| (texte vide) | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` |
| `BSD`        | `49d9777da612e1f4e9269fa9f93ea324a66f9dcc7722ad812de124ef3f266d93` |

**Comparer deux fichiers** : chaque fichier choisi est lu **dans le navigateur** (jamais envoyé
sur le réseau) avec `file.arrayBuffer()`, puis ses octets sont hachés tels quels. L'outil affiche
le nom, la taille et l'empreinte de chacun. Dès que les deux sont prêtes : même empreinte →
« Fichiers identiques », sinon « Fichiers modifiés ». Un seul octet changé suffit à tout changer
(ci-dessous, `15/20` devenu `18/20`). Mesuré dans Chrome : 85 ms pour un fichier de 50 Mo.

![SHA-256 d'un texte, puis comparaison de deux fichiers](docs/screenshots/sha256.png)

**Retrouver un mot de passe de 4 lettres** (`findPassword`, bonus) : une empreinte ne se
« déchiffre » pas, mais si le mot de passe est court on peut **tous les essayer**.

1. Lire l'empreinte : 64 caractères hexadécimaux (majuscules et espaces autour acceptés), sinon
   erreur.
2. Essayer `AAAA`, `AAAB` … `ZZZZ` : 26⁴ = 456 976 mots. Chaque mot est haché, et ses 32 octets
   sont comparés à ceux de l'empreinte cherchée.
3. Afficher le mot trouvé, ou dire qu'aucun mot de 4 majuscules ne correspond.

Les 676 mots qui partagent les deux mêmes premières lettres sont hachés ensemble
(`Promise.all`) : 1,8 s pour tout essayer dans Node, contre 5,3 s mot par mot. Dans le navigateur,
la recherche tourne dans un **Web Worker** (`src/ui/password-worker.js`) : la page reste utilisable
et une barre de progression avance. Mesuré dans Chrome : environ 2 s pour les 456 976 mots. Le mot
de passe le plus court est donc le plus faible : 4 lettres majuscules se cassent en quelques
secondes.

![Mot de passe de 4 lettres retrouvé depuis son empreinte](docs/screenshots/sha256-mot-de-passe.png)

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Navigateur (index.html)"]
    MAIN["src/ui/main.js"] --> TABS["tabs.js<br/>onglets, clavier"]
    MAIN --> UIC["caesar.js"]
    MAIN --> UIS["substitution.js"]
    MAIN --> UIT["transposition.js"]
    MAIN --> UIV["vigenere.js"]
    MAIN --> UIB["breaker.js"]
    MAIN --> UIR["rsa.js"]
    MAIN --> UIRB["rsa-break.js"]
    MAIN --> UISH["sha256.js"]
    MAIN --> UIPW["password.js<br/>barre de progression"]
    UIPW -.->|postMessage| WK["password-worker.js<br/>Web Worker"]
    MAIN --> CPY["copy.js<br/>bouton Copier"]
    UIC & UIS & UIT & UIV & UIB & UIR & UIRB & UISH & UIPW --> COM["common.js<br/>affichage, erreurs"]
  end
  subgraph Core["src/ciphers + src/text.js (logique pure, sans DOM)"]
    TXT["text.js<br/>normalize, normalizeKeepSymbols, mod"]
    FR["french.js<br/>score de français"]
    CAE["caesar.js"]
    SUB["substitution.js"]
    TRA["transposition.js"]
    VIG["vigenere.js"]
    BRK["vigenere-breaker.js"]
    RSA["rsa.js<br/>RSA jouet"]
    SHA["sha256.js<br/>empreintes"]
  end
  SHA --> WC["Web Crypto<br/>crypto.subtle.digest"]
  UIC --> CAE
  UIS --> SUB
  UIT --> TRA
  UIV --> VIG
  UIB --> BRK
  UIB --> VIG
  UIR --> RSA
  UIRB --> RSA
  UISH --> SHA
  WK --> SHA
  CAE --> FR
  BRK --> FR
  BRK --> VIG
  FR --> TXT
  CAE & SUB & TRA & VIG & BRK --> TXT
  TESTS["test/*.test.js<br/>node --test"] --> Core
  E2E["e2e/*.e2e.js<br/>Chrome headless"] --> Browser
```

```mermaid
flowchart TD
  A["Texte chiffré + L"] --> B["Garder les lettres A-Z"]
  B --> C["Découper en L colonnes<br/>(lettre i dans la colonne i mod L)"]
  C --> D["Compter les lettres de chaque colonne"]
  D --> E["Lettre la plus fréquente = E chiffré"]
  E --> F["Décalage = lettre − E (mod 26)<br/>→ lettre de clé"]
  F --> G["Clé = les L lettres"]
  G --> H["Déchiffrer avec Vigenère<br/>et vérifier que c'est lisible"]
```

Chaque nouvel algorithme = un module dans `src/ciphers/` + un onglet dans `src/ui/`, sans
toucher aux autres.

## Challenge 4 : l'interro a fuité

Une trace de doigt partielle (tournée, floue, avec des trous) a été relevée sur une clé USB. Il faut retrouver à quelle empreinte complète elle appartient : la clé de Vigenère du propriétaire déchiffre le message.

### Méthode

```mermaid
flowchart LR
  T[trace.png] --> S[score de chaque empreinte]
  E[suspects/TEAM-CLE.png] --> S
  S --> D{meilleur score > 0,60 ?}
  D -- oui --> V[déchiffrement Vigenère avec CLE]
  D -- non --> A[pas de coupable parmi ces empreintes]
```

Le score est celui de la fonction donnée dans le sujet, utilisée sans modification :

1. la trace et l'empreinte sont réduites de moitié ;
2. la trace est tournée de -60° à +60° par pas de 3°, puisqu'on ne sait pas comment le doigt était posé ;
3. on ne garde que le centre de la trace (le fond gris de la clé fausserait le score) ;
4. ce centre est glissé sur toute l'empreinte avec une corrélation normalisée (`cv2.TM_CCOEFF_NORMED`) ;
5. le score est la meilleure corrélation, tous angles et toutes positions confondus.

### Résultats

14 empreintes testées (notre carnet et celles échangées avec d'autres teams). **Seuil utilisé : 0,60**, à dépasser strictement.

| Rang | Empreinte  |     Score | Au-dessus du seuil ? |
| ---: | ---------- | --------: | -------------------- |
|    1 | **Team 9** | **0,830** | **oui : coupable**   |
|    2 | Team 48    |     0,275 | non (faux jumeau)    |
|    3 | Team 31    |     0,253 | non                  |
|    4 | Team 39    |     0,194 | non                  |
|    5 | Team 20    |     0,190 | non                  |
|    6 | Team 32    |     0,181 | non                  |
|    7 | Team 30    |     0,178 | non                  |
|    8 | Team 21    |     0,178 | non                  |
|    9 | Team 35    |     0,176 | non                  |
|   10 | Team 29    |     0,175 | non                  |
|   11 | Team 37    |     0,174 | non                  |
|   12 | Team 8     |     0,173 | non                  |
|   13 | Team 44    |     0,170 | non                  |
|   14 | Team 11    |     0,167 | non                  |

Il y a un écart de 0,555 entre le premier et le deuxième : le seuil de 0,60 tombe largement dans ce vide, la décision ne dépend pas de sa valeur exacte.

### Le piège rencontré : le faux jumeau

|                                     Notre trace                                      |                           Team 48 : le faux jumeau (0,275)                            |
| :----------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------: |
| <img src="docs/challenge4/trace.png" width="260" alt="Trace relevée sur la clé USB"> | <img src="docs/challenge4/faux-jumeau.png" width="260" alt="Empreinte de la Team 48"> |

À l'oeil, on accuserait la Team 48 : même famille d'empreinte (un tourbillon), mêmes cercles concentriques, même petit motif en forme d'oeil au centre. C'est pourtant faux.

- **La forme générale n'identifie personne.** Tourbillon, boucle ou arche : des milliers de doigts partagent le même motif.
- **Ce qui identifie un doigt, ce sont les détails locaux** : l'endroit précis où une crête s'arrête, se divise en deux ou rejoint sa voisine (les minuties).
- **La corrélation compare les pixels, donc ces détails.** Sur le faux jumeau, on peut aligner les centres, mais les crêtes se décalent dès qu'on s'en éloigne : le score reste à 0,275. Sur le vrai doigt, tout se superpose en même temps : 0,830.
- **Prendre « le plus ressemblant » ne suffit pas.** Avant de recevoir l'empreinte de la Team 9, la Team 48 était déjà première de notre classement. Sans seuil, on aurait accusé un innocent. Avec le seuil, la bonne conclusion était « pas encore trouvé ».

### Bonus : où la trace a été prise

<img src="docs/challenge4/coupable-annote.png" width="360" alt="Empreinte du coupable avec la zone de la trace encadrée en rouge">

Empreinte de la Team 9. Le cadre rouge est la trace, replacée à la position et à l'angle (18°) qui donnent le meilleur score. Il est calculé par le programme, pas dessiné à la main.

### Lancer le programme

```sh
pip install opencv-python
cd challenge4
python3 enquete.py trace.png suspects/ message.txt             # scores + déchiffrement
python3 enquete.py trace.png suspects/ message.txt annote.png  # + empreinte annotée
python3 -m unittest -v                                         # tests
```

Les empreintes vont dans `suspects/`, nommées `TEAM-CLE.png` (exemple : `48-TILLEUL.png`) ; un fichier mal nommé est refusé. Le carnet complet, le message et le code final ne sont pas publiés.
