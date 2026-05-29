# Neogenea — Retrouvez vos ancêtres soldats d'Alsace

Extraction automatique des noms de soldats à partir des fiches matricules militaires du XIXe siècle (Archives du Haut-Rhin, Bureau de Mulhouse). Une intelligence artificielle entraînée à lire l'écriture manuscrite déchiffre chaque fiche et en extrait le nom et le prénom.

## Le problème

Les Archives du Haut-Rhin conservent 56 987 fiches matricules numérisées pour le Bureau de recrutement de Mulhouse, couvrant les classes 1893 à 1921. Pour trouver une personne, il faut connaître son numéro matricule ou feuilleter les index des classes potentielles d'un ancêtre. Il n'existe aucun index par nom.

## L'approche

1. **Extraction structurée** — Le modèle reçoit l'image d'une fiche recadrée sur le tiers supérieur (zone du nom) et retourne un objet JSON contenant nom et prénom.
2. **Apprentissage actif** — Le modèle est exécuté sur de nouveaux lots de fiches, puis les prédictions sont curées via une interface de validation. Chaque cycle de corrections devient de nouvelles données d'entraînement.

## Résultats

| Modèle | Nom | Prénom | Tout correct |
|---|---|---|---|
| Qwen2.5-VL-7B (zero-shot) | 82% | 75% | 61% |
| Qwen3-VL-4B (zero-shot) | 55% | 59% | 34% |
| Qwen3-VL-4B + LoRA (AD68) | 86% | 89% | **76%** |

Comparaison tolérante : insensible à la casse, accents ignorés, tirets/virgules traités comme espaces.


## Archive source

| | |
|---|---|
| **Archive** | AD68 — Archives du Haut-Rhin |
| **Bureau** | Mulhouse |
| **Série** | 18AL2 |
| **Classes** | 1893–1921 |
| **Volumes** | 114 |
| **Pages** | 56 987 |
| **Site** | [archives68.alsace.eu](https://archives68.alsace.eu) |

## Contact

Pour toute question ou contribution : geneaneo@gmail.com

## Licence

Voir [LICENSE](LICENSE).
