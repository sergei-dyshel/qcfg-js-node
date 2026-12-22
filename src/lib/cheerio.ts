/**
 * @file HTML parsing and jQuery-like querying, with the `slim` build of cheerio.
 *
 *   The `slim` build parses with htmlparser2 only. The full build adds a browser-grade parser and an
 *   HTTP client, which made a bundle about 7 times larger. Unlike a browser, the `slim` parser
 *   inserts no `<tbody>`, so a child selector such as `table > tr` matches the rows of a table
 *   written without one. A selection's elements are read with `.get()`, which returns an array,
 *   rather than the equivalent `.toArray()`: `lint` takes that name for the iterator helper and
 *   fails with `unicorn/no-useless-iterator-to-array` or `unicorn/prefer-iterator-to-array-at-end`,
 *   although a selection is not an iterator.
 */

import { load, type Cheerio, type CheerioAPI, type contains } from "cheerio/slim";

export { load, type Cheerio, type CheerioAPI };

/** Node of a parsed document, such as an element. */
export type AnyNode = Parameters<typeof contains>[0];

/** Element of a parsed document. */
export type Element = Extract<AnyNode, { tagName: string }>;
