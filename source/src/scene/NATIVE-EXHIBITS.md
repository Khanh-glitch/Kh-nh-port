# Colossus: two native model exhibits

Compared with MENNIVERSE `de9435e`. The APEX and Ragnarok models, original hull,
world camera, legacy pedestal positions, and original projectors are retained.

| Served mesh | Source and extraction | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `heroes-khan.glb` | Heroes Assemble Full `9311ef5306bb16724361637cd1bbf5fc4f60a7d4`: `src/game/khanModel.ts::buildKhan()`, authentic `KST[1]` stance from `khanMoves.ts`; bow and sheathed sabre use runtime `khan.ts` attachment joints | 204,936 | `10370e559b62dc3fe9df1ebca7656aa21be7db8fdfcc2e782a241fed2f11655f` |
| `ripple-duck.glb` | RIPPLE `8a13280641afc8f31e15b4cdaf3975e516a51377`: `src/render/models.ts::createObjectModel('duck')`, exact yellow sculpt, vertex colors, wing, eyes, orange bill and physical-material parameters | 1,049,488 | `02901882e3c5fd5e96bdc2de893a4a8be65a17bb03cb16277315802f12fdb298` |

The meshes are flattened static display assets, not a game build, private source,
audio, rig or animation bundle. Static equal-material groups are batched and
deduped. Khan keeps authored geometry/color and the game stance; the portfolio
uses its own PBR lighting rather than the game toon shader. Its active press
rotates the model for inspection, not a simulated combat move.

The duck pedestal borrows the native RIPPLE `engine.ts` ring geometry (0.88/1,
64 radial segments), land pulse (0.2 to 1.2 over 0.8s), cubic expansion and
quadratic opacity fade. The scaled secondary halo and bobbing shallow pedestal
are exhibition treatment, not the game’s full water physics.

Both exhibits use the existing Colossus laser scan, reveal materials, raycast
Hit and active/disappear collision rule. The central button builds four in
sequence and retracts them together. The new individual buttons share the
original console, and each active button opens the corresponding safe public
dossier or demo. A failed local asset load cannot take down the older exhibits.

Delivery paths: `source/public/assets/immersive/exhibits/` via the existing
standalone Pages copy. Runtime loader: the existing
`three/examples/jsm/loaders/GLTFLoader.js` import-map entry. Integrated
browser screenshots are a separate gate from the source/GLB checks.
