/**
 * Thickness tolerances for the coil the line actually runs.
 *
 * Pure functions only: no React, no UI, no storage. Every number here is copied
 * from a published table, and the citation travels with the number so the page
 * can show where it came from.
 *
 * Painted galvanised steel (PPGI) and painted Al-Zn steel (PPGL):
 *   base metal to EN 10346, dimensional tolerances to EN 10143:2006.
 *   EN 10346 clause 7.12: "The requirements of EN 10143 shall apply."
 *   EN 10143:2006 Tables 1-4 give the thickness tolerances, normal and special
 *   (S), for three nominal width bands and four grade classes.
 *   DX51D has no specified minimum proof strength, so EN 10143 clause 6.2 sends
 *   it to Table 2 by name: "In the case of products for which no yield strength
 *   is specified, the tolerances specified in Table 2 for the grades DX51D and
 *   S550GD ... apply".
 *
 * Painted aluminium (PPAL): EN 1396 sends dimensional tolerances to EN 485-4.
 *   That table is NOT entered here. The lookup returns 'table_pending' instead
 *   of a number, because a guessed aluminium tolerance is worse than none.
 *
 * Two things the operator has to know, both stated on screen by the component:
 *   - the tolerance is on the metal, not on the painted gauge. EN 10143 3.1:
 *     nominal thickness "includes both substrate and coating" for the hot-dip
 *     coated product, so the zinc is inside the band; the organic paint system
 *     (EN 10169) sits on top of it and a gauge on a painted panel reads high by
 *     the paint thickness.
 *   - it is the standard's permitted range, not a customer specification.
 */

export type CoilProduct = 'PPGI' | 'PPGL' | 'PPAL';

export type SteelTableId = 1 | 2 | 3 | 4;

export type ToleranceClass = 'normal' | 'special';

/** EN 10143 6.2: Z450 and Z600 coatings widen the table tolerance by 0.01 mm. */
export type CoatingMass = 'standard' | 'heavy';

/** Tolerance per width band, in the order of WIDTH_BAND_LABELS. */
type Band = readonly [number, number, number];

export const WIDTH_BAND_LABELS = [
  '≤ 1200 mm',
  '1200 < w ≤ 1500 mm',
  '> 1500 mm',
] as const;

interface SteelToleranceRow {
  /** Upper bound of the row, inclusive, in mm. */
  upTo: number;
  normal: Band;
  special: Band;
}

export interface SteelToleranceTable {
  id: SteelTableId;
  /** The grade class, exactly as EN 10143 heads the table. */
  gradeClass: string;
  /** Grades EN 10143 names for this table, or the class examples. */
  namedGrades: string;
  /** Lowest nominal thickness the table covers, in mm. */
  minThickness: number;
  /** True when the lowest row starts at minThickness itself (0,35 ≤ t ≤ 0,40). */
  minInclusive: boolean;
  rows: readonly SteelToleranceRow[];
}

const STEEL_TABLES: Record<SteelTableId, SteelToleranceTable> = {
  1: {
    id: 1,
    gradeClass: 'Re or Rp0,2 < 260 MPa',
    namedGrades: 'e.g. S220GD, S250GD',
    minThickness: 0.2,
    minInclusive: false,
    rows: [
      { upTo: 0.4, normal: [0.04, 0.05, 0.06], special: [0.03, 0.035, 0.04] },
      { upTo: 0.6, normal: [0.04, 0.05, 0.06], special: [0.035, 0.04, 0.045] },
      { upTo: 0.8, normal: [0.05, 0.06, 0.07], special: [0.04, 0.045, 0.05] },
      { upTo: 1.0, normal: [0.06, 0.07, 0.08], special: [0.045, 0.05, 0.06] },
      { upTo: 1.2, normal: [0.07, 0.08, 0.09], special: [0.05, 0.06, 0.07] },
      { upTo: 1.6, normal: [0.1, 0.11, 0.12], special: [0.06, 0.07, 0.08] },
      { upTo: 2.0, normal: [0.12, 0.13, 0.14], special: [0.07, 0.08, 0.09] },
      { upTo: 2.5, normal: [0.14, 0.15, 0.16], special: [0.09, 0.1, 0.11] },
      { upTo: 3.0, normal: [0.17, 0.17, 0.18], special: [0.11, 0.12, 0.13] },
      { upTo: 5.0, normal: [0.2, 0.2, 0.21], special: [0.15, 0.16, 0.17] },
      { upTo: 6.5, normal: [0.22, 0.22, 0.23], special: [0.17, 0.18, 0.19] },
    ],
  },
  2: {
    id: 2,
    gradeClass: '260 MPa ≤ Rp0,2 < 360 MPa',
    namedGrades: 'DX51D, S550GD, S280GD, S320GD',
    minThickness: 0.2,
    minInclusive: false,
    rows: [
      { upTo: 0.4, normal: [0.05, 0.06, 0.07], special: [0.035, 0.04, 0.045] },
      { upTo: 0.6, normal: [0.05, 0.06, 0.07], special: [0.04, 0.045, 0.05] },
      { upTo: 0.8, normal: [0.06, 0.07, 0.08], special: [0.045, 0.05, 0.06] },
      { upTo: 1.0, normal: [0.07, 0.08, 0.09], special: [0.05, 0.06, 0.07] },
      { upTo: 1.2, normal: [0.08, 0.09, 0.11], special: [0.06, 0.07, 0.08] },
      { upTo: 1.6, normal: [0.11, 0.13, 0.14], special: [0.07, 0.08, 0.09] },
      { upTo: 2.0, normal: [0.14, 0.15, 0.16], special: [0.08, 0.09, 0.11] },
      { upTo: 2.5, normal: [0.16, 0.17, 0.18], special: [0.11, 0.12, 0.13] },
      { upTo: 3.0, normal: [0.19, 0.2, 0.2], special: [0.13, 0.14, 0.15] },
      { upTo: 5.0, normal: [0.22, 0.24, 0.25], special: [0.17, 0.18, 0.19] },
      { upTo: 6.5, normal: [0.24, 0.25, 0.26], special: [0.19, 0.2, 0.21] },
    ],
  },
  3: {
    id: 3,
    gradeClass: '360 MPa ≤ Rp0,2 ≤ 420 MPa',
    namedGrades: 'e.g. S420GD',
    minThickness: 0.35,
    minInclusive: true,
    rows: [
      { upTo: 0.4, normal: [0.05, 0.06, 0.07], special: [0.04, 0.045, 0.05] },
      { upTo: 0.6, normal: [0.06, 0.07, 0.08], special: [0.045, 0.05, 0.06] },
      { upTo: 0.8, normal: [0.07, 0.08, 0.09], special: [0.05, 0.06, 0.07] },
      { upTo: 1.0, normal: [0.08, 0.09, 0.11], special: [0.06, 0.07, 0.08] },
      { upTo: 1.2, normal: [0.1, 0.11, 0.12], special: [0.07, 0.08, 0.09] },
      { upTo: 1.6, normal: [0.13, 0.14, 0.16], special: [0.08, 0.09, 0.11] },
      { upTo: 2.0, normal: [0.16, 0.17, 0.19], special: [0.09, 0.11, 0.12] },
      { upTo: 2.5, normal: [0.18, 0.2, 0.21], special: [0.12, 0.13, 0.14] },
      { upTo: 3.0, normal: [0.22, 0.22, 0.23], special: [0.14, 0.15, 0.16] },
      { upTo: 5.0, normal: [0.22, 0.24, 0.25], special: [0.17, 0.18, 0.19] },
      { upTo: 6.5, normal: [0.24, 0.25, 0.26], special: [0.19, 0.2, 0.21] },
    ],
  },
  4: {
    id: 4,
    gradeClass: '420 MPa < Rp0,2 ≤ 900 MPa',
    namedGrades: 'e.g. S450GD, S500GD',
    minThickness: 0.35,
    minInclusive: false,
    rows: [
      { upTo: 0.4, normal: [0.06, 0.07, 0.08], special: [0.045, 0.05, 0.06] },
      { upTo: 0.6, normal: [0.06, 0.08, 0.09], special: [0.05, 0.06, 0.07] },
      { upTo: 0.8, normal: [0.07, 0.09, 0.11], special: [0.06, 0.07, 0.08] },
      { upTo: 1.0, normal: [0.09, 0.11, 0.12], special: [0.07, 0.08, 0.09] },
      { upTo: 1.2, normal: [0.11, 0.13, 0.14], special: [0.08, 0.09, 0.11] },
      { upTo: 1.6, normal: [0.15, 0.16, 0.18], special: [0.09, 0.11, 0.12] },
      { upTo: 2.0, normal: [0.18, 0.19, 0.21], special: [0.11, 0.12, 0.14] },
      { upTo: 2.5, normal: [0.21, 0.22, 0.24], special: [0.14, 0.15, 0.17] },
      { upTo: 3.0, normal: [0.24, 0.25, 0.26], special: [0.17, 0.18, 0.19] },
      { upTo: 5.0, normal: [0.26, 0.27, 0.28], special: [0.23, 0.24, 0.26] },
      { upTo: 6.5, normal: [0.28, 0.29, 0.3], special: [0.25, 0.26, 0.28] },
    ],
  },
};

export const STEEL_TABLE_OPTIONS = ([1, 2, 3, 4] as SteelTableId[]).map((id) => {
  const table = STEEL_TABLES[id];
  return { id: table.id, gradeClass: table.gradeClass, namedGrades: table.namedGrades };
});

export const STEEL_TABLES_MAX_THICKNESS = 6.5;
export const EN10346_MAX_THICKNESS = 3.0;
/** EN 10143 6.2: Z450 and Z600 add 0.01 mm to the table tolerance. */
export const HEAVY_COATING_ADDITION = 0.01;

export interface ToleranceInput {
  product: CoilProduct;
  /** Nominal thickness, mm, as typed. */
  thickness: number;
  /** Nominal width, mm. */
  width: number;
  /** EN 10143 table, i.e. the grade class. Steel products only. */
  table: SteelTableId;
  toleranceClass: ToleranceClass;
  coatingMass: CoatingMass;
}

export interface ToleranceBand {
  status: 'ok';
  standard: 'EN 10143:2006';
  tableRef: string;
  gradeClass: string;
  namedGrades: string;
  rowLabel: string;
  widthBand: number;
  widthBandLabel: string;
  toleranceClass: ToleranceClass;
  /** Tolerance applied, mm, coating addition included. */
  tolerance: number;
  /** Coating addition folded into `tolerance`, mm. */
  coatingAdd: number;
  min: number;
  max: number;
  /** True when the thickness is at or above the top of EN 10346's range. */
  beyondEn10346: boolean;
  notes: string[];
}

export interface ToleranceUnavailable {
  status: 'out_of_range' | 'table_pending' | 'no_input';
  standard: string;
  reason: string;
  coverage?: string;
}

export type ToleranceResult = ToleranceBand | ToleranceUnavailable;

const round = (value: number, places = 3) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

const formatMm = (value: number) => value.toFixed(2);

/** Width band index: 0 = ≤1200, 1 = 1200 < w ≤ 1500, 2 = > 1500. */
export const widthBandFor = (width: number): number => {
  if (width > 1500) return 2;
  if (width > 1200) return 1;
  return 0;
};

const widthBandLabelFor = (width: number): string => {
  const band = widthBandFor(width);
  if (width <= 0) return `${WIDTH_BAND_LABELS[band]} (width not entered)`;
  return WIDTH_BAND_LABELS[band];
};

/**
 * Thickness tolerance for one coil, or the reason there is none to show.
 *
 * Nothing is extrapolated: a thickness the table does not cover comes back as
 * 'out_of_range' with the coverage printed, and aluminium comes back as
 * 'table_pending'.
 */
export const thicknessTolerance = (input: ToleranceInput): ToleranceResult => {
  const { product, thickness, width, toleranceClass, coatingMass } = input;

  if (product === 'PPAL') {
    return {
      status: 'table_pending',
      standard: 'EN 1396 → EN 485-4',
      reason:
        'Painted aluminium: EN 1396 sends the dimensional tolerances to EN 485-4, and that table is not entered in the app yet.',
    };
  }

  if (!Number.isFinite(thickness) || thickness <= 0) {
    return {
      status: 'no_input',
      standard: 'EN 10143:2006',
      reason: 'Enter a nominal thickness to see its tolerance.',
    };
  }

  const table = STEEL_TABLES[input.table] ?? STEEL_TABLES[2];
  const tableRef = `Table ${table.id}`;
  const coverage = `${table.minInclusive ? '≥' : '>'} ${formatMm(table.minThickness)} mm to ≤ ${formatMm(
    STEEL_TABLES_MAX_THICKNESS,
  )} mm`;

  const belowCoverage = table.minInclusive
    ? thickness < table.minThickness
    : thickness <= table.minThickness;

  if (belowCoverage || thickness > STEEL_TABLES_MAX_THICKNESS) {
    return {
      status: 'out_of_range',
      standard: 'EN 10143:2006',
      reason: belowCoverage
        ? `EN 10143 ${tableRef} starts at ${formatMm(table.minThickness)} mm${
            table.minInclusive ? ' (inclusive)' : ' (exclusive)'
          } for this grade class. ${formatMm(thickness)} mm is below it, so the standard gives no tolerance.`
        : `EN 10143 ${tableRef} stops at ${formatMm(STEEL_TABLES_MAX_THICKNESS)} mm. ${formatMm(
            thickness,
          )} mm is above it, so the standard gives no tolerance.`,
      coverage,
    };
  }

  const row = table.rows.find((candidate) => thickness <= candidate.upTo);
  if (!row) {
    return {
      status: 'out_of_range',
      standard: 'EN 10143:2006',
      reason: `No row of EN 10143 ${tableRef} covers ${formatMm(thickness)} mm.`,
      coverage,
    };
  }

  const band = widthBandFor(width);
  const base = toleranceClass === 'special' ? row.special[band] : row.normal[band];
  const coatingAdd = coatingMass === 'heavy' ? HEAVY_COATING_ADDITION : 0;
  const tolerance = round(base + coatingAdd, 3);

  const rowStart = table.rows[table.rows.indexOf(row) - 1];
  const lower = rowStart
    ? `${formatMm(rowStart.upTo)} < t ≤ ${formatMm(row.upTo)}`
    : table.minInclusive
      ? `${formatMm(table.minThickness)} ≤ t ≤ ${formatMm(row.upTo)}`
      : `${formatMm(table.minThickness)} < t ≤ ${formatMm(row.upTo)}`;

  const notes: string[] = [];
  if (coatingAdd > 0) {
    notes.push(
      'EN 10143 clause 6.2: Z450 and Z600 coatings add 0.01 mm to the table tolerance.',
    );
  }
  if (thickness >= EN10346_MAX_THICKNESS) {
    notes.push(
      'EN 10346 covers 0.20 mm ≤ t < 3.0 mm. Above that EN 10143 still tabulates a value, but delivery needs agreement at order.',
    );
  }
  notes.push(
    'EN 10143 footnote a: in the region of a coil weld the tolerance may be up to 50 % wider over 10 m.',
  );

  return {
    status: 'ok',
    standard: 'EN 10143:2006',
    tableRef,
    gradeClass: table.gradeClass,
    namedGrades: table.namedGrades,
    rowLabel: lower,
    widthBand: band,
    widthBandLabel: widthBandLabelFor(width),
    toleranceClass,
    tolerance,
    coatingAdd,
    min: round(thickness - tolerance, 3),
    max: round(thickness + tolerance, 3),
    beyondEn10346: thickness >= EN10346_MAX_THICKNESS,
    notes,
  };
};

/** Which product family a facing material maps to. Stainless has no table here. */
export const productForMaterial = (
  material: string,
  steelProduct: CoilProduct = 'PPGI',
): CoilProduct | null => {
  if (material === 'Steel') return steelProduct === 'PPGL' ? 'PPGL' : 'PPGI';
  if (material === 'Aluminum') return 'PPAL';
  return null;
};