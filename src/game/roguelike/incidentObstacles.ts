// Native ship units. These solids wear the authored incident meshes. Keeping
// them separate from architectural obstacles avoids generating a stock cabinet
// or cutting a hole in the floor underneath the prop.
import {rectangles} from './shipArchitecturePlan';
import type {Rect} from './types';

export const INCIDENT_OBSTACLES: Readonly<Record<string, readonly Rect[]>> = Object.freeze({
});
