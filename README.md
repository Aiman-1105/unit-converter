# Unit Converter

A small Electron desktop app by Qatar Scales for exact unit conversions and scale division calculations. It opens at roughly the size of the Windows Calculator.

## Features

- **Mass, Length, Force, Pressure, Temperature, Volume and Area** conversions using exact international definitions (for example 1 lb = 0.45359237 kg, 1 kgf = 9.80665 N, 1 US gal = 3.785411784 L)
- **Scale** tab: enter a scale's capacity and readability to get its number of divisions and the size of each step as a share of capacity
- **Decimal places**: Auto (up to 12 significant digits) or a fixed 0, 2, 3 or 4 places; very small and very large results switch to scientific notation so nothing rounds to zero
- **Past conversions**: the last 15 results, newest first, each with its own copy button; kept between launches
- **Keep on top**: pin the window above other apps while you work
- Swap From and To, copy the result, full keyboard support (arrow keys move between tabs, Enter converts, Escape closes past conversions)
- Qatar Scales branding with a sky blue theme, burgundy main buttons, IBM Plex Sans and Inter, and subtle motion that turns off when Windows is set to reduce animations

## Screenshot

![Unit Converter](screenshots/screenshot.png)

## Requirements

Node.js 22.12 or newer (needed by Electron 45).

## Installation

```bash
git clone https://github.com/aiman-1105/unit-converter.git
cd unit-converter
npm install
npm start
```

## Tests

```bash
npm test
```

Checks every unit factor against its official definition, every unit pair in both directions, temperature, input checks, scale divisions, number formatting and the 15-item history limit.

## Windows installer (.exe)

**Easiest:** on GitHub, open **Actions → Build Windows installer → Run workflow**. When it finishes, download `Unit-Converter-Windows-Installer` from the run page. It contains `Qatar-Scales-Unit-Converter-Setup-<version>.exe`.

**On a Windows PC:**

```bash
npm install
npm run dist
```

The installer is created in the `dist` folder. It installs for the current user (no admin needed) and adds Desktop and Start menu shortcuts with the Qatar Scales icon.

The installer isn't code-signed, so Windows SmartScreen may show "Windows protected your PC". Click **More info → Run anyway**.

## Project layout

- `main.js` – opens the window; secure defaults (context isolation, sandbox, no Node in the page)
- `preload.js` – exposes only "keep on top" and "copy" to the page
- `src/converter.js` – unit data and all conversion maths (no screen code, so it can be tested)
- `src/app.js` – screen behaviour
- `index.html`, `styles.css` – layout and look

## License

This project is licensed under the MIT License. See the LICENSE file for details.
