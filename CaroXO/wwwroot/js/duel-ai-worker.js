import { chooseComputerMove } from './duel-ai.js?v=2';

self.onmessage = ({ data }) => {
    self.postMessage(chooseComputerMove(data));
};
