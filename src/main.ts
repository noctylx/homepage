import { startBeacon } from './animation/beacon';
import { startTrace } from './animation/trace';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.querySelector<HTMLCanvasElement>('.stage');
const plot = document.querySelector<HTMLCanvasElement>('.plot');
const cover = document.querySelector<HTMLElement>('.cover');
const instrument = document.querySelector<HTMLElement>('.instrument');
const field = document.querySelector<HTMLElement>('.portrait-field');
const controls = document.getElementById('controls');
const pen = document.querySelector<HTMLCanvasElement>('.trace canvas')?.getContext('2d');

if (stage && plot && cover && instrument && field && controls) {
  startBeacon({ stage, plot, cover, instrument, field, controls }, reduced);
}
if (pen) startTrace(pen, reduced);
