// Wires the agent modules together: the reducer's side effects, live and for log replay.
import { live } from './hooks.js';
import { onIdle, markIdle } from './delivery.js';
import { setCommands } from '../settings.js';
import { place, toolPlaces } from '../repos/places.js';

Object.assign(live, { onIdle, setCommands, place, toolPlaces });
export const replayFx = { onIdle: markIdle, setCommands() {}, place, toolPlaces };
