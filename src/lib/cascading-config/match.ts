/**
 * @file Conditions on names, and conditions combined with `and`, `or` and `not`.
 *
 *   Rules of a cascading configuration take them as their conditions: a name is matched exactly, by a
 *   glob pattern or by a regular expression, and conditions of any kind nest under the boolean
 *   combinators.
 */

import { isPlainObject } from "@sergei-dyshel/typescript/object";
import { match, P } from "@sergei-dyshel/typescript/pattern";
import { fileMatch } from "../glob";

/** Condition on a name: the exact name, a minimatch pattern or a regular expression. */
export type NameMatch = string | { pattern: string } | { regex: string };

/**
 * Condition built from conditions `M` with `and`, `or` and `not`, nested freely.
 *
 * NOTE: `M` declares none of the keys `and`, `or` and `not`, which mark a combinator.
 */
export type BoolMatch<M> = M | Combinator<M>;

/**
 * Test a name against a condition, which matches the whole name in every form.
 *
 * An invalid regular expression throws its `SyntaxError` here, since the schema of the condition
 * does not compile it.
 */
export function matchName(name: string, condition: NameMatch): boolean {
  return match(condition)
    .with(P.string, (exact) => name === exact)
    .with({ pattern: P.string }, ({ pattern }) => fileMatch(name, pattern))
    .with({ regex: P.string }, ({ regex }) => new RegExp(`^(?:${regex})$`).test(name))
    .exhaustive();
}

/**
 * Test a combined condition, testing each condition it combines with the callback.
 */
export function matchBool<M>(condition: BoolMatch<M>, matches: (leaf: M) => boolean): boolean {
  if (!isCombinator(condition)) return matches(condition);
  // DEP: ts-pattern cannot narrow the generic `not` operand (gvergnaud/ts-pattern#72), so cast it
  return match(condition)
    .with({ and: P.select() }, (and) => and.every((operand) => matchBool(operand, matches)))
    .with({ or: P.select() }, (or) => or.some((operand) => matchBool(operand, matches)))
    .with({ not: P.select() }, (not) => !matchBool(not as BoolMatch<M>, matches))
    .exhaustive();
}

// PRIVATE

/** Condition that combines other conditions. */
type Combinator<M> = { and: BoolMatch<M>[] } | { or: BoolMatch<M>[] } | { not: BoolMatch<M> };

/**
 * Test whether the condition combines other conditions.
 */
function isCombinator<M>(condition: BoolMatch<M>): condition is Combinator<M> {
  return (
    isPlainObject(condition) && ("and" in condition || "or" in condition || "not" in condition)
  );
}
