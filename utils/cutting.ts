/**
 * Cutting optimiser: from the lengths on the cutting report to the plan that
 * wastes the least material.
 *
 * Pure functions only: no React, no UI, no storage. Everything the screen shows
 * comes from here, so the numbers on screen and the numbers in the tests can
 * never disagree.
 *
 * THE MODEL
 * A stock row is a length and how many pieces of it he has (the printed report's PCS
 * and Length columns). Cutting a piece of length L down to the target T gives
 * floor(L / T) target pieces and a remainder. The remainder is either an offcut
 * he can still use (at least `minOffcutMm` long) or scrap (shorter than that, so
 * it is thrown away). Nothing here guesses a usable offcut length: with
 * minOffcutMm = 0 every remainder counts as scrap.
 *
 * THE OBJECTIVE
 * Least unusable scrap first, then least total waste (scrap + offcut), because
 * the second one only matters once the material is off the panel. Two plans
 * that tie on both are ordered by how few stock pieces they touch, so a plan
 * that leaves long panels intact wins over one that cuts everything.
 *
 * WHY NOT GREEDY
 * Longest-first is the habit that looks right and is not: it takes the longest
 * panel because it "fits the most", and that panel is usually the one that
 * leaves a 1.5 m stub. `exactPlan` is a dynamic program over the piece count,
 * so it is the true minimum for a single target length, and `greedyPlan` exists
 * beside it only so the screen can show what the habit would have cost.
 *
 * Sizes: the DP is O(panels x piecesNeeded). Callers clamp the request (see
 * MAX_REQUESTED_PIECES); a request past that is answered with the plan for the
 * cap and an issue saying so.
 */

export type StockOrder = 'length-first' | 'pcs-first';

/** A length he has, and how many pieces of it. */
export interface StockRow {
  id: string;
  lengthMm: number;
  pcs: number;
  /** Free text from the report: supplier, film, grade. Not used in the maths. */
  label?: string;
}

export interface CuttingInput {
  rows: StockRow[];
  /** The length he wants to cut down to, mm. */
  targetMm: number;
  /** How many target pieces he needs. Empty means "cut everything". */
  requested?: number | null;
  /** Shortest remainder worth keeping, mm. 0 means every remainder is scrap. */
  minOffcutMm?: number;
  /** Saw blade width lost on every cut, mm. */
  kerfMm?: number;
}

export type RemainderKind = 'none' | 'offcut' | 'scrap';

/** One stock row, worked out against the target. */
export interface RowFit {
  rowId: string;
  label?: string;
  lengthMm: number;
  pcs: number;
  /** Target pieces one piece of this length gives. */
  piecesPerPanel: number;
  /** What is left of one piece after those cuts. */
  remainderMm: number;
  remainderKind: RemainderKind;
  /** Target pieces if every piece of this row is cut. */
  piecesTotal: number;
  scrapMmTotal: number;
  offcutMmTotal: number;
  /** Unusable scrap as a share of this row's stock length, %. */
  scrapPct: number;
  /** False when the target is longer than this stock length. */
  fits: boolean;
}

/** One stock length inside a plan, with how many panels of it to cut. */
export interface PlanLine {
  rowId: string;
  label?: string;
  lengthMm: number;
  /** How many pieces of this length the plan cuts. */
  panels: number;
  piecesPerPanel: number;
  pieces: number;
  scrapMm: number;
  offcutMm: number;
}

export type PlanKind = 'optimal' | 'single' | 'greedy' | 'full';

export interface CuttingPlan {
  id: string;
  kind: PlanKind;
  /** Target pieces this plan delivers. */
  pieces: number;
  /** Stock pieces it touches. */
  panels: number;
  stockMm: number;
  scrapMm: number;
  offcutMm: number;
  wasteMm: number;
  /** Unusable scrap as a share of the stock the plan uses, %. */
  scrapPct: number;
  /** In cut order: the lengths to cut first come first. */
  lines: PlanLine[];
  requested: number | null;
  /** Pieces still missing against the request, 0 when the request is met. */
  shortfall: number;
  /** True only for the plan proved least-scrap for this request. */
  exact: boolean;
}

export interface CuttingIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
}

export type CuttingStatus = 'ok' | 'short' | 'impossible' | 'invalid';

export interface CuttingResult {
  targetMm: number;
  requested: number | null;
  minOffcutMm: number;
  kerfMm: number;
  /** Every row, worked out against the target, in the order it was given. */
  fits: RowFit[];
  /** Target pieces if every stock piece is cut. */
  maxPieces: number;
  /** The "cut everything" plan. Always present when at least one row fits. */
  fullCut: CuttingPlan | null;
  /** Plans that meet the request, least scrap first. Empty when none fit. */
  plans: CuttingPlan[];
  status: CuttingStatus;
  issues: CuttingIssue[];
}

/** Hard ceiling on the DP width. Above this the request is clamped, not guessed. */
export const MAX_REQUESTED_PIECES = 5000;

/** Panels the DP will look at. A full report is a few hundred pieces; this leaves room. */
export const MAX_STOCK_PANELS = 4000;

/**
 * The cost scale for the DP. Scrap dominates waste, waste breaks the tie.
 * Waste is bounded by MAX_STOCK_PANELS x longest stock length, which stays
 * under 1e8 mm, so scrap x 1e8 + waste stays inside a safe integer.
 */
const WASTE_SCALE = 1e8;

/** Target pieces one stock piece gives, kerf included. */
export const piecesPerPanel = (
  lengthMm: number,
  targetMm: number,
  kerfMm = 0
): number => {
  if (!(targetMm > 0) || !(lengthMm > 0)) return 0;
  const unit = targetMm + Math.max(0, kerfMm);
  // The last piece can end flush with the end of the stock, so the +kerf lets
  // that one extra piece in when the numbers divide exactly.
  return Math.floor((lengthMm + Math.max(0, kerfMm)) / unit);
};

/** What one stock piece leaves after `pieces` target pieces are cut from it. */
export const remainderAfter = (
  lengthMm: number,
  targetMm: number,
  pieces: number,
  kerfMm = 0
): number => {
  if (pieces <= 0) return lengthMm;
  return lengthMm - pieces * targetMm - Math.max(0, pieces - 1) * Math.max(0, kerfMm);
};

const classify = (remainderMm: number, minOffcutMm: number): RemainderKind => {
  if (remainderMm <= 0) return 'none';
  const keepable = Math.max(0, minOffcutMm);
  // With no keepable minimum every remainder is scrap: nothing is assumed to be
  // reusable just because it is long.
  if (keepable <= 0) return 'scrap';
  return remainderMm < keepable ? 'scrap' : 'offcut';
};

const round = (value: number, digits = 2): number => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

const pct = (part: number, whole: number): number =>
  whole > 0 ? round((part / whole) * 100, 2) : 0;

/** One row worked out against the target, cutting every piece of it. */
export const fitRow = (
  row: StockRow,
  targetMm: number,
  minOffcutMm = 0,
  kerfMm = 0
): RowFit => {
  const pcs = Math.max(0, Math.floor(row.pcs || 0));
  const pieces = piecesPerPanel(row.lengthMm, targetMm, kerfMm);
  const remainder = pieces > 0 ? remainderAfter(row.lengthMm, targetMm, pieces, kerfMm) : row.lengthMm;
  const kind = pieces > 0 ? classify(remainder, minOffcutMm) : 'scrap';
  const piecesTotal = pieces * pcs;
  const scrapMmTotal = (kind === 'scrap' ? remainder : 0) * pcs;
  const offcutMmTotal = (kind === 'offcut' ? remainder : 0) * pcs;
  const stockMm = row.lengthMm * pcs;

  return {
    rowId: row.id,
    label: row.label,
    lengthMm: row.lengthMm,
    pcs,
    piecesPerPanel: pieces,
    remainderMm: round(remainder, 1),
    remainderKind: kind,
    piecesTotal,
    scrapMmTotal: round(scrapMmTotal, 1),
    offcutMmTotal: round(offcutMmTotal, 1),
    scrapPct: pct(scrapMmTotal, stockMm),
    fits: pieces > 0,
  };
};

export const fitRows = (
  rows: StockRow[],
  targetMm: number,
  minOffcutMm = 0,
  kerfMm = 0
): RowFit[] => rows.map((row) => fitRow(row, targetMm, minOffcutMm, kerfMm));

const emptyPlan = (kind: PlanKind, id: string, requested: number | null): CuttingPlan => ({
  id,
  kind,
  pieces: 0,
  panels: 0,
  stockMm: 0,
  scrapMm: 0,
  offcutMm: 0,
  wasteMm: 0,
  scrapPct: 0,
  lines: [],
  requested,
  shortfall: requested ?? 0,
  exact: false,
});

/** Builds a plan from "cut this many pieces of this row" decisions. */
const planFromUses = (
  uses: { row: StockRow; panels: number }[],
  targetMm: number,
  minOffcutMm: number,
  kerfMm: number,
  kind: PlanKind,
  id: string,
  requested: number | null
): CuttingPlan => {
  const lines: PlanLine[] = [];
  let pieces = 0;
  let panels = 0;
  let stockMm = 0;
  let scrapMm = 0;
  let offcutMm = 0;

  for (const use of uses) {
    if (use.panels <= 0) continue;
    const perPanel = piecesPerPanel(use.row.lengthMm, targetMm, kerfMm);
    if (perPanel <= 0) continue;
    const remainder = remainderAfter(use.row.lengthMm, targetMm, perPanel, kerfMm);
    const remainderKind = classify(remainder, minOffcutMm);
    const lineScrap = (remainderKind === 'scrap' ? remainder : 0) * use.panels;
    const lineOffcut = (remainderKind === 'offcut' ? remainder : 0) * use.panels;

    lines.push({
      rowId: use.row.id,
      label: use.row.label,
      lengthMm: use.row.lengthMm,
      panels: use.panels,
      piecesPerPanel: perPanel,
      pieces: perPanel * use.panels,
      scrapMm: round(lineScrap, 1),
      offcutMm: round(lineOffcut, 1),
    });
    pieces += perPanel * use.panels;
    panels += use.panels;
    stockMm += use.row.lengthMm * use.panels;
    scrapMm += lineScrap;
    offcutMm += lineOffcut;
  }

  // Cut order: the shortest remainder per piece first, so the panels that waste
  // the most are the ones left on the rack when he stops.
  lines.sort((a, b) => {
    const wasteA = (a.scrapMm + a.offcutMm) / Math.max(1, a.pieces);
    const wasteB = (b.scrapMm + b.offcutMm) / Math.max(1, b.pieces);
    if (wasteA !== wasteB) return wasteA - wasteB;
    return b.lengthMm - a.lengthMm;
  });

  const plan: CuttingPlan = {
    id,
    kind,
    pieces,
    panels,
    stockMm: round(stockMm, 1),
    scrapMm: round(scrapMm, 1),
    offcutMm: round(offcutMm, 1),
    wasteMm: round(scrapMm + offcutMm, 1),
    scrapPct: pct(scrapMm, stockMm),
    lines,
    requested,
    shortfall: requested === null ? 0 : Math.max(0, requested - pieces),
    exact: false,
  };
  return plan;
};

/** Cutting every stock piece down to the target: the most pieces he can get. */
export const fullCutPlan = (
  rows: StockRow[],
  targetMm: number,
  minOffcutMm = 0,
  kerfMm = 0
): CuttingPlan => {
  const uses = rows
    .filter((row) => piecesPerPanel(row.lengthMm, targetMm, kerfMm) > 0 && row.pcs > 0)
    .map((row) => ({ row, panels: Math.floor(row.pcs) }));
  return planFromUses(uses, targetMm, minOffcutMm, kerfMm, 'full', 'full', null);
};

/** Longest stock first, all of it, until the request is met. The habit. */
export const greedyPlan = (
  rows: StockRow[],
  targetMm: number,
  requested: number,
  minOffcutMm = 0,
  kerfMm = 0
): CuttingPlan => {
  const ordered = [...rows].sort((a, b) => b.lengthMm - a.lengthMm);
  const uses: { row: StockRow; panels: number }[] = [];
  let pieces = 0;

  for (const row of ordered) {
    if (pieces >= requested) break;
    const perPanel = piecesPerPanel(row.lengthMm, targetMm, kerfMm);
    if (perPanel <= 0) continue;
    const available = Math.max(0, Math.floor(row.pcs));
    const need = Math.ceil((requested - pieces) / perPanel);
    const panels = Math.min(available, need);
    if (panels <= 0) continue;
    uses.push({ row, panels });
    pieces += panels * perPanel;
  }

  return planFromUses(uses, targetMm, minOffcutMm, kerfMm, 'greedy', 'greedy', requested);
};

/** One row on its own, as many panels of it as the request needs. */
export const singleRowPlan = (
  row: StockRow,
  targetMm: number,
  requested: number,
  minOffcutMm = 0,
  kerfMm = 0
): CuttingPlan | null => {
  const perPanel = piecesPerPanel(row.lengthMm, targetMm, kerfMm);
  if (perPanel <= 0) return null;
  const available = Math.max(0, Math.floor(row.pcs));
  const panels = Math.min(available, Math.ceil(requested / perPanel));
  if (panels <= 0) return null;
  return planFromUses(
    [{ row, panels }],
    targetMm,
    minOffcutMm,
    kerfMm,
    'single',
    `single:${row.id}`,
    requested
  );
};

interface PanelOption {
  pieces: number;
  remainderMm: number;
  kind: RemainderKind;
}

/**
 * What one stock piece can be turned into. Two choices per piece: the most
 * target pieces it gives, and one fewer. One fewer is how a remainder too short
 * to keep becomes an offcut worth keeping, which is why it is in the search
 * instead of being left to a rule of thumb.
 */
const panelOptions = (
  lengthMm: number,
  targetMm: number,
  minOffcutMm: number,
  kerfMm: number
): PanelOption[] => {
  const max = piecesPerPanel(lengthMm, targetMm, kerfMm);
  const options: PanelOption[] = [];
  for (const pieces of [max, max - 1]) {
    if (pieces < 1) continue;
    const remainderMm = remainderAfter(lengthMm, targetMm, pieces, kerfMm);
    if (remainderMm < 0) continue;
    if (options.some((o) => o.pieces === pieces)) continue;
    options.push({ pieces, remainderMm, kind: classify(remainderMm, minOffcutMm) });
  }
  return options;
};

/**
 * The exact least-scrap plan for `requested` target pieces: a dynamic program
 * over the number of pieces delivered, saturating at the request.
 *
 * Returns null when the stock cannot deliver the request at all.
 */
export const exactPlan = (
  rows: StockRow[],
  targetMm: number,
  requested: number,
  minOffcutMm = 0,
  kerfMm = 0
): CuttingPlan | null => {
  const need = Math.floor(requested);
  if (!(targetMm > 0) || need <= 0) return null;

  // One entry per stock piece, each with the choices it offers.
  const panels: { row: StockRow; options: PanelOption[] }[] = [];
  for (const row of rows) {
    const count = Math.max(0, Math.floor(row.pcs));
    if (count <= 0) continue;
    const options = panelOptions(row.lengthMm, targetMm, minOffcutMm, kerfMm);
    if (options.length === 0) continue;
    for (let i = 0; i < count && panels.length < MAX_STOCK_PANELS; i += 1) {
      panels.push({ row, options });
    }
  }
  if (panels.length === 0) return null;

  const dp = new Float64Array(need + 1).fill(Infinity);
  dp[0] = 0;
  const choices: Uint8Array[] = [];

  for (let i = 0; i < panels.length; i += 1) {
    const options = panels[i].options;
    const next = new Float64Array(need + 1);
    next.set(dp);
    const choice = new Uint8Array(need + 1);
    for (let p = 0; p <= need; p += 1) {
      const base = dp[p];
      if (!Number.isFinite(base)) continue;
      for (let o = 0; o < options.length; o += 1) {
        const option = options[o];
        const target = Math.min(need, p + option.pieces);
        const scrap = option.kind === 'scrap' ? option.remainderMm : 0;
        const cost = base + scrap * WASTE_SCALE + option.remainderMm;
        if (cost < next[target]) {
          next[target] = cost;
          choice[target] = o + 1;
        }
      }
    }
    dp.set(next);
    choices.push(choice);
  }

  if (!Number.isFinite(dp[need])) return null;

  // Walk back from the full request: which option each panel took. Panels of
  // the same row can take different options (one cut to the max, another cut
  // one short to leave a keepable offcut), so the walk keeps them apart.
  interface Picked {
    row: StockRow;
    pieces: number;
    remainderMm: number;
    kind: RemainderKind;
    count: number;
  }
  const picked = new Map<string, Picked>();
  let p = need;
  for (let i = panels.length - 1; i >= 0; i -= 1) {
    const pick = choices[i][p];
    if (!pick) continue;
    const option = panels[i].options[pick - 1];
    const row = panels[i].row;
    const key = `${row.id}#${option.pieces}#${option.kind}`;
    const existing = picked.get(key);
    if (existing) existing.count += 1;
    else
      picked.set(key, {
        row,
        pieces: option.pieces,
        remainderMm: option.remainderMm,
        kind: option.kind,
        count: 1,
      });
    p -= option.pieces;
    if (p <= 0) break;
  }

  const lines: PlanLine[] = [];
  let pieces = 0;
  let panelCount = 0;
  let stockMm = 0;
  let scrapMm = 0;
  let offcutMm = 0;

  picked.forEach((entry) => {
    const scrap = entry.kind === 'scrap' ? entry.remainderMm : 0;
    const offcut = entry.kind === 'offcut' ? entry.remainderMm : 0;
    lines.push({
      rowId: entry.row.id,
      label: entry.row.label,
      lengthMm: entry.row.lengthMm,
      panels: entry.count,
      piecesPerPanel: entry.pieces,
      pieces: entry.pieces * entry.count,
      scrapMm: round(scrap * entry.count, 1),
      offcutMm: round(offcut * entry.count, 1),
    });
    pieces += entry.pieces * entry.count;
    panelCount += entry.count;
    stockMm += entry.row.lengthMm * entry.count;
    scrapMm += scrap * entry.count;
    offcutMm += offcut * entry.count;
  });

  lines.sort((a, b) => {
    const wasteA = (a.scrapMm + a.offcutMm) / Math.max(1, a.pieces);
    const wasteB = (b.scrapMm + b.offcutMm) / Math.max(1, b.pieces);
    if (wasteA !== wasteB) return wasteA - wasteB;
    return b.lengthMm - a.lengthMm;
  });

  return {
    id: 'optimal',
    kind: 'optimal',
    pieces,
    panels: panelCount,
    stockMm: round(stockMm, 1),
    scrapMm: round(scrapMm, 1),
    offcutMm: round(offcutMm, 1),
    wasteMm: round(scrapMm + offcutMm, 1),
    scrapPct: pct(scrapMm, stockMm),
    lines,
    requested,
    shortfall: Math.max(0, requested - pieces),
    exact: true,
  };
};

const planSignature = (plan: CuttingPlan): string =>
  plan.lines
    .map((line) => `${line.lengthMm}x${line.panels}`)
    .sort()
    .join('|') + `#${plan.pieces}`;

const comparePlans = (a: CuttingPlan, b: CuttingPlan): number => {
  if (a.scrapMm !== b.scrapMm) return a.scrapMm - b.scrapMm;
  if (a.wasteMm !== b.wasteMm) return a.wasteMm - b.wasteMm;
  return a.panels - b.panels;
};

/**
 * Everything the screen needs for one target length.
 *
 * With no request, the answer is the "cut everything" plan plus the rows in the
 * order that wastes least per piece. With a request, the answer is the exact
 * plan, the best single-length plans and the longest-first habit, ranked by
 * scrap so he can see what the choice costs.
 */
export const optimiseCutting = (input: CuttingInput): CuttingResult => {
  const targetMm = Number(input.targetMm) || 0;
  const minOffcutMm = Math.max(0, Number(input.minOffcutMm) || 0);
  const kerfMm = Math.max(0, Number(input.kerfMm) || 0);
  const requestedRaw = input.requested === null || input.requested === undefined ? null : Number(input.requested);
  const requested = requestedRaw && requestedRaw > 0 ? Math.floor(requestedRaw) : null;
  const rows = input.rows.filter((row) => Number.isFinite(row.lengthMm) && row.lengthMm > 0 && row.pcs > 0);

  const issues: CuttingIssue[] = [];
  const result: CuttingResult = {
    targetMm,
    requested,
    minOffcutMm,
    kerfMm,
    fits: [],
    maxPieces: 0,
    fullCut: null,
    plans: [],
    status: 'invalid',
    issues,
  };

  if (!(targetMm > 0)) {
    issues.push({
      code: 'target_missing',
      severity: 'error',
      message: 'Enter the target length / اكتب الطول المطلوب',
    });
    return result;
  }
  if (rows.length === 0) {
    issues.push({
      code: 'no_stock',
      severity: 'error',
      message: 'Add the stock lengths first / ضيف أطوال المخزون الأول',
    });
    return result;
  }

  result.fits = fitRows(rows, targetMm, minOffcutMm, kerfMm);
  const fitting = result.fits.filter((fit) => fit.fits);

  if (fitting.length === 0) {
    issues.push({
      code: 'target_longer_than_stock',
      severity: 'error',
      message: 'The target is longer than every stock length / الطول المطلوب أكبر من كل أطوال المخزون',
    });
    result.status = 'impossible';
    return result;
  }

  const tooLong = result.fits.filter((fit) => !fit.fits);
  if (tooLong.length > 0) {
    issues.push({
      code: 'rows_too_short',
      severity: 'warning',
      message: `${tooLong.length} stock length(s) are shorter than the target and give no pieces / ${tooLong.length} طول أقصر من المطلوب ومش هيديك قطع`,
    });
  }

  const shortRemainder = result.fits.filter(
    (fit) => fit.fits && fit.remainderKind === 'scrap' && fit.remainderMm > 0 && minOffcutMm > 0
  );
  if (shortRemainder.length > 0) {
    issues.push({
      code: 'remainder_too_short',
      severity: 'warning',
      message: `${shortRemainder.length} length(s) leave a remainder shorter than ${minOffcutMm} mm, so it is scrap / ${shortRemainder.length} طول بيسيب باقي أقصر من ${minOffcutMm} مم ويعتبر هالك`,
    });
  }

  const fullCut = fullCutPlan(rows, targetMm, minOffcutMm, kerfMm);
  result.fullCut = fullCut;
  result.maxPieces = fullCut.pieces;

  if (requested === null) {
    result.status = 'ok';
    // Without a request the ranking is "which length to cut first": one row at
    // a time, least scrap per piece first.
    result.plans = result.fits
      .filter((fit) => fit.fits)
      .map((fit) => {
        const row = rows.find((r) => r.id === fit.rowId);
        if (!row) return null;
        return planFromUses(
          [{ row, panels: Math.floor(row.pcs) }],
          targetMm,
          minOffcutMm,
          kerfMm,
          'single',
          `row:${row.id}`,
          null
        );
      })
      .filter((plan): plan is CuttingPlan => plan !== null)
      .sort((a, b) => {
        if (a.scrapPct !== b.scrapPct) return a.scrapPct - b.scrapPct;
        return comparePlans(a, b);
      });
    return result;
  }

  if (requested > MAX_REQUESTED_PIECES) {
    issues.push({
      code: 'request_clamped',
      severity: 'warning',
      message: `The request is capped at ${MAX_REQUESTED_PIECES} pieces for this calculation / الحساب بيتوقف عند ${MAX_REQUESTED_PIECES} قطعة`,
    });
  }
  const need = Math.min(requested, MAX_REQUESTED_PIECES);

  if (result.maxPieces < need) {
    issues.push({
      code: 'not_enough_stock',
      severity: 'error',
      message: `The whole stock gives ${result.maxPieces} pieces, ${need - result.maxPieces} short of the ${need} requested / المخزون كله بيدي ${result.maxPieces} قطعة، ناقص ${need - result.maxPieces} عن ${need}`,
    });
    result.status = 'short';
    result.plans = [
      { ...fullCut, requested: need, shortfall: Math.max(0, need - fullCut.pieces) },
    ];
    return result;
  }

  const candidates: CuttingPlan[] = [];
  const exact = exactPlan(rows, targetMm, need, minOffcutMm, kerfMm);
  if (exact) candidates.push(exact);

  for (const row of rows) {
    const single = singleRowPlan(row, targetMm, need, minOffcutMm, kerfMm);
    if (single && single.pieces >= need) candidates.push(single);
  }

  const greedy = greedyPlan(rows, targetMm, need, minOffcutMm, kerfMm);
  if (greedy.pieces >= need) candidates.push(greedy);

  const seen = new Set<string>();
  const ranked = candidates
    .sort(comparePlans)
    .filter((plan) => {
      const signature = planSignature(plan);
      if (seen.has(signature)) return false;
      seen.add(signature);
      return true;
    })
    .slice(0, 5);

  if (ranked.length > 0) ranked[0].exact = ranked[0].kind === 'optimal';

  result.plans = ranked;
  result.status = 'ok';
  return result;
};

// ---------------------------------------------------------------------------
// Pasting rows
// ---------------------------------------------------------------------------

export interface ParsedStockRow {
  lengthMm: number;
  pcs: number;
}

export interface ParseSkip {
  line: number;
  text: string;
  reason: 'empty' | 'not_two_numbers' | 'length_not_number' | 'pcs_not_number' | 'length_too_short' | 'pcs_not_positive';
}

export interface ParseResult {
  rows: ParsedStockRow[];
  skipped: ParseSkip[];
  /** True when the numbers look like PCS came first and the order is length-first. */
  looksSwapped: boolean;
}

const NUMBER = /^-?\d+(?:[.,]\d+)?$/;

const toNumber = (token: string): number | null => {
  const cleaned = token.replace(/\s/g, '').replace(',', '.');
  if (!NUMBER.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
};

/** A stock length below this is not a panel length, so it is refused, not fixed. */
export const MIN_STOCK_LENGTH_MM = 100;

/**
 * Reads pasted rows: one row per line, "length pcs" or "length x pcs".
 *
 * The order is explicit because guessing it is how a 4-piece row of 9200 mm
 * turns into 9200 pieces of 4 mm. A line that does not parse is reported with
 * its line number instead of being dropped silently.
 */
export const parseStockText = (text: string, order: StockOrder = 'length-first'): ParseResult => {
  const rows: ParsedStockRow[] = [];
  const skipped: ParseSkip[] = [];
  let firstTokens: [number, number] | null = null;

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const trimmed = raw.trim();
    if (!trimmed) return;

    const tokens = trimmed.split(/[\s,;\t]+|\s*[x×*]\s*/i).filter(Boolean);
    if (tokens.length === 0) return;
    if (tokens.length > 2) {
      skipped.push({ line, text: trimmed, reason: 'not_two_numbers' });
      return;
    }

    const first = toNumber(tokens[0]);
    const second = tokens.length === 2 ? toNumber(tokens[1]) : 1;
    if (first === null) {
      skipped.push({ line, text: trimmed, reason: 'length_not_number' });
      return;
    }
    if (second === null) {
      skipped.push({ line, text: trimmed, reason: 'pcs_not_number' });
      return;
    }

    const lengthMm = order === 'length-first' ? first : second;
    const pcs = order === 'length-first' ? second : first;

    if (!firstTokens) firstTokens = [first, second];

    if (lengthMm < MIN_STOCK_LENGTH_MM) {
      skipped.push({ line, text: trimmed, reason: 'length_too_short' });
      return;
    }
    if (pcs <= 0 || !Number.isInteger(pcs)) {
      skipped.push({ line, text: trimmed, reason: 'pcs_not_positive' });
      return;
    }

    rows.push({ lengthMm, pcs });
  });

  // If the first line's numbers only make sense the other way round, say so:
  // the operator then flips the order instead of fixing every row by hand.
  const looksSwapped =
    firstTokens !== null &&
    order === 'length-first' &&
    firstTokens[0] < MIN_STOCK_LENGTH_MM &&
    firstTokens[1] >= MIN_STOCK_LENGTH_MM;

  return { rows, skipped, looksSwapped };
};

/** mm as metres, for the report's own unit. */
export const toMetres = (mm: number): number => round(mm / 1000, 2);

// ---------------------------------------------------------------------------
// Several target lengths at once
// ---------------------------------------------------------------------------
//
// The screen no longer asks for one target: he types a table of them (a length
// and how many pieces of it) and the plan has to cover the whole order at once.
// Cutting one target at a time is what makes a plan look fine per target and
// waste a stub on every panel, so the plan here is chosen over all the targets
// together.
//
// ONE PANEL, ONE PATTERN
// A pattern is how one stock piece is cut: "3 x 3030 + 1 x 1450". For a piece of
// length L the patterns are every combination of target counts that fits,
// kerf included, with the last piece allowed to end flush (the same rule as
// `piecesPerPanel`). A pattern leaves a remainder, which is scrap or a keepable
// offcut exactly as in the single-target model, and it may cut more pieces of a
// target than he asked for: those extra pieces are counted as scrap, because
// the material was spent on something nobody asked for.
//
// THE OBJECTIVE is the single-target one: least unusable scrap first, then
// least total waste. Two plans that tie are ordered by how few panels they
// touch.
//
// EXACT WHERE IT CAN BE
// `exactMultiPlan` is a dynamic program over the pieces still owed for each
// target: it tries every panel of the stock in turn, every pattern that panel
// can take, and saturates each target's remaining count, so it returns the true
// least-scrap plan - not a greedy guess - whenever the instance is small enough
// to hold in memory (see MAX_EXACT_STATES / MAX_EXACT_PANELS / MAX_EXACT_WORK).
// Past that the search would not finish on a phone, so `heuristicMultiPlan`
// answers instead: panels longest first, each one cut to the pattern that
// overshoots least and leaves least behind. The result says which of the two
// answered (`exact`), and the screen says so too.

/** A length he needs pieces of, and how many. */
export interface TargetRow {
  id: string;
  lengthMm: number;
  /** Pieces he needs. A row with 0 is ignored, not silently treated as 1. */
  requested: number;
}

/** How many pieces of one target a single panel gives. */
export interface TargetCut {
  targetId: string;
  lengthMm: number;
  count: number;
}

/** One way of cutting a stock piece, repeated over as many panels as the plan uses. */
export interface PatternLine {
  rowId: string;
  label?: string;
  lengthMm: number;
  /** Panels of this length cut this way. */
  panels: number;
  /** The split: 3 x 3030 + 1 x 1450. Only targets with a count above zero. */
  cuts: TargetCut[];
  pieces: number;
  remainderMm: number;
  remainderKind: RemainderKind;
  scrapMm: number;
  offcutMm: number;
}

/** What the plan gives one target against what he asked for. */
export interface TargetDelivery {
  targetId: string;
  lengthMm: number;
  requested: number;
  delivered: number;
  /** Pieces still missing, 0 when the target is met. */
  shortfall: number;
  /** Pieces the plan cuts beyond the request, 0 when it does not overshoot. */
  extra: number;
}

export type MultiPlanKind = 'optimal' | 'heuristic';

export interface MultiPlan {
  kind: MultiPlanKind;
  /** True only for the plan the dynamic program proved least-scrap. */
  exact: boolean;
  pieces: number;
  panels: number;
  stockMm: number;
  scrapMm: number;
  offcutMm: number;
  wasteMm: number;
  scrapPct: number;
  lines: PatternLine[];
  deliveries: TargetDelivery[];
  requestedTotal: number;
  shortfallTotal: number;
}

export interface MultiCuttingInput {
  rows: StockRow[];
  targets: TargetRow[];
  minOffcutMm?: number;
  kerfMm?: number;
}

export type MultiStatus = 'ok' | 'short' | 'impossible' | 'invalid';

export interface MultiCuttingResult {
  minOffcutMm: number;
  kerfMm: number;
  /** The targets that were actually planned, in the order given. */
  targets: TargetRow[];
  /** The best plan found, or null when there is nothing to cut. */
  plan: MultiPlan | null;
  deliveries: TargetDelivery[];
  requestedTotal: number;
  deliveredTotal: number;
  scrapPct: number;
  status: MultiStatus;
  exact: boolean;
  issues: CuttingIssue[];
}

/** States the exact search may hold: one per way the targets can still be owed. */
export const MAX_EXACT_STATES = 20000;
/** Panels the exact search may look at, one stock piece each. */
export const MAX_EXACT_PANELS = 60;
/** Panels x states x patterns the exact search may run through. */
export const MAX_EXACT_WORK = 30000000;
/** Patterns enumerated per stock length. Beyond this the length is cut from a subset. */
export const MAX_PATTERNS_PER_LENGTH = 240;
/** Target rows one order may carry. */
export const MAX_TARGETS = 8;

interface PanelPattern {
  counts: number[];
  pieces: number;
  /** What is left of the panel: the remainder, kerf already accounted for. */
  remainderMm: number;
}

/**
 * Every way one stock piece of `lengthMm` can be cut into the targets.
 *
 * The last piece may end flush with the end of the stock, so the kerf is only
 * charged between pieces - the same rule `piecesPerPanel` uses for one target.
 * Enumeration stops at `limit` patterns rather than running away on an order
 * with many short targets; the caller keeps the patterns that cut most.
 */
export const patternsForLength = (
  lengthMm: number,
  targets: { lengthMm: number }[],
  kerfMm = 0,
  limit = MAX_PATTERNS_PER_LENGTH
): PanelPattern[] => {
  const out: PanelPattern[] = [];
  const counts = new Array(targets.length).fill(0);
  const kerf = Math.max(0, kerfMm);
  if (!(lengthMm > 0) || targets.length === 0) return out;

  const walk = (index: number, used: number, pieces: number): void => {
    if (out.length >= limit) return;
    if (index === targets.length) {
      const effective = used - (pieces > 0 ? kerf : 0);
      if (effective > lengthMm) return;
      out.push({ counts: [...counts], pieces, remainderMm: lengthMm - effective });
      return;
    }
    const unit = targets[index].lengthMm + kerf;
    if (!(unit > 0)) {
      walk(index + 1, used, pieces);
      return;
    }
    let count = 0;
    while (used + count * unit <= lengthMm + kerf && out.length < limit) {
      counts[index] = count;
      walk(index + 1, used + count * unit, pieces + count);
      count += 1;
    }
    counts[index] = 0;
  };

  walk(0, 0, 0);
  return out;
};

/** The remainder classified the way the single-target model classifies it. */
const patternScrap = (remainderMm: number, minOffcutMm: number): number =>
  remainderMm > 0 && classify(remainderMm, minOffcutMm) === 'scrap' ? remainderMm : 0;

interface PanelSlot {
  row: StockRow;
  patterns: PanelPattern[];
  scrapPerPattern: number[];
}

const buildSlots = (
  rows: StockRow[],
  targets: TargetRow[],
  minOffcutMm: number,
  kerfMm: number,
  limit: number
): PanelSlot[] => {
  const cache = new Map<number, PanelSlot['patterns']>();
  const slots: PanelSlot[] = [];
  for (const row of rows) {
    const length = row.lengthMm;
    let patterns = cache.get(length);
    if (!patterns) {
      patterns = patternsForLength(length, targets, kerfMm, limit);
      cache.set(length, patterns);
    }
    if (patterns.length === 0) continue;
    const scrapPerPattern = patterns.map((p) => patternScrap(p.remainderMm, minOffcutMm));
    const count = Math.max(0, Math.floor(row.pcs));
    for (let i = 0; i < count; i += 1) slots.push({ row, patterns, scrapPerPattern });
  }
  return slots;
};

const deliveriesFor = (
  targets: TargetRow[],
  cut: number[]
): TargetDelivery[] =>
  targets.map((target, index) => {
    const delivered = cut[index] ?? 0;
    return {
      targetId: target.id,
      lengthMm: target.lengthMm,
      requested: target.requested,
      delivered,
      shortfall: Math.max(0, target.requested - delivered),
      extra: Math.max(0, delivered - target.requested),
    };
  });

const planFromChoices = (
  choices: { slot: PanelSlot; pattern: PanelPattern }[],
  targets: TargetRow[],
  minOffcutMm: number,
  kind: MultiPlanKind,
  exact: boolean
): MultiPlan => {
  const byKey = new Map<string, PatternLine>();
  const cut = new Array(targets.length).fill(0);

  for (const choice of choices) {
    const { slot, pattern } = choice;
    const key = `${slot.row.id}#${pattern.counts.join('-')}#${pattern.remainderMm}`;
    const scrap = patternScrap(pattern.remainderMm, minOffcutMm);
    const remainderKind = pattern.remainderMm <= 0 ? 'none' : scrap > 0 ? 'scrap' : 'offcut';
    const cuts: TargetCut[] = [];
    pattern.counts.forEach((count, index) => {
      if (count > 0) cuts.push({ targetId: targets[index].id, lengthMm: targets[index].lengthMm, count });
      cut[index] += count;
    });
    const existing = byKey.get(key);
    if (existing) {
      existing.panels += 1;
      existing.pieces += pattern.pieces;
      existing.scrapMm = round(existing.scrapMm + scrap, 1);
      existing.offcutMm = round(existing.offcutMm + (scrap > 0 ? 0 : pattern.remainderMm), 1);
    } else {
      byKey.set(key, {
        rowId: slot.row.id,
        label: slot.row.label,
        lengthMm: slot.row.lengthMm,
        panels: 1,
        cuts,
        pieces: pattern.pieces,
        remainderMm: round(pattern.remainderMm, 1),
        remainderKind,
        scrapMm: round(scrap, 1),
        offcutMm: round(scrap > 0 ? 0 : pattern.remainderMm, 1),
      });
    }
  }

  const lines = Array.from(byKey.values());
  // Cut order: the panels that waste least per piece first, so the wasteful
  // ones are the ones still on the rack when he stops.
  lines.sort((a, b) => {
    const wasteA = (a.scrapMm + a.offcutMm) / Math.max(1, a.pieces);
    const wasteB = (b.scrapMm + b.offcutMm) / Math.max(1, b.pieces);
    if (wasteA !== wasteB) return wasteA - wasteB;
    return b.lengthMm - a.lengthMm;
  });

  let pieces = 0;
  let panels = 0;
  let stockMm = 0;
  let scrapMm = 0;
  let offcutMm = 0;
  for (const line of lines) {
    pieces += line.pieces;
    panels += line.panels;
    stockMm += line.lengthMm * line.panels;
    scrapMm += line.scrapMm;
    offcutMm += line.offcutMm;
  }

  const deliveries = deliveriesFor(targets, cut);
  // Pieces cut past the request were material spent on nothing, so they count
  // as scrap: a plan that overshoots is never quietly the cheapest one.
  let extraMm = 0;
  for (const delivery of deliveries) extraMm += delivery.extra * delivery.lengthMm;
  const scrapTotal = scrapMm + extraMm;

  return {
    kind,
    exact,
    pieces,
    panels,
    stockMm: round(stockMm, 1),
    scrapMm: round(scrapTotal, 1),
    offcutMm: round(offcutMm, 1),
    wasteMm: round(scrapTotal + offcutMm, 1),
    scrapPct: pct(scrapTotal, stockMm),
    lines,
    deliveries,
    requestedTotal: targets.reduce((sum, target) => sum + target.requested, 0),
    shortfallTotal: deliveries.reduce((sum, delivery) => sum + delivery.shortfall, 0),
  };
};

/**
 * The exact least-scrap plan for the whole order, or null when the instance is
 * too large to solve exactly on a phone.
 */
export const exactMultiPlan = (
  rows: StockRow[],
  targets: TargetRow[],
  minOffcutMm = 0,
  kerfMm = 0
): MultiPlan | null => {
  if (targets.length === 0 || targets.length > MAX_TARGETS) return null;
  const demands = targets.map((target) => Math.max(0, Math.floor(target.requested)));
  if (demands.some((demand) => demand <= 0)) return null;

  let states = 1;
  for (const demand of demands) states *= demand + 1;
  if (states > MAX_EXACT_STATES) return null;

  const slots = buildSlots(rows, targets, minOffcutMm, kerfMm, MAX_PATTERNS_PER_LENGTH);
  if (slots.length === 0 || slots.length > MAX_EXACT_PANELS) return null;

  const patternCount = Math.max(...slots.map((slot) => slot.patterns.length));
  if (slots.length * states * patternCount > MAX_EXACT_WORK) return null;

  // Mixed radix: one state per way the order can still be owed.
  const radix: number[] = [];
  let acc = 1;
  for (const demand of demands) {
    radix.push(acc);
    acc *= demand + 1;
  }
  const remaining = new Uint16Array(states * targets.length);
  for (let state = 0; state < states; state += 1) {
    for (let t = 0; t < targets.length; t += 1) {
      remaining[state * targets.length + t] = Math.floor(state / radix[t]) % (demands[t] + 1);
    }
  }

  // The state is what is still owed, so the search starts with the whole order
  // outstanding and ends at 0 (nothing owed).
  const startState = states - 1;
  const scrap = new Float64Array(states).fill(Infinity);
  const waste = new Float64Array(states).fill(Infinity);
  const used = new Float64Array(states).fill(Infinity);
  scrap[startState] = 0;
  waste[startState] = 0;
  used[startState] = 0;
  const choices: Uint8Array[] = [];

  for (const slot of slots) {
    const nextScrap = Float64Array.from(scrap);
    const nextWaste = Float64Array.from(waste);
    const nextUsed = Float64Array.from(used);
    const choice = new Uint8Array(states);

    for (let state = 0; state < states; state += 1) {
      const baseScrap = scrap[state];
      if (!Number.isFinite(baseScrap)) continue;
      const baseWaste = waste[state];
      const baseUsed = used[state];
      for (let p = 0; p < slot.patterns.length; p += 1) {
        const pattern = slot.patterns[p];
        let nextState = 0;
        let surplusMm = 0;
        for (let t = 0; t < targets.length; t += 1) {
          const left = remaining[state * targets.length + t];
          const count = pattern.counts[t];
          if (count > left) surplusMm += (count - left) * targets[t].lengthMm;
          nextState += (count >= left ? 0 : left - count) * radix[t];
        }
        const candScrap = baseScrap + slot.scrapPerPattern[p] + surplusMm;
        const candWaste = baseWaste + pattern.remainderMm + surplusMm;
        const candUsed = baseUsed + 1;
        const currentScrap = nextScrap[nextState];
        const better =
          candScrap < currentScrap - 1e-9 ||
          (Math.abs(candScrap - currentScrap) <= 1e-9 &&
            (candWaste < nextWaste[nextState] - 1e-9 ||
              (Math.abs(candWaste - nextWaste[nextState]) <= 1e-9 && candUsed < nextUsed[nextState])));
        if (better) {
          nextScrap[nextState] = candScrap;
          nextWaste[nextState] = candWaste;
          nextUsed[nextState] = candUsed;
          choice[nextState] = p + 1;
        }
      }
    }

    scrap.set(nextScrap);
    waste.set(nextWaste);
    used.set(nextUsed);
    choices.push(choice);
  }

  if (!Number.isFinite(scrap[0])) return null;

  // Walk back: which pattern each panel took. Panels of the same length can
  // take different patterns, so the walk keeps them apart.
  const picked: { slot: PanelSlot; pattern: PanelPattern }[] = [];
  let state = 0;
  for (let index = slots.length - 1; index >= 0; index -= 1) {
    const pick = choices[index][state];
    if (!pick) continue;
    const slot = slots[index];
    const pattern = slot.patterns[pick - 1];
    picked.push({ slot, pattern });
    let previous = 0;
    for (let t = 0; t < targets.length; t += 1) {
      const owedHere = remaining[state * targets.length + t];
      const before = Math.min(demands[t], owedHere + pattern.counts[t]);
      previous += before * radix[t];
    }
    state = previous;
  }

  return planFromChoices(picked.reverse(), targets, minOffcutMm, 'optimal', true);
};

/**
 * The best-fit plan for instances too large to solve exactly: the longest
 * panels first, each cut to the pattern that overshoots least, then leaves
 * least behind, then cuts the most pieces. It is a habit with the numbers done
 * right, not a proof - the result is marked `exact: false`.
 */
export const heuristicMultiPlan = (
  rows: StockRow[],
  targets: TargetRow[],
  minOffcutMm = 0,
  kerfMm = 0
): MultiPlan => {
  const slots = buildSlots(rows, targets, minOffcutMm, kerfMm, MAX_PATTERNS_PER_LENGTH).sort(
    (a, b) => b.row.lengthMm - a.row.lengthMm
  );
  const left = targets.map((target) => Math.max(0, Math.floor(target.requested)));
  const picked: { slot: PanelSlot; pattern: PanelPattern }[] = [];

  for (const slot of slots) {
    if (left.every((value) => value <= 0)) break;
    let best: PanelPattern | null = null;
    let bestScore: [number, number, number] | null = null;
    for (const pattern of slot.patterns) {
      let surplusMm = 0;
      let useful = 0;
      for (let t = 0; t < targets.length; t += 1) {
        const count = pattern.counts[t];
        if (count > left[t]) surplusMm += (count - left[t]) * targets[t].lengthMm;
        useful += Math.min(count, left[t]);
      }
      if (useful === 0) continue;
      const score: [number, number, number] = [surplusMm, pattern.remainderMm, -useful];
      if (
        !bestScore ||
        score[0] < bestScore[0] ||
        (score[0] === bestScore[0] &&
          (score[1] < bestScore[1] || (score[1] === bestScore[1] && score[2] < bestScore[2])))
      ) {
        bestScore = score;
        best = pattern;
      }
    }
    if (!best) continue;
    picked.push({ slot, pattern: best });
    for (let t = 0; t < targets.length; t += 1) left[t] = Math.max(0, left[t] - best.counts[t]);
  }

  return planFromChoices(picked, targets, minOffcutMm, 'heuristic', false);
};

/**
 * Everything the screen needs for a table of targets.
 *
 * The exact search answers whenever it can; past its limits the best-fit plan
 * answers and the result says so, so the screen never claims a proof it does
 * not have.
 */
export const optimiseCuttingMulti = (input: MultiCuttingInput): MultiCuttingResult => {
  const minOffcutMm = Math.max(0, Number(input.minOffcutMm) || 0);
  const kerfMm = Math.max(0, Number(input.kerfMm) || 0);
  const issues: CuttingIssue[] = [];

  const targets: TargetRow[] = [];
  let ignoredTargets = 0;
  for (const target of input.targets.slice(0, MAX_TARGETS)) {
    const lengthMm = Number(target.lengthMm) || 0;
    const requestedRaw = Number(target.requested) || 0;
    if (!(lengthMm > 0) || !(requestedRaw > 0)) {
      if (lengthMm > 0 || requestedRaw > 0) ignoredTargets += 1;
      continue;
    }
    targets.push({
      id: target.id,
      lengthMm,
      requested: Math.min(MAX_REQUESTED_PIECES, Math.floor(requestedRaw)),
    });
  }
  const rows = input.rows.filter(
    (row) => Number.isFinite(row.lengthMm) && row.lengthMm > 0 && row.pcs > 0
  );

  const empty = (status: MultiStatus): MultiCuttingResult => ({
    minOffcutMm,
    kerfMm,
    targets,
    plan: null,
    deliveries: deliveriesFor(targets, targets.map(() => 0)),
    requestedTotal: targets.reduce((sum, target) => sum + target.requested, 0),
    deliveredTotal: 0,
    scrapPct: 0,
    status,
    exact: false,
    issues,
  });

  if (targets.length === 0) {
    issues.push({
      code: 'no_targets',
      severity: 'error',
      message: 'Add the target lengths and how many pieces of each / ضيف المقاسات وعدد القطع المطلوب من كل واحد',
    });
    return empty('invalid');
  }
  if (rows.length === 0) {
    issues.push({
      code: 'no_stock',
      severity: 'error',
      message: 'Add the stock lengths first / ضيف أطوال المخزون الأول',
    });
    return empty('invalid');
  }
  if (ignoredTargets > 0) {
    issues.push({
      code: 'target_rows_ignored',
      severity: 'warning',
      message: `${ignoredTargets} target row(s) have no length or no pieces and were left out / ${ignoredTargets} مقاس من غير طول أو من غير عدد ومتحسبش`,
    });
  }

  // A target no stock length can give a single piece of is impossible, not short.
  const impossible = targets.filter(
    (target) => !rows.some((row) => piecesPerPanel(row.lengthMm, target.lengthMm, kerfMm) > 0)
  );
  if (impossible.length > 0) {
    issues.push({
      code: 'target_longer_than_stock',
      severity: 'error',
      message: `${impossible.map((target) => target.lengthMm).join(', ')} mm is longer than every stock length, so it gives no pieces / ${impossible
        .map((target) => target.lengthMm)
        .join(', ')} مم أطول من كل أطوال المخزون ومش هيدي قطع`,
    });
  }

  const planned = targets.filter((target) => !impossible.includes(target));
  if (planned.length === 0) {
    return empty('impossible');
  }

  // What the whole stock can give each target, before any plan is attempted.
  const shortTargets = planned.filter((target) => {
    const possible = rows.reduce(
      (sum, row) => sum + piecesPerPanel(row.lengthMm, target.lengthMm, kerfMm) * Math.floor(row.pcs),
      0
    );
    return possible < target.requested;
  });
  if (shortTargets.length > 0) {
    issues.push({
      code: 'not_enough_stock',
      severity: 'error',
      message: shortTargets
        .map((target) => {
          const possible = rows.reduce(
            (sum, row) => sum + piecesPerPanel(row.lengthMm, target.lengthMm, kerfMm) * Math.floor(row.pcs),
            0
          );
          return `${target.lengthMm} mm: ${possible} of ${target.requested} pieces / من ${target.requested} قطعة`;
        })
        .join(' · '),
    });
  }

  const exact = exactMultiPlan(rows, planned, minOffcutMm, kerfMm);
  const plan = exact ?? heuristicMultiPlan(rows, planned, minOffcutMm, kerfMm);
  if (!exact) {
    issues.push({
      code: 'plan_not_proved',
      severity: 'warning',
      message:
        'This order and stock list are too big to prove the least-scrap plan on a phone, so this is the best fit found, not a proof / الطلب والمخزون دول أكبر من إن الحساب يثبت أقل هالك على الموبايل، فالخطة دي أفضل حل اتلقى مش إثبات',
    });
  }

  const deliveries = deliveriesFor(
    targets,
    targets.map((target) => {
      const found = plan.deliveries.find((delivery) => delivery.targetId === target.id);
      return found ? found.delivered : 0;
    })
  );
  const shortfallTotal = deliveries.reduce((sum, delivery) => sum + delivery.shortfall, 0);

  return {
    minOffcutMm,
    kerfMm,
    targets,
    plan,
    deliveries,
    requestedTotal: deliveries.reduce((sum, delivery) => sum + delivery.requested, 0),
    deliveredTotal: deliveries.reduce((sum, delivery) => sum + delivery.delivered, 0),
    scrapPct: plan.scrapPct,
    status: shortfallTotal > 0 ? 'short' : 'ok',
    exact: plan.exact,
    issues,
  };
};