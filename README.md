# Archive — moved to the `neogenea` repo

This repository held the neogenea.fr website source. **It is frozen.** On 2026-08-31 the site
was vendored into the main research repo so that one clone contains the whole production
system:

| was | is now |
|---|---|
| `neogenea_ad68_matricules/site/` | `neogenea/matricules/site/` |
| `neogenea_ad68_matricules/site/data/` | `neogenea/matricules/site/data/` (gitignored build output) |

The AWS backend that serves the site lives in `neogenea/matricules/backend/`; the builder that
produces `site/data/` is `neogenea/matricules/tools/build_site_data.py`.

Nothing here is deployed or read any more. The repo stays on GitHub only for its history — the
last functional commit is `faad9ef`. Make changes in `neogenea`, not here.

`curated_data/curated_records.json` is the one thing that was **not** carried over: nothing in
`neogenea` references it, so it stays with this archive rather than being adopted unexamined.

---

## What the project is

Extraction automatique des noms de soldats à partir des fiches matricules militaires du XIXe
siècle. Une intelligence artificielle entraînée à lire l'écriture manuscrite déchiffre chaque
fiche et en extrait le nom et le prénom. Le site publie l'index nominatif consultable.

Ce dépôt couvrait le point de départ du projet — les Archives du Haut-Rhin, bureau de Mulhouse
(série 18AL2, classes 1893–1921, 114 volumes, 56 987 fiches). Le projet couvre depuis lors de
nombreux autres départements ; voir le dépôt `neogenea`.

Contact : geneaneo@gmail.com · Licence : voir [LICENSE](LICENSE).
