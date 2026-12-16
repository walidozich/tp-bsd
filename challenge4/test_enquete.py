"""Tests de R17. Lancer : python3 -m unittest discover -s challenge4 -v"""

import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

import enquete


def texture(seed):
    bruit = np.random.default_rng(seed).integers(0, 256, (600, 600)).astype(np.uint8)
    return cv2.GaussianBlur(bruit, (0, 0), 3)


class Score(unittest.TestCase):
    def test_un_morceau_de_l_empreinte_depasse_le_seuil(self):
        e = texture(1)
        self.assertGreater(enquete.score(e[150:450, 150:450], e), 0.9)

    def test_une_autre_empreinte_reste_sous_le_seuil(self):
        self.assertLess(enquete.score(texture(1)[150:450, 150:450], texture(2)), 0.6)


class Verdict(unittest.TestCase):
    def test_le_meilleur_score_au_dessus_du_seuil_est_le_coupable(self):
        self.assertEqual(enquete.coupable([("2-B", 0.82), ("1-A", 0.65)], 0.6), "2-B")

    def test_personne_au_dessus_du_seuil(self):
        self.assertIsNone(enquete.coupable([("2-B", 0.59), ("1-A", 0.31)], 0.6))

    def test_le_seuil_doit_etre_depasse(self):
        self.assertIsNone(enquete.coupable([("1-A", 0.60)], 0.6))

    def test_classement_du_plus_haut_au_plus_bas(self):
        e = texture(1)
        with tempfile.TemporaryDirectory() as d:
            cv2.imwrite(str(Path(d, "1-AUTRE.png")), texture(2))
            cv2.imwrite(str(Path(d, "2-BON.png")), e)
            noms = [nom for nom, _ in enquete.classer(e[150:450, 150:450], Path(d))]
        self.assertEqual(noms, ["2-BON", "1-AUTRE"])

    def test_nom_de_fichier_sans_cle_lisible(self):
        with tempfile.TemporaryDirectory() as d:
            cv2.imwrite(str(Path(d, "Team_9_cle_ROSE-witndflv.png")), texture(1))
            with self.assertRaisesRegex(ValueError, "TEAM-CLE.png"):
                enquete.classer(texture(1)[150:450, 150:450], Path(d))

    def test_dossier_sans_empreinte(self):
        with tempfile.TemporaryDirectory() as d, self.assertRaises(ValueError):
            enquete.classer(texture(1), Path(d))


class Localisation(unittest.TestCase):
    def test_retrouve_l_endroit_ou_la_trace_a_ete_prise(self):
        e = texture(1)
        x, y, angle = enquete.localiser(e[100:400, 200:500], e)
        self.assertLess(abs(x - 350), 6)
        self.assertLess(abs(y - 250), 6)
        self.assertEqual(angle, 0)

    def test_retrouve_la_rotation(self):
        e = texture(1)
        M = cv2.getRotationMatrix2D((300, 300), -21, 1)
        trace = cv2.warpAffine(e, M, (600, 600))[150:450, 150:450]
        self.assertEqual(enquete.localiser(trace, e)[2], 21)


class Vigenere(unittest.TestCase):
    def test_dechiffre_en_gardant_espaces_et_ponctuation(self):
        self.assertEqual(
            enquete.dechiffrer("CEXCBYG L P'CFFG", "CLE"), "ATTAQUE A L'AUBE"
        )

    def test_les_retours_a_la_ligne_ne_consomment_pas_la_cle(self):
        self.assertEqual(enquete.dechiffrer("EP\nVAX, 14W", "TP"), "LA\nCLE, 14H")


if __name__ == "__main__":
    unittest.main()
