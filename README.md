# EFT Radar — Local Escape from Tarkov Position Tracker

A **100% local, privacy-first** Escape from Tarkov live map tracker that plots your in-raid position, facing direction, and movement trail from Tarkov's screenshot filenames—with high-detail interactive vector maps, PMC/Scav/Co-op extracts, map-to-map transits, multi-floor switching, and optional automatic map switching from Tarkov's `Logs\` folder.

---

## Features

- **Dynamic Heading-Up GPS Mode:** Automatically rotates the map around your player position whenever you ping—so **straight ahead in-game is always straight UP on screen**, with counter-rotated upright labels, a live rotating North compass rose, and manual `↺ / N / ↻` rotation.
- **Satellite Aerial & Vector Floor Maps (`tarkov.dev`):** Toggle instantaneously between real top-down **Satellite** terrain imagery and crisp **Vector** indoor floor plans (`Ground`, `2nd Floor`, `3rd Floor`, `Underground`/`Bunkers`) across **Customs, Shoreline, Woods, Interchange, Reserve, Streets of Tarkov, Lighthouse, Ground Zero, Factory, and Terminal**.
- **3 Switchable Visual Themes:** **Topo** (military topographical tablet HUD), **NVG** (phosphor night-vision green), and **Glass** (translucent dark obsidian).
- **PvE-Exclusive Tactical Suite (`json.tarkov.dev/pve/maps`):**
  - **PvE Boss Roster & Zones:** Live PvE spawn chances (`%`), escorts, and exact spawn zones on the map (Sanitar, The Goons, Partisan, Cultists, Reshala, Killa, Tagilla, Shturman, Glukhar, Kaban, Kollontay, AI PMCs).
  - **Minefields & Sniper Hazards:** Red dashed danger polygons for landmines, claymores, and sniper borders.
  - **Keyed Rooms & Power Switches:** Toggleable pins showing exact English key names and power switches.
  - **PvE Raid Countdown Timer & Nearest Extract:** Auto-detects `Session mode: Pve` and starts the map's exact countdown timer from `Logs\`, plus calculates distance, bearing, and an optional guide line to your closest extract.
  - **Custom Tactical Pins:** Click **+ Pin** or **Shift+Click** anywhere on the map to mark loot bodies, quest items, or danger spots with live distance & bearing.
- **Exits & Map Transits:** Color-coded **PMC (emerald)**, **Scav (amber)**, **Shared/Co-op (cyan)** extracts and **Map Transits (violet `⇄`)** with one-click faction filters and hover distance/bearing tooltips.
- **Auto-Map Switching (`Logs\` Watcher) & Auto-Delete Screenshots:** Passively reads Tarkov's `application_*.log` to auto-switch maps and clear old raid trails, plus optional auto-deletion of processed raid PNGs.
- **100% Local & Zero Uploads:** Runs directly inside Chrome/Edge/Brave or via a local Node.js server. Screenshots never leave your PC.

---

## How to Use (For Players — Zero-Install Web App)

> **Browser requirement:** Open the hosted link in **Chrome, Edge, Brave, Opera, or Arc** (Firefox and Safari do not support the File System Access API for local folder watching).

### Step 1: Fix Tarkov's Screenshot Keybind (Windows 11)
On Windows 11, pressing `PrtScn` is often intercepted by **Snipping Tool** or **OneDrive**, which saves plain screenshots into `Pictures\Screenshots` **without Tarkov coordinates**.

1. Open **Escape from Tarkov** → **Settings** → **Controls**.
2. Scroll to **Screenshot** and bind it to a free key (e.g. `F11`, `Insert`, `Scroll Lock`, or a **mouse side button**).
3. Press that key once in-game so Tarkov creates `Documents\Escape from Tarkov\Screenshots`.

### Step 2: Connect Your Screenshots Folder
1. Open the EFT Radar web app in Chrome, Edge, or Brave.
2. Click **Select Folder** and pick:
   ```text
   Documents\Escape from Tarkov\Screenshots
   ```
   *(On future visits, click **Reconnect** to re-authorize in one click.)*
3. *(Optional)* Toggle **Auto-Del** ON in the top bar so processed raid screenshots are deleted automatically and don't fill up your drive.

### Step 3: *(Optional)* Connect Tarkov `Logs` for Auto-Map Switching
1. Open the **Watcher** tab in the right-hand panel.
2. Click **Select Logs Folder** and pick your Tarkov install's `Logs` folder:
   - **Steam:** `C:\Program Files (x86)\Steam\steamapps\common\Escape from Tarkov\build\Logs`
   - **BSG Launcher:** `C:\Battlestate Games\Escape from Tarkov\Logs` (or `C:\Battlestate Games\EFT\Logs`)
3. Whenever you load into a raid, the map switches automatically and clears your previous raid's breadcrumb trail. *(If you skip this step, simply pick your map from the top **MAP** dropdown.)*

### Step 4: Drop Position Pings In-Raid
- **One screenshot = one GPS ping.** Escape from Tarkov only writes coordinates into the filename when you press your Screenshot key inside an online or offline raid (menu/hideout screenshots do not include coordinates and are safely ignored).
- Tap your Screenshot key whenever you spawn, cross a landmark, or want to check direction and distance to your extracts.
- Use the bottom-left **EXITS** pills (`PMC`, `Scav`, `Co-op`, `Transit`) to filter exits for your current raid.

---

## Running Locally with Node.js (Full Local Server Mode)

If you prefer running the local Node.js + Express + WebSocket backend (auto-detects Steam/BSG Tarkov `Logs` and watches folders in the background with `chokidar`):

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or newer

### Setup & Commands
```bash
# 1. Install dependencies
npm install

# 2. Start the local server (http://127.0.0.1:3000)
npm start
```

Open `http://127.0.0.1:3000` in your browser, go to the **Watcher** tab, and click **Tarkov Documents** → **Apply**.

#### Useful Scripts
```bash
# Re-sync latest vector maps, bounds, extracts & transits from tarkov.dev
npm run sync-maps

# Drop simulated Tarkov screenshots into ./test-screenshots for testing
npm run simulate -- --clean --interval 1200

# Run filename parser & log parser unit tests
npm test
```

*(Tip: You can preview static Browser Direct Mode locally without deploying by opening `http://127.0.0.1:3000/?mode=browser`.)*

---

## Deploying Your Own Copy

Everything required for static hosting is self-contained inside the `public/` folder (no build step required):

### GitHub Pages (Included Workflow)
1. Push this repository to GitHub on the `main` branch.
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. The included [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) workflow automatically deploys `public/` on every push to `main`.

### Cloudflare Pages
- Create a Pages project from this repo (or drag-and-drop the `public/` folder via Direct Upload).
- **Build command:** *(leave empty)* · **Build output directory:** `public`

### Vercel
- Import this repo into [Vercel](https://vercel.com) or run `npx vercel` — `vercel.json` is already preconfigured with `"outputDirectory": "public"`.

---

## Safety, Privacy & License

- **Anti-Cheat Safety (BattlEye):** 100% passive. Only reads screenshot filenames and plain-text `.log` files on disk—never reads game memory, injects DLLs, or intercepts network traffic. **Keep screenshots manual** (do not use automated key-pressing macros).
- **Privacy:** Zero telemetry, zero analytics, zero file uploads.
- **Map Attribution (`CC BY-NC-SA 4.0`):** Interactive SVG maps, bounds, extracts, and transits are sourced from [tarkov.dev](https://tarkov.dev/) and [the-hideout/tarkov-dev-svg-maps](https://github.com/the-hideout/tarkov-dev-svg-maps) under **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0)**. Keep attribution intact and keep any hosted instance **non-commercial** (no ads or paywalls).
- **Disclaimer:** Escape from Tarkov is a trademark of Battlestate Games. This is an independent, non-commercial community tool.
