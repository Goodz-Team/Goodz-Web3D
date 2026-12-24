# public/assets/standee

Runtime shared textures for the Acrylic Standee (`acrylic_stand`) category (`#/acrylic_stand`).

- `shared/textures/bottom-face.webp` & `shared/textures/bottom-back.webp`: Shared ornamental base plate textures rendered on the `bottom_Face` and `bottom_Back` layers.
- Optical maps (reflection probe, cubemap, glass normals) are loaded from `../shared/textures/`.
- Demo standee models and front artwork live under `../demo/standee/<slug>/` (`model.glb`, `front.webp`, `thumbnail.webp`).

Each standee `.glb` provides the 8 named layers expected by `src/categories/standee/layers.ts`:
`stand_Main`, `stand_Circle`, `stand_Face`, `stand_Back`, `bottom_Main`, `bottom_Circle`, `bottom_Face`, and `bottom_Back`.
