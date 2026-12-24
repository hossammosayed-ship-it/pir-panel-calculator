/**
 * The optimiser is the whole point of this page, so the tests pin the numbers
 * that decide a plan: the pieces and remainder per stock length, the scrap
 * percentage, and the cases where the obvious choice is the wrong one.
 *
 * The stock below is a synthetic sheet with the shape of the printed report -
 * 40 rows, a supplier and film per row, the awkward rows included - but the
 * figures are invented. A real production sheet never goes into this repo.
 */

import { describe, expect, it } from 'vitest';
import {
  MAX_REQUESTED_PIECES,
  StockRow,
  exactPlan,
  fitRow,
  fitRows,
  fullCutPlan,
  greedyPlan,
  optimiseCutting,
  parseStockText,
  piecesPerPanel,
  remainderAfter,
} from './cutting';

/** The sheet's rows, in the order they are printed: PCS then Length. */
const REPORT: [number, number, string?][] = [
  // NORTH COIL · Plain
  [4, 9200],
  [4, 9050],
  [4, 8900],
  [4, 8750],
  [4, 8600],
  [4, 8450],
  [4, 8300],
  [4, 8150],
  [4, 8000],
  [4, 7850],
  [4, 7700],
  [4, 7550],
  [240, 7400],
  [7, 7250],
  [40, 7100],
  [4, 6950],
  [4, 6800],
  [4, 6650],
  [4, 6350],
  [4, 6200],
  [4, 6050],
  [4, 5900],
  [4, 5750],
  [4, 5600],
  [4, 5450],
  [4, 5300],
  [4, 5150],
  [56, 4900],
  // ORION COIL · Laminated
  [27, 4750],
  [24, 4600],
  [16, 4450],
  [24, 4300, 'Grade 2'],
  [12, 4150, 'Grade 2'],
  [12, 3950, 'Grade 2'],
  [6, 3850, 'Grade 2'],
  [12, 3700, 'Grade 2'],
  // NORTH COIL · Plain
  [4, 3550],
  [2, 2950],
  [80, 2800],
  [80, 3030],
];

const stock = (rows: [number, number, string?][] = REPORT): StockRow[] =>
  rows.map(([pcs, lengthMm, label], index) => ({
    id: `r${index + 1}`,
    lengthMm,
    pcs,
    label,
  }));

const rowsByLength = (pairs: [number, number][]): StockRow[] =>
  pairs.map(([lengthMm, pcs], index) => ({ id: `s${index + 1}`, lengthMm, pcs }));

describe('the report this page is built from', () => {
  it('reads as 40 rows, 738 pieces and 4140 m, the totals printed on the sheet', () => {
    const rows = stock();
    expect(rows).toHaveLength(40);
    expect(rows.reduce((sum, row) => sum + row.pcs, 0)).toBe(738);

    const metres = rows.reduce((sum, row) => sum + (row.pcs * row.lengthMm) / 1000, 0);
    expect(Math.round(metres * 100) / 100).toBe(4140);
  });

  it('every row divides into whole pieces with a remainder shorter than the target', () => {
    for (const row of stock()) {
      const pieces = piecesPerPanel(row.lengthMm, 3030);
      const remainder = remainderAfter(row.lengthMm, 3030, pieces);
      expect(remainder).toBeGreaterThanOrEqual(0);
      expect(remainder).toBeLessThan(3030);
    }
  });
});

describe('one stock length against the target', () => {
  it('9200 cut to 3030 gives 3 pieces and 110 mm left over: 1.2% scrap', () => {
    const fit = fitRow({ id: 'a', lengthMm: 9200, pcs: 1 }, 3030);
    expect(fit.piecesPerPanel).toBe(3);
    expect(fit.remainderMm).toBe(110);
    expect(fit.scrapMmTotal).toBe(110);
    expect(fit.scrapPct).toBe(1.2);
    expect(fit.remainderKind).toBe('scrap');
  });

  it('3030 cut to 3030 is an exact fit with no remainder', () => {
    const fit = fitRow({ id: 'b', lengthMm: 3030, pcs: 16 }, 3030);
    expect(fit.piecesPerPanel).toBe(1);
    expect(fit.remainderMm).toBe(0);
    expect(fit.remainderKind).toBe('none');
    expect(fit.scrapPct).toBe(0);
    expect(fit.piecesTotal).toBe(16);
  });

  it('a length shorter than the target gives nothing, and says so', () => {
    const fit = fitRow({ id: 'c', lengthMm: 2950, pcs: 56 }, 3030);
    expect(fit.fits).toBe(false);
    expect(fit.piecesPerPanel).toBe(0);
    expect(fit.piecesTotal).toBe(0);
  });

  it('a saw kerf costs one piece only when the numbers are that tight', () => {
    expect(piecesPerPanel(9200, 3030, 5)).toBe(3);
    expect(remainderAfter(9200, 3030, 3, 5)).toBe(100);
    // 6100 holds two 3030s with 40 mm spare, and a 5 mm blade does not fit in it.
    expect(piecesPerPanel(6100, 3030, 0)).toBe(2);
    expect(piecesPerPanel(6100, 3030, 5)).toBe(2);
    expect(piecesPerPanel(6070, 3030, 5)).toBe(2);
    expect(piecesPerPanel(6060, 3030, 5)).toBe(1);
  });

  it('a remainder shorter than the keepable minimum is scrap, a longer one is an offcut', () => {
    const short = fitRow({ id: 'd', lengthMm: 6100, pcs: 1 }, 3030, 500);
    expect(short.remainderMm).toBe(40);
    expect(short.remainderKind).toBe('scrap');

    const usable = fitRow({ id: 'e', lengthMm: 3500, pcs: 1 }, 3030, 500);
    expect(usable.remainderMm).toBe(470);
    expect(usable.remainderKind).toBe('scrap');

    const big = fitRow({ id: 'f', lengthMm: 5000, pcs: 1 }, 3030, 300);
    expect(big.remainderMm).toBe(1970);
    expect(big.remainderKind).toBe('offcut');
  });
});

describe('the exact plan against the longest-first habit', () => {
  it('two 3030s beats one 5900 for two pieces: 0 mm scrap against 2870 mm', () => {
    const rows = rowsByLength([
      [5900, 1],
      [3030, 2],
    ]);

    const exact = exactPlan(rows, 3030, 2);
    const greedy = greedyPlan(rows, 3030, 2);

    expect(exact).not.toBeNull();
    expect(exact!.pieces).toBe(2);
    expect(exact!.scrapMm).toBe(0);
    expect(exact!.exact).toBe(true);

    expect(greedy.pieces).toBe(2);
    expect(greedy.scrapMm).toBe(2870);
  });

  it('ranks the 0% plan first and marks only the optimal one as exact', () => {
    const rows = rowsByLength([
      [5900, 1],
      [3030, 2],
      [5000, 1],
    ]);
    const result = optimiseCutting({ rows, targetMm: 3030, requested: 2 });

    expect(result.status).toBe('ok');
    expect(result.plans[0].scrapMm).toBe(0);
    expect(result.plans[0].exact).toBe(true);
    expect(result.plans[0].lines.every((line) => line.lengthMm === 3030)).toBe(true);
    expect(result.plans.slice(1).every((plan) => plan.exact === false)).toBe(true);
  });

  it('drops one piece from a panel when that turns scrap into an offcut he can keep', () => {
    const rows = rowsByLength([[6100, 1]]);

    // No keepable minimum: cut the panel to the max, 40 mm is scrap.
    const tight = exactPlan(rows, 3030, 2);
    expect(tight!.pieces).toBe(2);
    expect(tight!.scrapMm).toBe(40);

    // With a 500 mm minimum, one piece plus a 3070 mm offcut wastes nothing.
    const keep = exactPlan(rows, 3030, 1, 500);
    expect(keep!.pieces).toBe(1);
    expect(keep!.scrapMm).toBe(0);
    expect(keep!.offcutMm).toBe(3070);
  });

  it('finds the same answer as brute force on small stock lists', () => {
    // Every combination of panels, so the DP can be checked against the truth
    // instead of against itself.
    const bruteForce = (
      rows: StockRow[],
      targetMm: number,
      need: number,
      minOffcutMm: number
    ): { scrap: number; waste: number } => {
      const panels: StockRow[] = [];
      for (const row of rows) for (let i = 0; i < row.pcs; i += 1) panels.push(row);

      let best: { scrap: number; waste: number } | null = null;
      const walk = (index: number, pieces: number, scrap: number, waste: number) => {
        if (pieces >= need) {
          if (!best || scrap < best.scrap || (scrap === best.scrap && waste < best.waste)) {
            best = { scrap, waste };
          }
          return;
        }
        if (index >= panels.length) return;
        const panel = panels[index];
        const max = piecesPerPanel(panel.lengthMm, targetMm);
        for (const take of [max, max - 1]) {
          if (take < 1) continue;
          const remainder = remainderAfter(panel.lengthMm, targetMm, take);
          const isScrap = remainder > 0 && (minOffcutMm <= 0 || remainder < minOffcutMm);
          walk(index + 1, pieces + take, scrap + (isScrap ? remainder : 0), waste + remainder);
        }
        walk(index + 1, pieces, scrap, waste);
      };
      walk(0, 0, 0, 0);
      return best!;
    };

    const cases: { rows: StockRow[]; target: number; need: number; minOffcut: number }[] = [
      { rows: rowsByLength([[6100, 2], [3030, 1]]), target: 3030, need: 3, minOffcut: 0 },
      { rows: rowsByLength([[6100, 2], [3500, 2]]), target: 3030, need: 4, minOffcut: 500 },
      { rows: rowsByLength([[5000, 2], [3300, 1], [3030, 2]]), target: 1600, need: 5, minOffcut: 0 },
      { rows: rowsByLength([[9200, 1], [6600, 2], [3030, 3]]), target: 2020, need: 6, minOffcut: 200 },
    ];

    for (const testCase of cases) {
      const exact = exactPlan(testCase.rows, testCase.target, testCase.need, testCase.minOffcut);
      const brute = bruteForce(testCase.rows, testCase.target, testCase.need, testCase.minOffcut);
      expect(exact).not.toBeNull();
      expect({ scrap: exact!.scrapMm, waste: exact!.wasteMm }).toEqual(brute);
    }
  });

  it('uses the whole stock when the request is everything it holds', () => {
    const rows = rowsByLength([
      [6600, 2],
      [3000, 2],
    ]);
    const full = fullCutPlan(rows, 3000);
    expect(full.pieces).toBe(2 * 2 + 2 * 1);
    expect(full.scrapMm).toBe(2 * 600);
  });
});

describe('requests the stock cannot meet, and other edge cases', () => {
  it('says how many pieces the stock can actually deliver when it is not enough', () => {
    const rows = rowsByLength([[3030, 2]]);
    const result = optimiseCutting({ rows, targetMm: 3030, requested: 5 });

    expect(result.status).toBe('short');
    expect(result.maxPieces).toBe(2);
    expect(result.plans).toHaveLength(1);
    expect(result.plans[0].pieces).toBe(2);
    expect(result.plans[0].shortfall).toBe(3);
    expect(result.issues.some((issue) => issue.code === 'not_enough_stock')).toBe(true);
  });

  it('refuses a target longer than every stock length instead of returning an empty plan', () => {
    const result = optimiseCutting({ rows: stock(), targetMm: 12000 });
    expect(result.status).toBe('impossible');
    expect(result.plans).toHaveLength(0);
    expect(result.fullCut).toBeNull();
    expect(result.issues[0].code).toBe('target_longer_than_stock');
  });

  it('reports the rows that are too short instead of dropping them quietly', () => {
    const result = optimiseCutting({ rows: stock(), targetMm: 3030 });
    expect(result.issues.some((issue) => issue.code === 'rows_too_short')).toBe(true);
    const short = result.fits.filter((fit) => !fit.fits).map((fit) => fit.lengthMm);
    expect(short).toContain(2950);
    expect(short).toContain(2800);
    expect(short).not.toContain(3030);
  });

  it('flags remainders too short to keep when a minimum is set', () => {
    const result = optimiseCutting({ rows: stock(), targetMm: 3030, minOffcutMm: 500 });
    expect(result.issues.some((issue) => issue.code === 'remainder_too_short')).toBe(true);
  });

  it('asks for a target and stock before calculating anything', () => {
    expect(optimiseCutting({ rows: stock(), targetMm: 0 }).status).toBe('invalid');
    expect(optimiseCutting({ rows: [], targetMm: 3030 }).status).toBe('invalid');
  });

  it('clamps an absurd request instead of running a search it cannot finish', () => {
    const result = optimiseCutting({
      rows: rowsByLength([[9200, 200]]),
      targetMm: 3030,
      requested: 99999,
    });
    // The request is kept as he typed it, the search is not: the plan answers
    // for the cap and the issues say both that and how short the stock is.
    expect(result.requested).toBe(99999);
    expect(result.issues.some((issue) => issue.code === 'request_clamped')).toBe(true);
    expect(MAX_REQUESTED_PIECES).toBe(5000);
    expect(result.status).toBe('short');
    expect(result.maxPieces).toBe(600);
  });

  it('without a request, ranks the lengths to cut first by least scrap', () => {
    const result = optimiseCutting({ rows: stock(), targetMm: 3030 });
    expect(result.status).toBe('ok');
    expect(result.fullCut).not.toBeNull();
    expect(result.fullCut!.pieces).toBe(result.maxPieces);

    const scrapValues = result.plans.map((plan) => plan.scrapPct);
    expect([...scrapValues].sort((a, b) => a - b)).toEqual(scrapValues);
    // 3030 cut to 3030 wastes nothing, so it is first.
    expect(result.plans[0].lines[0].lengthMm).toBe(3030);
    expect(result.plans[0].scrapPct).toBe(0);
  });

  it('gives every plan the pieces and scrap it claims', () => {
    const result = optimiseCutting({ rows: stock(), targetMm: 3030, requested: 40 });
    for (const plan of result.plans) {
      const pieces = plan.lines.reduce((sum, line) => sum + line.pieces, 0);
      const scrap = plan.lines.reduce((sum, line) => sum + line.scrapMm, 0);
      const stockMm = plan.lines.reduce((sum, line) => sum + line.lengthMm * line.panels, 0);
      expect(pieces).toBe(plan.pieces);
      expect(Math.round(scrap * 10) / 10).toBe(plan.scrapMm);
      expect(Math.round(stockMm * 10) / 10).toBe(plan.stockMm);
      expect(plan.pieces).toBeGreaterThanOrEqual(40);
    }
    // With a request the ranking is least material lost, which is what the
    // exact plan minimises; the percentage travels with each plan.
    const scrapValues = result.plans.map((plan) => plan.scrapMm);
    expect([...scrapValues].sort((a, b) => a - b)).toEqual(scrapValues);
  });
});

describe('pasting rows', () => {
  it('reads "pcs length" in the report order and "length pcs" in the other', () => {
    const reportOrder = parseStockText('4 9200\n240 5900', 'pcs-first');
    expect(reportOrder.rows).toEqual([
      { lengthMm: 9200, pcs: 4 },
      { lengthMm: 5900, pcs: 240 },
    ]);
    expect(reportOrder.skipped).toHaveLength(0);

    const lengthFirst = parseStockText('9200 4\n5900 240');
    expect(lengthFirst.rows).toEqual([
      { lengthMm: 9200, pcs: 4 },
      { lengthMm: 5900, pcs: 240 },
    ]);
  });

  it('takes a bare length as one piece and x or * between the numbers', () => {
    expect(parseStockText('3030').rows).toEqual([{ lengthMm: 3030, pcs: 1 }]);
    expect(parseStockText('3030 x 4\n3030*2').rows).toEqual([
      { lengthMm: 3030, pcs: 4 },
      { lengthMm: 3030, pcs: 2 },
    ]);
  });

  it('refuses a row that looks like the order is the other way round, and says which way', () => {
    const result = parseStockText('4 9200');
    expect(result.rows).toHaveLength(0);
    expect(result.skipped[0].reason).toBe('length_too_short');
    expect(result.looksSwapped).toBe(true);
  });

  it('reports the lines it could not read with their line number', () => {
    const result = parseStockText('9200 4\nabc\n9200 four\n9200 0\n');
    expect(result.rows).toHaveLength(1);
    expect(result.skipped.map((skip) => [skip.line, skip.reason])).toEqual([
      [2, 'length_not_number'],
      [3, 'pcs_not_number'],
      [4, 'pcs_not_positive'],
    ]);
  });
});

describe('fitting the whole report at one target', () => {
  it('works every row against 3030 without throwing', () => {
    const fits = fitRows(stock(), 3030);
    expect(fits).toHaveLength(40);
    const totalPieces = fits.reduce((sum, fit) => sum + fit.piecesTotal, 0);
    expect(totalPieces).toBeGreaterThan(0);
    // 240 panels of 7400 give two pieces each, the biggest single contribution.
    expect(fits.find((fit) => fit.lengthMm === 7400)!.piecesTotal).toBe(480);
  });
});