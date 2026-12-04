import { describe, expect, it } from "vitest";
import harebourg from "../resources/maps/harebourg.json";
import piRules from "../resources/pi_rules.json";
import { rotateAround, sameCell } from "../src/features/grid";
import { isFloor, parseArenaMap } from "../src/features/map";
import { parsePiRules, totalQuarterTurns } from "../src/features/pi";
import {
  EMPTY_STATS,
  averageSeconds,
  difficultyFor,
  distance,
  generateSituation,
  hasLineOfSight,
  isAligned,
  isUnreachable,
  recordAnswer,
  seededRng,
  type Difficulty,
} from "../src/features/practice";

const m = parseArenaMap(harebourg);
const r = parsePiRules(piRules);
if (!m.ok || !r.ok) throw new Error("données");
const map = m.map;
const rules = r.rules;

describe("générateur reproductible", () => {
  it("même graine → même suite, dans [0, 1)", () => {
    const a = seededRng(42);
    const b = seededRng(42);
    const xs = Array.from({ length: 50 }, () => a());
    expect(Array.from({ length: 50 }, () => b())).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Set(xs).size).toBe(50);
  });
});

describe("ligne de vue (tracé de Pifus)", () => {
  it("dégagée sur une ligne sans obstacle, bloquée par le rocher", () => {
    expect(hasLineOfSight(map, { r: -3, c: -6 }, { r: -3, c: 6 })).toBe(true);
    expect(hasLineOfSight(map, { r: -6, c: -4 }, { r: -6, c: 4 })).toBe(false); // obstacles (−6, −2) et (−6, −1)
    // (−11, 0) et (−11, 1) sont des obstacles : la ligne (−11, −2) → (−11, 3) les traverse.
    expect(hasLineOfSight(map, { r: -11, c: -2 }, { r: -11, c: 3 })).toBe(
      false,
    );
  });
  it("une case voisine est toujours visible ; les extrémités ne bloquent pas", () => {
    expect(hasLineOfSight(map, { r: -11, c: -1 }, { r: -11, c: 0 })).toBe(true);
    expect(hasLineOfSight(map, { r: 0, c: 0 }, { r: 0, c: 0 })).toBe(true);
  });
});

describe("situations jouables", () => {
  const check = (difficulty: Difficulty, seed: number) => {
    const rng = seededRng(seed);
    for (let i = 0; i < 200; i++) {
      const s = generateSituation(map, rules, rng, difficulty);
      expect(s).not.toBeNull();
      if (!s) return;
      expect(s.impossible).toBe(false);
      expect(
        isFloor(map, s.player) &&
          isFloor(map, s.target) &&
          isFloor(map, s.answer),
      ).toBe(true);
      expect(sameCell(s.player, s.target) || sameCell(s.answer, s.target)).toBe(
        false,
      );
      expect(s.answer).toEqual(
        rotateAround(s.target, s.player, totalQuarterTurns(rules, s.hp, 0)!),
      );
      expect(
        hasLineOfSight(map, s.player, s.target) &&
          hasLineOfSight(map, s.player, s.answer),
      ).toBe(true);
      const d = distance(s.player, s.target);
      if (difficulty === "short")
        expect(d >= 2 && d <= 4 && isAligned(s.player, s.target)).toBe(true);
      if (difficulty === "long")
        expect(d >= 5 && d <= 10 && isAligned(s.player, s.target)).toBe(true);
      expect(Number.isInteger(s.hp) && s.hp >= 0 && s.hp <= 100).toBe(true);
    }
  };
  it("courtes", () => check("short", 1));
  it("longues", () => check("long", 2));
  it("avancées", () => check("advanced", 3));

  it("impossibles : la case à viser est hors carte, un trou, un obstacle ou cachée du joueur", () => {
    for (const difficulty of ["short", "long", "advanced"] as const) {
      const rng = seededRng(11);
      let offMap = 0;
      let hidden = 0;
      for (let i = 0; i < 200; i++) {
        const s = generateSituation(map, rules, rng, difficulty, true);
        expect(s?.impossible).toBe(true);
        if (!s) return;
        expect(isFloor(map, s.player) && isFloor(map, s.target)).toBe(true);
        expect(hasLineOfSight(map, s.player, s.target)).toBe(true);
        expect(s.answer).toEqual(
          rotateAround(s.target, s.player, totalQuarterTurns(rules, s.hp, 0)!),
        );
        expect(isUnreachable(map, s.player, s.answer)).toBe(true);
        if (isFloor(map, s.answer)) hidden++;
        else offMap++;
      }
      expect(offMap).toBeGreaterThan(0);
      if (difficulty !== "short") expect(hidden).toBeGreaterThan(0);
    }
  });

  it("une situation jouable a toujours une case à viser atteignable", () => {
    const rng = seededRng(5);
    for (let i = 0; i < 200; i++) {
      const s = generateSituation(map, rules, rng, "advanced")!;
      expect(isUnreachable(map, s.player, s.answer)).toBe(false);
    }
  });

  it("toutes les tranches et des valeurs pile sur les seuils sortent", () => {
    const rng = seededRng(7);
    const hps = new Set<number>();
    for (let i = 0; i < 400; i++)
      hps.add(generateSituation(map, rules, rng, "short")!.hp);
    for (const b of rules.brackets)
      expect([...hps].some((hp) => hp >= b.min && hp <= b.max)).toBe(true);
    for (const edge of [90, 89, 75, 74, 45, 44, 30, 29])
      expect(hps.has(edge)).toBe(true);
  });
});

describe("série", () => {
  it("difficulté progressive", () => {
    expect([0, 2, 3, 5, 6, 20].map(difficultyFor)).toEqual([
      "short",
      "short",
      "long",
      "long",
      "advanced",
      "advanced",
    ]);
  });
  it("bonnes et mauvaises réponses, meilleure série, temps moyen", () => {
    let s = EMPTY_STATS;
    expect(averageSeconds(s)).toBeNull();
    s = recordAnswer(s, true, 2000);
    s = recordAnswer(s, true, 4000);
    s = recordAnswer(s, false, 1000);
    s = recordAnswer(s, true, 3000);
    expect(s).toEqual({
      correct: 3,
      wrong: 1,
      streak: 1,
      bestStreak: 2,
      correctMs: 9000,
    });
    expect(averageSeconds(s)).toBe(3);
  });
});
