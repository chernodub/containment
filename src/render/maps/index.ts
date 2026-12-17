import type {TemplateId} from '../../game/roguelike/types';
import {mapPlan} from '../../game/maps';
import type {MapBuilder,MapScene} from './contract';
import {awakeningBay} from './awakeningBay';

const SCENES:Readonly<Partial<Record<TemplateId,MapBuilder>>>={
 'awakening-bay':awakeningBay,
};

export function buildMapScene(id:TemplateId):MapScene|undefined{
 const plan=mapPlan(id),build=SCENES[id];
 return plan&&build?.(plan);
}
