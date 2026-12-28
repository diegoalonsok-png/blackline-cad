/* Styles SVG sheets are standalone XML. Keep legacy AXO helper behavior unchanged;
   normalize its three bare HTML-style marker attributes on the Styles boundary. */
import {northSVG as rawNorth,entrySVG as rawEntry,entryOf} from '../axo/norte.mjs';
export {entryOf};
export const northSVG=(...args)=>rawNorth(...args).replace('<g data-north>','<g data-north="">').replace('<path data-n d=','<path data-n="" d=');
export const entrySVG=(...args)=>rawEntry(...args).replace('<path data-entry d=','<path data-entry="" d=');
