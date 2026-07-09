# NameIt

NameIt is a Figma plugin for generating clean icon documentation pages from selected SVG icons, components, instances, frames, or groups.

It creates labeled documentation cards, supports live preview settings, can organize icons into sections, and shows real generation progress for larger icon sets.

## Features

- Generate documentation from selected icons and components
- Live preview for text size, font weight, vertical gap, stroke width, text color, and icon color
- Optional section organization based on detected icon families
- Real progress feedback during generation
- Defaults reset on every plugin open for a predictable starting point

## Requirements

- Node.js 24 or later
- npm
- Figma Desktop or Figma in the browser

## Scripts

```bash
npm run dev
```

Builds the plugin in watch mode while developing.

```bash
npm run build
```

Type-checks the source files and creates the production plugin files in `dist/`.

## Loading the Plugin in Figma

1. Run `npm run build`.
2. In Figma, open **Plugins > Development > Import plugin from manifest...**.
3. Select `manifest.json` from this project.
