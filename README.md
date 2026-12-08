# OPEN ROAD — by real_eldho

A responsive, browser-based 3D driving-game prototype with a 2 km × 2 km procedural world. It is designed for desktop browsers, touch phones/tablets, game controllers and keyboard-driven TV browsers.

## Run locally

This is a static website. Serve the project folder with any local static server (do not open `index.html` through `file://`, because browsers block ES modules in that context).

```bash
python -m http.server 8000
```

Open `http://localhost:8000` in a current Chromium or Firefox browser with WebGL enabled.

## Deploy to Netlify

1. Extract the project ZIP.
2. Open Netlify Drop: https://app.netlify.com/drop
3. Drag the **`real_eldho_openroad` folder** (the folder containing `index.html`, `game.js`, `style.css`, `manifest.webmanifest`, and `netlify.toml`) into the drop area.
4. Netlify publishes it as a static site. No build command is required.

Alternatively, push this folder to a Git repository and connect the repository to Netlify. The included `netlify.toml` sets the publish directory to the project root.

## Controls

- W / Arrow Up — accelerate
- S / Arrow Down — brake / reverse
- A / Arrow Left — steer left
- D / Arrow Right — steer right
- Space — handbrake
- Escape — pause / resume
- Gamepads — left stick to steer, right trigger to accelerate, left trigger to brake
- Touch screens — on-screen steering, brake, gas and handbrake controls
- Android TV / TV browsers — use the remote D-pad to move focus and Enter/OK to activate buttons; D-pad directions also drive while in-game

The steering mapping has been corrected so D / Right turn to the driver's right in the chase-camera view.

## PWA / installation

The site includes a web app manifest and service worker. On compatible browsers, use the browser's **Install app** option to add OPEN ROAD to the desktop or mobile home screen. The game still executes on the player's own device and uses that device's CPU/GPU; the site host serves the files. A first online visit is required to download the app and cache its assets. Browser, TV and PWA installation support varies by device and operating system.

## Multiplayer beta

The PRIVATE SERVER panel uses PeerJS and WebRTC data connections:

- Host creates a six-character room code and keeps the game open.
- Friends enter that code using JOIN SERVER.
- The host browser runs the session and shares player positions with connected guests.
- The host can set the player limit and allow or block new connections while playing.

PeerJS Cloud is used for signaling by default. WebRTC peers attempt direct connections using STUN; some routers, firewalls and mobile networks require a TURN relay. Because this package does not include a TURN service or a dedicated authoritative game server, multiplayer connectivity is a best-effort beta and is not guaranteed on every network. For a public release, add a managed TURN service and preferably a dedicated authoritative server. Netlify hosts the static game files; it is not the real-time multiplayer server.

## Current game assets and limits

- The world is procedural and spans 2,000 m × 2,000 m; its streets and districts are fictional, not a real-world map.
- The garage uses original procedural 3D vehicle meshes inspired by broad vehicle classes. It does not bundle exact, licensed, photorealistic manufacturer models or logos.
- Vehicle handling is an arcade simulation with surface-dependent speed, grip and acceleration, steering-load acceleration reduction, lateral slip/handbrake drift, hill-grade effects and approximate collision volumes. It is not a full tyre/suspension/rigid-body simulation.
- There is no persistent account database, saved cloud garage, traffic AI, mission system, live railway traffic, or authoritative dedicated multiplayer server yet. The railway train is static. The official public server and standalone private-server app remain planned.
- Three.js 0.187.0 and PeerJS 1.5.5 are loaded from jsDelivr CDNs and are optionally cached by the service worker; first launch needs internet. The site itself is static and suitable for Netlify.

## Files

- `index.html` — interface and screens
- `style.css` — responsive PC/mobile/TV styling
- `game.js` — Three.js scenes, map, vehicle geometry, driving, controller/touch input and peer session logic
- `manifest.webmanifest` / `sw.js` — installability and asset caching
- `netlify.toml` — static Netlify publish configuration
- `icon.svg` — application icon

## Alpha 0.2 world expansion

The expanded map adds instanced forest canopy and shrubs, village coconut palms, wells, handcarts, a tractor and trailer, grazing cattle, tea stalls, farm sheds, paddy fields and irrigation canals; civic landmarks including a bank, hospital, school, mall, police and fire stations, post office and supermarket; industrial warehouses and containers; a fuel station and workshop; a railway station with platforms, track and a static train; a looping Cloudpeak mountain climb with cliffside guardrail; and additional river crossings.

Major buildings, trees, rocks, street furniture, bridge rails, train and other vehicles use approximate collision checks. These are arcade collision volumes rather than mesh-accurate rigid-body contacts. Vehicle-to-vehicle results in peer rooms are best-effort and may diverge slightly because the current browser host relays positions instead of running an authoritative physics simulation.
