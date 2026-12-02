import { chooseComputerMove } from './duel-ai.js?v=1';

self.onmessage = ({ data }) => {
    self.postMessage(chooseComputerMove(data));
};
