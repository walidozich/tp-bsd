"""L'interro a fuité : compare la trace aux empreintes, puis déchiffre le message.

Usage : python3 enquete.py trace.png suspects/ message.txt [annote.png]
Avec un 4e argument, l'empreinte du coupable est enregistrée avec l'endroit de la trace encadré.
Les empreintes sont nommées TEAM-CLE.png (exemple : 48-TILLEUL.png).
"""

import re
import sys
import unicodedata
from pathlib import Path

import cv2
import numpy as np

SEUIL = 0.60


# Programme de score donné dans le sujet, sans modification.
def score(trace, empreinte):
    t = cv2.resize(trace, None, fx=0.5, fy=0.5)
    e = cv2.resize(empreinte, None, fx=0.5, fy=0.5)
    h, w = t.shape
    meilleur = -1
    for angle in range(-60, 61, 3):
        M = cv2.getRotationMatrix2D((w/2, h/2), angle, 1)
        r = cv2.warpAffine(t, M, (w, h), borderMode=cv2.BORDER_REPLICATE)
        centre = r[h//4:3*h//4, w//4:3*w//4]
        res = cv2.matchTemplate(e, centre, cv2.TM_CCOEFF_NORMED)
        meilleur = max(meilleur, res.max())
    return meilleur


def charger(chemin):
    image = cv2.imread(str(chemin), 0)
    if image is None:
        raise ValueError(f"Image illisible : {chemin}")
    return image


def classer(trace, dossier):
    """[(nom, score)] pour chaque PNG du dossier, du meilleur score au moins bon."""
    fichiers = sorted(dossier.glob("*.png"))
    if not fichiers:
        raise ValueError(f"Aucune empreinte .png dans {dossier}")
    for f in fichiers:
        if not re.fullmatch(r"\d+-[A-Z]+", f.stem):
            raise ValueError(
                f"Nom invalide : {f.name}. Format attendu : TEAM-CLE.png (exemple : 48-TILLEUL.png)"
            )
    scores = [(f.stem, float(score(trace, charger(f)))) for f in fichiers]
    return sorted(scores, key=lambda s: s[1], reverse=True)


def localiser(trace, empreinte):
    """(x, y, angle) : centre de la trace dans l'empreinte et rotation du meilleur score."""
    t = cv2.resize(trace, None, fx=0.5, fy=0.5)
    e = cv2.resize(empreinte, None, fx=0.5, fy=0.5)
    h, w = t.shape
    meilleur, position = -2, None
    for angle in range(-60, 61, 3):
        M = cv2.getRotationMatrix2D((w/2, h/2), angle, 1)
        r = cv2.warpAffine(t, M, (w, h), borderMode=cv2.BORDER_REPLICATE)
        centre = r[h//4:3*h//4, w//4:3*w//4]
        res = cv2.matchTemplate(e, centre, cv2.TM_CCOEFF_NORMED)
        _, valeur, _, (x, y) = cv2.minMaxLoc(res)
        if valeur > meilleur:
            meilleur, position = valeur, (2 * (x + w//4), 2 * (y + h//4), angle)
    return position


def annoter(trace, empreinte):
    """Empreinte en couleur, avec le contour de la trace à l'endroit et l'angle trouvés."""
    x, y, angle = localiser(trace, empreinte)
    h, w = trace.shape
    coins = cv2.boxPoints(((x, y), (w, h), -angle)).astype(np.int32)
    image = cv2.cvtColor(empreinte, cv2.COLOR_GRAY2BGR)
    cv2.polylines(image, [coins], True, (0, 0, 230), 3, cv2.LINE_AA)
    return image


def coupable(classement, seuil):
    nom, meilleur = classement[0]
    return nom if meilleur > seuil else None


def dechiffrer(texte, cle):
    """Vigenère : seules les lettres A-Z sont déchiffrées et font avancer la clé."""
    texte = unicodedata.normalize("NFD", texte.upper())
    sortie, j = [], 0
    for c in texte:
        if "A" <= c <= "Z":
            k = ord(cle[j % len(cle)]) - ord("A")
            sortie.append(chr((ord(c) - ord("A") - k) % 26 + ord("A")))
            j += 1
        elif not unicodedata.combining(c):
            sortie.append(c)
    return "".join(sortie)


def main(args):
    if len(args) not in (3, 4):
        sys.exit(__doc__)
    trace, dossier, message = map(Path, args[:3])
    try:
        classement = classer(charger(trace), dossier)
        texte = message.read_text(encoding="utf-8")
    except (ValueError, OSError) as erreur:
        sys.exit(f"Erreur : {erreur}")

    print(f"{'Empreinte':<20} Score")
    for nom, s in classement:
        print(f"{nom:<20} {s:.3f}")
    print()

    nom = coupable(classement, SEUIL)
    if nom is None:
        print(f"Aucun score ne dépasse {SEUIL:.2f} parmi {len(classement)} empreinte(s).")
        print("Réponse INCONNU seulement si toutes les empreintes de la promo ont été testées.")
        return
    cle = nom.split("-", 1)[1]
    print(f"Coupable : {nom} (clé {cle})")
    print(dechiffrer(texte, cle))
    if len(args) == 4:
        image = annoter(charger(trace), charger(dossier / f"{nom}.png"))
        if not cv2.imwrite(args[3], image):
            sys.exit(f"Erreur : impossible d'écrire {args[3]}")
        print(f"Empreinte annotée : {args[3]}")


if __name__ == "__main__":
    main(sys.argv[1:])
