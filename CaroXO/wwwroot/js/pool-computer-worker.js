import { planPoolShot } from './pool-computer.js';

self.addEventListener('message', ({ data }) => self.postMessage(planPoolShot(data.game, data.difficulty)));
