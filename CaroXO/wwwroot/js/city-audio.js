const cues = {
    roll: [120, 175, 95], buy: [440, 550, 660], rent: [690, 820, 1040],
    build: [178, 260, 390], sell: [330, 260], mortgage: [310, 200], redeem: [260, 390],
    auction: [375, 500], bid: [520, 630], trade: [349, 440, 523], jail: [220, 147],
    bankrupt: [174, 130, 98], settle: [310, 430], move: [330], card: [400, 530, 660],
    restart: [260, 390, 520]
};

export function createCityAudio() {
    let context;
    return {
        unlock() {
            if (!window.AudioContext) return;
            context ??= new AudioContext();
            if (context.state === 'suspended') context.resume().catch(() => {});
        },
        play(cue) {
            if (context?.state !== 'running' || !cues[cue]) return;
            cues[cue].forEach((frequency, i) => {
                const time = context.currentTime + i * .07;
                const oscillator = context.createOscillator();
                const volume = context.createGain();
                oscillator.type = cue === 'roll' || cue === 'build' ? 'triangle' : 'sine';
                oscillator.frequency.value = frequency;
                volume.gain.setValueAtTime(.001, time);
                volume.gain.exponentialRampToValueAtTime(.074, time + .014);
                volume.gain.exponentialRampToValueAtTime(.001, time + .15);
                oscillator.connect(volume).connect(context.destination);
                oscillator.start(time);
                oscillator.stop(time + .16);
            });
        },
        dispose() {
            if (context) context.close().catch(() => {});
            context = undefined;
        }
    };
}

