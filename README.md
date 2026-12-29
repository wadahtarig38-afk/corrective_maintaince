# Corrective Maintenance – Ultrasound Virtual Lab (standalone)

The Corrective Maintenance section of the Virtual Medical Imaging Lab as its own static site.
It opens directly: no welcome screen, lab selection or parts list. No build step and no internet connection needed.

## Run with VS Code Live Server
1. Unzip, then in VS Code choose File > Open Folder and pick `Corrective-Maintenance-Standalone`.
2. Install the "Live Server" extension (Ritwick Dey).
3. Right-click `index.html` > "Open with Live Server".

Without VS Code: `python -m http.server 8000` in this folder, then open http://localhost:8000
Do not double-click `index.html`: browsers block JavaScript modules on `file://`.

## Publish on GitHub Pages
1. Create a new repository and upload the CONTENTS of this folder, so `index.html` is at the top level
   (include the `vendor` folder).
2. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`.

## Contents
- `index.html`, `css/`, `js/`, `images/` - the section
- `vendor/three/` - Three.js r160 (MIT licence), previously loaded from a CDN

Keyboard Maintenance, Trackball Maintenance and Image Processing are not menu entries. They are included because
Corrective Maintenance opens them from its own buttons; "Back to Corrective Maintenance" returns.

## Changes compared with the original lab
- `index.html`: no welcome screen, device tabs or parts list; local Three.js.
- `js/main.js`: reduced to the items and functions this section uses; opens Corrective Maintenance on load.
- `js/corrective.js`: removed four buttons that led to other sections (Probe Check, Power Supply Maintenance,
  Signal Processing, Preventive Maintenance) on the "Relation to other parts" tab.
- `js/viewbar.js` (new): the "Full-screen 3D view" button, without the M-Mode and Probe Movement lab buttons.
- `css/standalone.css` (new): the few top-bar and layout rules taken from `css/nav.css`.
- `js/fansim.js`: the fan repair steps are no longer locked; pressing a step runs the earlier ones first. The step list is hidden while the hand is working.
- All other `js/`, `css/style.css` and `images/` files are unchanged copies.
