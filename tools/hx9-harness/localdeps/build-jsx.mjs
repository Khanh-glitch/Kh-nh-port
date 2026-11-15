/**
 * The import map in the published HTML maps the bare specifier
 * `react/jsx-runtime` to a dedicated URL, so a bundle that *imports* that
 * specifier would import itself. The runtime is therefore re-expressed on top
 * of `react` (which the map points at the real React bundle). Semantics match
 * the production jsx-runtime: it builds a ReactElement from (type, props, key).
 */
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const source = `/* local esm.sh stand-in — tools/hx9-harness/localdeps */
import { createElement, Fragment } from 'react';
export { Fragment };
export function jsx(type, props, key) {
  const config = {};
  for (const name in props) config[name] = props[name];
  if (key !== undefined) config.key = key;
  return createElement(type, config);
}
export const jsxs = jsx;
export const jsxDEV = jsx;
`
writeFileSync(resolve(import.meta.dirname, 'esm/react-jsx.js'), source)
console.log('jsx runtime re-expressed on react.createElement')
