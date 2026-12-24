/**
 * The multi-target optimiser: one stock list, a table of target lengths, one
 * plan over all of them.
 *
 * The numbers pinned here are the ones that decide the plan: the split per
 * panel, the pieces each target gets against what he asked for, the scrap, and
 * the cases where cutting the targets one at a time (or longest first) is the
 * wrong answer. The stock is synthetic, shaped like a printed report but with
 * invented figures.
 */

import { describe, expect, it } from 'vitest';
import {
  MAX_TARGETS,
  MultiPlan,
  StockRow,
  TargetRow,
  exactMultiPlan,
  heuristicMultiPlan,
  optimiseCuttingMulti,
  patternsForLength,
} from './cutting';

const rowsByLength = (pairs: [number, number][]): StockRow[] =>
  pairs.map(([lengthMm, pcs], index) => ({ id: `s${index + 1}`, lengthMm, pcs }));

const targets = (pairs: [number, number][]): TargetRow[] =>
  pairs.map(([lengthMm, requested], index) => ({ id: `t${index + 1}`, lengthMm, requested }));

/** Scrap the way the optimiser counts it: remainders too short to keep, plus pieces cut past the request. */
const scrapOf = (plan: MultiPlan): number => plan.scrapMm;

/**
 * The answer by exhaustion: every pattern on every panel, nothing skipped, so
 * it is the true least-scrap number for the small stock lists used below.
 */
const bruteForceScrap = (
  rows: StockRow[],
  wanted: TargetRow[],
  minOffcutMm = 0,
  kerfMm = 0
): number => {
  const panels: number[] = [];
  for (const row of rows) for (let i = 0; i < Math.floor(row.pcs); i += 1) panels.push(row.lengthMm);
  const patterns = panels.map((length) => patternsForLength(length, wanted, kerfMm));
  let best = Infinity;
  const counts = new Array(wanted.length).fill(0);
  const walk = (index: number, scrap: number): void => {
    if (scrap >= best) return;
    if (index === panels.length) {
      let extra = 0;
      for (let t = 0; t < wanted.length; t += 1) {
        if (counts[t] < wanted[t].requested) return;
        extra += Math.max(0, counts[t] - wanted[t].requested) * wanted[t].lengthMm;
      }
      best = Math.min(best, scrap + extra);
      return;
    }
    // A panel he does not touch costs nothing, so the search may skip it.
    walk(index + 1, scrap);
    for (const pattern of patterns[index]) {
      if (pattern.pieces === 0) continue;
      const remainderScrap =
        pattern.remainderMm > 0 && (minOffcutMm <= 0 || pattern.remainderMm < minOffcutMm)
          ? pattern.remainderMm
          : 0;
      pattern.counts.forEach((count, t) => {
        counts[t] += count;
      });
      walk(index + 1, scrap + remainderScrap);
      pattern.counts.forEach((count, t) => {
        counts[t] -= count;
      });
    }
  };
  walk(0, 0);
  return best;
};

describe('a plan over several targets at once', () => {
  it('cuts one 10550 into 3 x 3030 + 1 x 1450 with 10 mm left over', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[10550, 1]]),
      targets: targets([
        [3030, 3],
        [1450, 1],
      ]),
    });

    expect(result.status).toBe('ok');
    expect(result.exact).toBe(true);
    expect(result.plan?.panels).toBe(1);
    expect(result.plan?.lines).toHaveLength(1);
    const line = result.plan!.lines[0];
    expect(line.lengthMm).toBe(10550);
    expect(line.panels).toBe(1);
    expect(line.cuts).toEqual([
      { targetId: 't1', lengthMm: 3030, count: 3 },
      { targetId: 't2', lengthMm: 1450, count: 1 },
    ]);
    expect(line.remainderMm).toBe(10);
    expect(result.plan?.scrapMm).toBe(10);
    expect(result.deliveries.map((d) => [d.lengthMm, d.delivered, d.shortfall])).toEqual([
      [3030, 3, 0],
      [1450, 1, 0],
    ]);
  });

  it('meets a three-target order from a mixed stock list, and says how much each target got', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([
        [9200, 2],
        [7400, 1],
        [4900, 2],
      ]),
      targets: targets([
        [3030, 6],
        [1450, 3],
        [900, 4],
      ]),
    });

    expect(result.status).toBe('ok');
    expect(result.plan?.shortfallTotal).toBe(0);
    for (const delivery of result.deliveries) {
      expect(delivery.delivered).toBeGreaterThanOrEqual(delivery.requested);
      expect(delivery.shortfall).toBe(0);
    }
    // Whatever it picks, the plan's own numbers have to add up.
    const lineScrap = result.plan!.lines.reduce((sum, line) => sum + line.scrapMm, 0);
    const extra = result.plan!.deliveries.reduce(
      (sum, delivery) => sum + delivery.extra * delivery.lengthMm,
      0
    );
    expect(Math.round(result.plan!.scrapMm * 10) / 10).toBe(Math.round((lineScrap + extra) * 10) / 10);
  });

  it('cuts the panels in an order that leaves the wasteful ones for last', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([
        [9200, 1],
        [3100, 1],
      ]),
      targets: targets([[3030, 2]]),
    });

    const wastePerPiece = result.plan!.lines.map(
      (line) => (line.scrapMm + line.offcutMm) / Math.max(1, line.pieces)
    );
    const sorted = [...wastePerPiece].sort((a, b) => a - b);
    expect(wastePerPiece).toEqual(sorted);
  });
});

describe('where cutting one target at a time goes wrong', () => {
  it('beats the best-fit habit by keeping a 4000 back for the piece only it can give', () => {
    // Two 7000s and one 4000. Best fit fills the first 7000 with 3000 + 2 x
    // 2000 and then has to cut the second 3000 from a 7000, wasting 4000. The
    // least-scrap plan cuts 3000 + 2 x 2000 from one 7000 and the second 3000
    // from the 4000, wasting 1000.
    const rows = rowsByLength([
      [7000, 2],
      [4000, 1],
    ]);
    const wanted = targets([
      [3000, 2],
      [2000, 2],
    ]);

    const exact = exactMultiPlan(rows, wanted);
    const habit = heuristicMultiPlan(rows, wanted);

    expect(exact?.scrapMm).toBe(1000);
    expect(scrapOf(habit)).toBe(4000);
    expect(exact!.scrapMm).toBeLessThan(scrapOf(habit));
    expect(exact!.deliveries.every((delivery) => delivery.shortfall === 0)).toBe(true);
  });

  it('meets an order that one target at a time cannot meet at all', () => {
    // Cutting 3000s first takes both 5000s and leaves nothing for the 2000s.
    // Planned together, one 5000 carries 3000 + 2000 with nothing left over.
    const rows = rowsByLength([
      [5000, 2],
    ]);
    const wanted = targets([
      [3000, 2],
      [2000, 2],
    ]);

    const plan = exactMultiPlan(rows, wanted);
    expect(plan?.shortfallTotal).toBe(0);
    expect(plan?.scrapMm).toBe(0);
    expect(plan?.panels).toBe(2);
    // The same pattern twice is one instruction: two panels cut 3000 + 2000.
    expect(plan?.lines).toHaveLength(1);
    expect(plan?.lines[0].panels).toBe(2);
    expect(plan?.lines[0].cuts.map((cut) => `${cut.count}x${cut.lengthMm}`)).toEqual([
      '1x3000',
      '1x2000',
    ]);
  });

  it('finds the same least-scrap number as an exhaustive search', () => {
    const cases: { rows: [number, number][]; wanted: [number, number][] }[] = [
      { rows: [[9200, 1], [6100, 1]], wanted: [[3030, 3], [1450, 2]] },
      { rows: [[10550, 1], [7400, 2]], wanted: [[3030, 2], [1450, 3], [900, 2]] },
      { rows: [[5000, 2], [3000, 1]], wanted: [[2000, 2], [1000, 3]] },
      { rows: [[6200, 2]], wanted: [[2000, 3], [1100, 2]] },
      { rows: [[4800, 1], [4000, 1], [3600, 1]], wanted: [[1200, 4], [800, 2]] },
    ];

    for (const item of cases) {
      const rows = rowsByLength(item.rows);
      const wanted = targets(item.wanted);
      const plan = exactMultiPlan(rows, wanted);
      expect(plan).not.toBeNull();
      expect(scrapOf(plan!)).toBe(bruteForceScrap(rows, wanted));
    }
  });

  it('keeps a keepable offcut instead of cutting one piece too many', () => {
    // 6100 for one 3000: one piece leaves 3100 he can keep, two pieces leave
    // 100 mm of scrap plus a piece nobody asked for.
    const plan = exactMultiPlan(rowsByLength([[6100, 1]]), targets([[3000, 1]]), 200);
    expect(plan?.deliveries[0].delivered).toBe(1);
    expect(plan?.deliveries[0].extra).toBe(0);
    expect(plan?.offcutMm).toBe(3100);
    expect(plan?.scrapMm).toBe(0);
  });

  it('counts the pieces it cuts past the request as scrap, not as free material', () => {
    const plan = exactMultiPlan(rowsByLength([[6100, 1]]), targets([[3000, 1]]));
    // With nothing worth keeping, one piece leaves 3100 of scrap and two pieces
    // leave 100 of scrap plus a 3000 piece nobody asked for: the same material,
    // so the tie is broken on panels and the plan stays at one piece.
    expect(plan?.scrapMm).toBe(3100);
    expect(plan?.deliveries[0].delivered).toBe(1);
  });
});

describe('orders and stock lists that cannot be met', () => {
  it('says which target is longer than every stock length', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[6000, 2]]),
      targets: targets([
        [3030, 2],
        [7000, 1],
      ]),
    });

    expect(result.status).toBe('short');
    expect(result.issues.some((issue) => issue.code === 'target_longer_than_stock')).toBe(true);
    const long = result.deliveries.find((delivery) => delivery.lengthMm === 7000);
    expect(long?.delivered).toBe(0);
    expect(long?.shortfall).toBe(1);
  });

  it('says how many pieces the stock can give when the order is bigger than it', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[6100, 1]]),
      targets: targets([[3000, 4]]),
    });

    expect(result.status).toBe('short');
    expect(result.issues.some((issue) => issue.code === 'not_enough_stock')).toBe(true);
    expect(result.deliveries[0].delivered).toBe(2);
    expect(result.deliveries[0].shortfall).toBe(2);
  });

  it('asks for targets and stock before planning anything', () => {
    const noTargets = optimiseCuttingMulti({ rows: rowsByLength([[6100, 1]]), targets: [] });
    expect(noTargets.status).toBe('invalid');
    expect(noTargets.issues[0].code).toBe('no_targets');

    const noStock = optimiseCuttingMulti({ rows: [], targets: targets([[3030, 1]]) });
    expect(noStock.status).toBe('invalid');
    expect(noStock.issues[0].code).toBe('no_stock');
  });

  it('leaves out a target row with no length or no pieces, and says so', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[6100, 1]]),
      targets: targets([
        [3000, 2],
        [0, 4],
        [1500, 0],
      ]),
    });

    expect(result.targets).toHaveLength(1);
    expect(result.issues.some((issue) => issue.code === 'target_rows_ignored')).toBe(true);
  });

  it('refuses more than the target limit instead of planning a table it cannot hold', () => {
    const many = Array.from({ length: MAX_TARGETS + 2 }, (_, index) => [3000 - index * 10, 1] as [number, number]);
    const result = optimiseCuttingMulti({ rows: rowsByLength([[9000, 4]]), targets: targets(many) });
    expect(result.targets.length).toBe(MAX_TARGETS);
  });
});

describe('exact where it can be, honest where it cannot', () => {
  it('proves the small instance and says it did', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[9200, 2]]),
      targets: targets([
        [3030, 4],
        [1450, 2],
      ]),
    });
    expect(result.exact).toBe(true);
    expect(result.plan?.kind).toBe('optimal');
    expect(result.issues.some((issue) => issue.code === 'plan_not_proved')).toBe(false);
  });

  it('falls back to a best-fit plan on an order too big to prove, and says it is not proved', () => {
    const result = optimiseCuttingMulti({
      rows: rowsByLength([[9200, 40]]),
      targets: targets([
        [3030, 40],
        [1450, 40],
        [900, 40],
      ]),
    });

    expect(result.exact).toBe(false);
    expect(result.plan?.kind).toBe('heuristic');
    expect(result.issues.some((issue) => issue.code === 'plan_not_proved')).toBe(true);
    // The best fit still has to deliver the order when the stock can.
    expect(result.plan!.deliveries.every((delivery) => delivery.shortfall === 0)).toBe(true);
  });

  it('counts the kerf on every cut between pieces, and not after the last one', () => {
    const patterns = patternsForLength(9200, [{ lengthMm: 3030 }], 5);
    const best = patterns.reduce((top, pattern) => (pattern.pieces > top.pieces ? pattern : top), patterns[0]);
    expect(best.pieces).toBe(3);
    expect(best.remainderMm).toBe(100);
  });
});