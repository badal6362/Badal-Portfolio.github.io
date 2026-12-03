# Badal Kumar B (`@badal6362`) — Starred Repository Portfolio

An interactive, accessible portfolio showcasing all 9 starred flagship repositories from [github.com/badal6362](https://github.com/badal6362?tab=stars).

## Features

- **Curated + Live GitHub Sync**: Instant first paint with verified metadata for all 9 starred repositories plus a **Sync GitHub** button (`https://api.github.com/users/badal6362/starred`) with 30-minute local caching.
- **Domain Pillars & Filtering**: Filter by engineering pillar (`Web3 & AI`, `Data & Analytics`, `Full-Stack & Java`, `Web Apps`, `Mobile`), primary language, keyword search (`/` shortcut), and sort order.
- **Architecture Deep-Dive Modal**: Native `<dialog>` modal with system architecture pipeline steps, engineering highlights, language byte breakdown, and one-click `git clone` copy.
- **Light & Dark Theme**: System-aware `color-scheme: light dark` with `light-dark()` tokens and persistent manual override.

## Local Preview

```powershell
npx serve .
```

## Deploy

### Option 1: GitHub Pages (Recommended)
1. Create a public GitHub repository named `badal6362.github.io` (or `starred-portfolio`).
2. Push this `main` branch:
   ```powershell
   git remote add origin https://github.com/badal6362/badal6362.github.io.git
   git push -u origin main
   ```
3. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions** (uses `.github/workflows/deploy-pages.yml`).

### Option 2: Firebase Hosting
```powershell
npx -y firebase-tools@latest login
npx -y firebase-tools@latest init hosting
npx -y firebase-tools@latest deploy --only hosting
```
