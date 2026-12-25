# Atlas du corps humain

Atlas 3D interactif : couches anatomiques, physique des membres, 61 blessures et fractures, outil « Casser un os ». À but éducatif, non diagnostique.

## Modèle 3D

L'application a besoin de `atlas.glb` à la racine du dépôt (environ 8,8 Mo).
Empreinte SHA-256 attendue : `a48f81f0b6a5021514c92a80912f8f3a462af860556f1802b3125fc6301c6c40`

## Installer

Ouvrir l'adresse du site (HTTPS) puis :

- Chrome ou Edge sur ordinateur : bouton « Installer l'application » ou icône dans la barre d'adresse
- Android : menu du navigateur, « Installer l'application »
- iPhone et iPad : Safari, Partager, « Sur l'écran d'accueil »

Après la première ouverture complète, l'application fonctionne sans connexion.

## Développer

```bash
npm install
```

```bash
npm start
```

```bash
npm test
```

Si `atlas.glb`, `vendor/`, `fonts/` ou `icons/` change, incrémenter `CACHE` dans `sw.js`.

## Licences

- Modèle `atlas.glb` : CC BY-SA 4.0. Il réunit BodyParts3D (© DBCLS, CC BY 4.0) via [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) (CC BY 4.0), et [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy) via [3D Anatomy Atlas](https://github.com/authorOd/3d-anatomy-atlas) (CC BY-SA 4.0). Les modèles ont été fusionnés, recalés et compressés.
- three.js : MIT, voir `vendor/three-LICENSE.txt`
- Polices Alegreya et Alegreya Sans : SIL OFL 1.1, voir `fonts/OFL.txt`
