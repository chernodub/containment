// Native ship units. These solids wear the authored incident meshes. Keeping
// them separate from architectural obstacles avoids generating a stock cabinet
// or cutting a hole in the floor underneath the prop.
import {rectangles} from './shipArchitecturePlan';
import type {Rect} from './types';

export const INCIDENT_OBSTACLES: Readonly<Record<string, readonly Rect[]>> = Object.freeze({
  'containment-annulus': rectangles([[534,465,28,56],[534,537,28,20]]),
  'manual-control-chamber': rectangles([[366,539,128,60],[451,621,51,41]]),
  'overload-floor': rectangles([[436,304,181,84],[447,372,38,38]]),
});
