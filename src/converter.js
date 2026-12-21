/* Conversion data and pure logic. No DOM access, so it can be tested in Node.
   Loaded in the window as a plain script (window.Converter) and in tests with require(). */
(function (root) {
  'use strict';

  // Exact definitions. Linear units hold a factor relative to the category's base unit.
  const LB = 0.45359237;          // kg, exact
  const G0 = 9.80665;             // standard gravity, m/s², exact
  const LBF = 4.4482216152605;    // N  (LB × G0)
  const IN = 0.0254;              // m, exact

  const categories = {
    mass: {
      label: 'Mass', base: 'kg', defaults: ['kg', 'lb'],
      list: {
        mg:  { name: 'Milligrams',   singular: 'milligram',   symbol: 'mg',   factor: 1e-6 },
        g:   { name: 'Grams',        singular: 'gram',        symbol: 'g',    factor: 1e-3 },
        kg:  { name: 'Kilograms',    singular: 'kilogram',    symbol: 'kg',   factor: 1 },
        t:   { name: 'Tonnes',       singular: 'tonne',       symbol: 't',    factor: 1000 },
        ct:  { name: 'Carats',       singular: 'carat',       symbol: 'ct',   factor: 0.0002 },
        oz:  { name: 'Ounces',       singular: 'ounce',       symbol: 'oz',   factor: 0.028349523125 },
        lb:  { name: 'Pounds',       singular: 'pound',       symbol: 'lb',   factor: LB },
        st:  { name: 'Stones',       singular: 'stone',       symbol: 'st',   factor: 6.35029318 },
        dwt: { name: 'Pennyweights', singular: 'pennyweight', symbol: 'dwt',  factor: 0.00155517384 },
        ozt: { name: 'Troy ounces',  singular: 'troy ounce',  symbol: 'oz t', factor: 0.0311034768 }
      }
    },
    length: {
      label: 'Length', base: 'm', defaults: ['ft', 'mm'],
      list: {
        mm: { name: 'Millimeters', singular: 'millimeter', symbol: 'mm', factor: 0.001 },
        cm: { name: 'Centimeters', singular: 'centimeter', symbol: 'cm', factor: 0.01 },
        m:  { name: 'Meters',      singular: 'meter',      symbol: 'm',  factor: 1 },
        km: { name: 'Kilometers',  singular: 'kilometer',  symbol: 'km', factor: 1000 },
        in: { name: 'Inches',      singular: 'inch',       symbol: 'in', factor: IN },
        ft: { name: 'Feet',        singular: 'foot',       symbol: 'ft', factor: 0.3048 },
        yd: { name: 'Yards',       singular: 'yard',       symbol: 'yd', factor: 0.9144 },
        mi: { name: 'Miles',       singular: 'mile',       symbol: 'mi', factor: 1609.344 }
      }
    },
    // Load cell and crane scale capacities are often given as force.
    force: {
      label: 'Force', base: 'N', defaults: ['kN', 'kgf'],
      list: {
        N:    { name: 'Newtons',         singular: 'newton',          symbol: 'N',    factor: 1 },
        kN:   { name: 'Kilonewtons',     singular: 'kilonewton',      symbol: 'kN',   factor: 1000 },
        kgf:  { name: 'Kilogram-force',  singular: 'kilogram-force',  symbol: 'kgf',  factor: G0 },
        tf:   { name: 'Tonne-force',     singular: 'tonne-force',     symbol: 'tf',   factor: G0 * 1000 },
        lbf:  { name: 'Pound-force',     singular: 'pound-force',     symbol: 'lbf',  factor: LBF },
        klbf: { name: 'Kilopound-force', singular: 'kilopound-force', symbol: 'klbf', factor: LBF * 1000 }
      }
    },
    pressure: {
      label: 'Pressure', base: 'Pa', defaults: ['bar', 'psi'],
      list: {
        Pa:   { name: 'Pascals',      singular: 'pascal',      symbol: 'Pa',  factor: 1 },
        kPa:  { name: 'Kilopascals',  singular: 'kilopascal',  symbol: 'kPa', factor: 1000 },
        MPa:  { name: 'Megapascals',  singular: 'megapascal',  symbol: 'MPa', factor: 1e6 },
        mbar: { name: 'Millibars',    singular: 'millibar',    symbol: 'mbar', factor: 100 },
        bar:  { name: 'Bars',         singular: 'bar',         symbol: 'bar', factor: 1e5 },
        psi:  { name: 'Pounds per square inch', singular: 'pound per square inch', symbol: 'psi', factor: LBF / (IN * IN) },
        kgfcm2: { name: 'Kilogram-force per cm²', singular: 'kilogram-force per cm²', symbol: 'kgf/cm²', factor: G0 * 1e4 },
        atm:  { name: 'Atmospheres',  singular: 'atmosphere',  symbol: 'atm', factor: 101325 },
        mmHg: { name: 'Millimeters of mercury', singular: 'millimeter of mercury', symbol: 'mmHg', factor: 133.322387415 }
      }
    },
    // Not a linear scale: converted through kelvin with toBase / fromBase.
    temperature: {
      label: 'Temp', base: 'K', defaults: ['C', 'F'], allowNegative: true,
      list: {
        C: { name: 'Celsius',    singular: 'degree Celsius',    plural: 'degrees Celsius',    symbol: '°C', toBase: (v) => v + 273.15, fromBase: (k) => k - 273.15 },
        F: { name: 'Fahrenheit', singular: 'degree Fahrenheit', plural: 'degrees Fahrenheit', symbol: '°F', toBase: (v) => (v + 459.67) * 5 / 9, fromBase: (k) => k * 9 / 5 - 459.67 },
        K: { name: 'Kelvin',     singular: 'kelvin',            plural: 'kelvins',            symbol: 'K',  toBase: (v) => v, fromBase: (k) => k }
      }
    },
    volume: {
      label: 'Volume', base: 'm³', defaults: ['L', 'galUS'],
      list: {
        mL:    { name: 'Milliliters',        singular: 'milliliter',       symbol: 'mL',     factor: 1e-6 },
        L:     { name: 'Liters',             singular: 'liter',            symbol: 'L',      factor: 1e-3 },
        m3:    { name: 'Cubic meters',       singular: 'cubic meter',      symbol: 'm³',     factor: 1 },
        in3:   { name: 'Cubic inches',       singular: 'cubic inch',       symbol: 'in³',    factor: IN * IN * IN },
        ft3:   { name: 'Cubic feet',         singular: 'cubic foot',       symbol: 'ft³',    factor: 0.028316846592 },
        flozUS:{ name: 'US fluid ounces',    singular: 'US fluid ounce',   symbol: 'US fl oz', factor: 2.95735295625e-5 },
        galUS: { name: 'US gallons',         singular: 'US gallon',        symbol: 'US gal', factor: 0.003785411784 },
        galUK: { name: 'UK gallons',         singular: 'UK gallon',        symbol: 'UK gal', factor: 0.00454609 }
      }
    },
    area: {
      label: 'Area', base: 'm²', defaults: ['m2', 'ft2'],
      list: {
        mm2:  { name: 'Square millimeters', singular: 'square millimeter', symbol: 'mm²', factor: 1e-6 },
        cm2:  { name: 'Square centimeters', singular: 'square centimeter', symbol: 'cm²', factor: 1e-4 },
        m2:   { name: 'Square meters',      singular: 'square meter',      symbol: 'm²',  factor: 1 },
        ha:   { name: 'Hectares',           singular: 'hectare',           symbol: 'ha',  factor: 1e4 },
        km2:  { name: 'Square kilometers',  singular: 'square kilometer',  symbol: 'km²', factor: 1e6 },
        in2:  { name: 'Square inches',      singular: 'square inch',       symbol: 'in²', factor: IN * IN },
        ft2:  { name: 'Square feet',        singular: 'square foot',       symbol: 'ft²', factor: 0.09290304 },
        yd2:  { name: 'Square yards',       singular: 'square yard',       symbol: 'yd²', factor: 0.83612736 },
        ac:   { name: 'Acres',              singular: 'acre',              symbol: 'ac',  factor: 4046.8564224 }
      }
    }
  };

  const scaleUnits = ['mg', 'g', 'kg', 't', 'lb', 'oz'];
  const ABSOLUTE_ZERO_K = 0;

  // Removes floating-point noise (e.g. 0.3048 / 0.0254 = 12.000000000000002).
  const clean = (n) => (n === 0 ? 0 : Number(n.toPrecision(12)));

  /** Parses user input. Returns { value } or { error }. */
  function parseAmount(raw, { allowNegative = false } = {}) {
    const text = String(raw ?? '').trim();
    const v = Number(text);
    if (text === '' || !Number.isFinite(v)) return { error: 'Please enter a valid number.' };
    if (!allowNegative && v < 0) return { error: 'Please enter a positive amount.' };
    return { value: v };
  }

  /** Converts value between two unit keys of a category. Returns { value } or { error }. */
  function convert(categoryKey, value, fromKey, toKey) {
    const cat = categories[categoryKey];
    if (!cat) throw new Error(`Unknown category: ${categoryKey}`);
    const from = cat.list[fromKey], to = cat.list[toKey];
    if (!from || !to) throw new Error(`Unknown unit: ${fromKey} or ${toKey}`);
    if (from.toBase) {
      const k = from.toBase(value);
      if (k < ABSOLUTE_ZERO_K - 1e-9) return { error: 'That is below absolute zero.' };
      return { value: clean(to.fromBase(k)) };
    }
    return { value: clean((value * from.factor) / to.factor) };
  }

  /** Capacity ÷ readability for a scale, both as mass units. */
  function scaleDivisions(capacity, capUnit, readability, readUnit) {
    const m = categories.mass.list;
    if (capacity === 0) return { error: 'Capacity must be more than zero.', field: 'capacity' };
    if (readability === 0) return { error: 'Readability must be more than zero.', field: 'readability' };
    const capKg = capacity * m[capUnit].factor, rdKg = readability * m[readUnit].factor;
    if (rdKg >= capKg) return { error: 'Readability must be smaller than the capacity.', field: 'readability' };
    return { divisions: clean(capKg / rdKg), stepPercent: clean((rdKg / capKg) * 100) };
  }

  // ---- Formatting --------------------------------------------------------
  const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  const nfCache = new Map();
  function nf(opts) {
    const key = JSON.stringify(opts);
    if (!nfCache.has(key)) nfCache.set(key, new Intl.NumberFormat('en-US', opts));
    return nfCache.get(key);
  }
  function scientific(n, sig) {
    const [mantissa, exp] = n.toExponential(sig - 1).split('e');
    const m = String(Number(mantissa)), e = String(Number(exp));
    return { display: `${m} × 10${e.replace(/./g, (c) => SUP[c] || c)}`, plain: `${m}e${e}` };
  }

  /**
   * Formats a number for display and for copying.
   * decimals: 'auto' (up to `sig` significant digits) or a whole number of decimal places.
   * Very large or very small values use scientific notation, so nothing rounds to 0.
   */
  function formatNumber(n, decimals = 'auto', sig = 12) {
    if (n === 0 || Object.is(n, -0)) return { display: '0', plain: '0' };
    const abs = Math.abs(n);
    if (decimals === 'auto') {
      if (abs < 1e-6 || abs >= 1e15) return scientific(n, Math.min(sig, 7));
      return { display: nf({ maximumSignificantDigits: sig }).format(n), plain: nf({ maximumSignificantDigits: sig, useGrouping: false }).format(n) };
    }
    const d = Number(decimals);
    if (abs >= 1e15) return scientific(n, Math.max(d, 1) + 1);
    // A real value that would round to 0 at this setting is shown with a few significant digits instead.
    if (abs < 0.5 * Math.pow(10, -d)) return formatNumber(n, 'auto', Math.max(d, 1) + 2);
    // Display and copy come from the same rounding, so they always agree.
    const opts = { minimumFractionDigits: d, maximumFractionDigits: d };
    return { display: nf(opts).format(n), plain: nf({ ...opts, useGrouping: false }).format(n) };
  }

  function unitWord(u, n) {
    if (Math.abs(n) === 1) return u.singular;
    return u.plural || u.name.charAt(0).toLowerCase() + u.name.slice(1);
  }

  // ---- History (newest first, capped) --------------------------------------
  const HISTORY_LIMIT = 15;
  function addToHistory(list, entry, limit = HISTORY_LIMIT) {
    const items = Array.isArray(list) ? list : [];
    if (items[0] && items[0].key === entry.key) return items.slice(0, limit);
    return [entry, ...items].slice(0, limit);
  }

  const api = { categories, scaleUnits, parseAmount, convert, scaleDivisions, formatNumber, unitWord, addToHistory, HISTORY_LIMIT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Converter = api;
})(typeof window !== 'undefined' ? window : globalThis);
