# OPEN ROAD — Alpha 0.2.1

## World expansion
- Added dense instanced broadleaf woodland, conifers, palms and low forest growth.
- Expanded the Kerala-inspired village with traditional homes, open wells, handcarts, farm sheds, tea stalls, paddy plots, irrigation channels, a small tractor and trailer, and static cattle.
- Expanded the city with a bank, hospital, school, mall, police station, fire and rescue station, post office and supermarket, plus warehouses, containers, a fuel station and workshop.
- Added the Cloudpeak mountain heightfield, a multi-loop uphill road, summit viewpoint, rocky outcrops and cliffside guardrail.
- Added a railway station, platforms, track, signals and a static train.
- Improved the river bridges with a raised deck and bridge-height handling.

## Driving
- Added surface-dependent speed, acceleration, rolling resistance and grip for asphalt, dirt, gravel, grass, mud and rocky ground.
- Added lateral slip and handbrake drift, with lower grip away from paved roads.
- Reduced acceleration slightly during aggressive steering.
- Added approximate collisions for buildings, trees, rocks, street furniture, bridge rails, railway assets and remote cars.
- Added uphill resistance and a small downhill assistance effect on the mountain.

## Interface and guide
- Renamed the main-menu room entry to PRIVATE SERVER.
- Expanded the Guide with world regions, controls, terrain and physics information, and the current status of public and private multiplayer.
- Clarified that PLAY is free roam in this build; an official dedicated public server is planned, not included.

## Performance and compatibility
- Batches downtown window geometry into one InstancedMesh to reduce draw calls.
- Uses instanced foliage and crop meshes to keep repeated scenery more efficient.
- Caps pixel ratio more conservatively on smaller displays.
- Updates the service-worker cache key so returning visitors receive the new build.

## Known limitations
- The environment uses original procedural meshes and stylized geometry, not photorealistic licensed asset packs.
- Collision shapes are approximate arcade volumes, not mesh-accurate rigid-body physics.
- Cattle, tractor and train are static scenery; there is no animal, traffic or train AI.
- Private rooms remain a browser-hosted PeerJS/WebRTC beta. This build does not include a standalone server application, an official dedicated public server or a TURN relay.
- Three.js and PeerJS load from CDNs. A network connection is required for the first load unless those CDN assets are already cached.
