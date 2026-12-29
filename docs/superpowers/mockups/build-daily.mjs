// Builds daily-journey.html, a clickable sketch for the owner. Not part of the app. Run: node docs/superpowers/mockups/build-daily.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const css = readFileSync(new URL('../../../src/ui/pieces.css', here), 'utf8');
const matte = css.slice(css.indexOf('[data-set=matte]{'));
const vars = matte.slice(matte.indexOf('{') + 1, matte.indexOf('}'));
writeFileSync(new URL('daily-journey.html', here), readFileSync(new URL('daily-journey.src.html', here), 'utf8').replace('/*PIECES*/', () => ':root{' + vars + '}'));
