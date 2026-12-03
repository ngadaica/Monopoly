const theme = new URL('../assets/pho-sang.wav', import.meta.url);
const musicVolume = .26;

const tune = (notes, { type = 'sine', interval = .075, length = .18, level = .15 } = {}) =>
    notes.map((frequency, index) => ({ frequency, type, at: index * interval, length, level }));
const tap = (frequency, at = 0, length = .065, level = .14, filter = 'bandpass') =>
    ({ frequency, at, length, level, filter });
const sweep = (frequency, end, length, level, type = 'triangle') =>
    ({ frequency, end, length, level, type, at: 0 });

const coins = [...tune([659, 988, 1319], { interval: .048, length: .21, level: .12 }), tap(3900, .065, .09, .075)];
const hammer = [tap(600), tap(490, .105, .09, .19), ...tune([247], { length: .11, level: .10, type: 'triangle' })];
const paper = [tap(1600, 0, .11, .14), tap(2600, .10, .09, .09)];
const chime = tune([587, 740, 880], { length: .22 });
const accept = [tap(1900, 0, .055, .09), ...tune([440, 554, 740], { length: .19 })];
const drop = tune([330, 247], { length: .17, level: .12, type: 'triangle' });

const cues = {
    roll: [tap(820, 0, .08, .24), tap(1200, .07, .085, .2), tap(690, .16, .10, .26), tap(920, .25, .10, .15)],
    'dice-pair': tune([622, 831, 1047], { interval: .06, length: .20 }),
    step: [tap(490, 0, .045, .08)],
    move: [tap(540, 0, .065, .16), ...tune([360], { length: .09, level: .075 })],
    'pass-start': tune([523, 659, 784], { interval: .055, level: .12 }),
    'buy-offer': tune([329, 440], { level: .095 }),
    buy: coins,
    rent: [...tune([554, 440], { level: .13 }), tap(3200, 0, .11, .10)],
    tax: [tap(510), ...drop],
    debt: tune([220, 196, 165], { interval: .13, length: .22, level: .17, type: 'triangle' }),
    build: hammer,
    sell: [tap(680), ...tune([465, 349, 294], { interval: .045, level: .11 })],
    mortgage: [tap(450, 0, .10, .18), ...drop],
    redeem: accept,
    'auction-open': [tap(420, 0, .11, .34), tap(780, .15, .115, .29), ...tune([294, 392], { level: .12 })],
    bid: [tap(1100, 0, .055, .19), ...tune([659, 784], { interval: .045, length: .14, level: .13 })],
    'auction-pass': [tap(850, 0, .07, .11), ...tune([320], { length: .12, level: .11 })],
    'auction-close': [tap(440, 0, .13, .25), ...drop],
    'auction-win': [tap(510, 0, .11, .30), ...tune([440, 554, 659, 880], { interval: .09, length: .24 })],
    'trade-offer': [tap(1440), ...tune([392, 523], { length: .23 })],
    'trade-accept': accept,
    'trade-decline': drop,
    jail: [tap(2100, 0, .25, .23), tap(850, .11, .11, .15), sweep(178, 91, .34, .19)],
    'jail-release': [tap(3150, 0, .12, .20), ...tune([415, 554], { interval: .10 })],
    'jail-locked': [tap(1350, 0, .12, .19), sweep(190, 129, .21, .13)],
    bankrupt: [sweep(170, 45, .56, .22), ...tune([247, 196, 147], { interval: .10, length: .27 })],
    settle: [...paper, ...tune([440, 554], { length: .17 })],
    rescue: accept,
    card: paper,
    'card-chance': [...paper, ...tune([523, 784, 988], { interval: .07 })],
    'card-post': [...paper, ...tune([554, 440, 659], { interval: .075, type: 'triangle', level: .11 })],
    'shop-open': tune([659, 880, 659], { interval: .08, length: .24, level: .12 }),
    'shop-buy': [tap(2050, 0, .07, .12), ...coins],
    'shop-leave': [tap(590), ...tune([350], { length: .12, level: .09 })],
    'item-insurance': [sweep(320, 465, .23, .14), ...tune([784], { length: .23, level: .11 })],
    'item-key': [tap(3500, 0, .10, .19), tap(2800, .09, .11, .16), ...tune([698, 1047], { level: .12 })],
    'item-walk': [...paper, tap(495, .09), tap(550, .19)],
    'item-permit': [...paper, ...hammer],
    'item-coupon': [...paper, ...tune([440, 880], { interval: .085, level: .12 })],
    'item-refresh': [tap(1550, 0, .16, .24), ...tune([392, 523, 784], { interval: .045 })],
    'item-dividend': [...coins, ...tune([1047, 1568], { interval: .16, length: .23, level: .095 })],
    'item-bailout': [sweep(222, 484, .26, .13), ...tune([392, 523, 659], { interval: .10 })],
    'item-policy': [tap(610, 0, .085, .23), ...tune([294, 587, 880], { interval: .10, type: 'triangle', level: .12 })],
    'item-bomb': [tap(440, 0, .10, .21), ...tune([988, 1319], { interval: .095, length: .09, level: .15 })],
    'item-third-die': [tap(860), tap(760, .06), tap(930, .12), ...tune([659, 988], { interval: .075, level: .13 })],
    'bomb-hit': [tap(185, 0, .44, .6, 'lowpass'), tap(1150, .06, .20, .21), sweep(119, 37, .44, .37)],
    'stop-sign': [tap(1070, 0, .105, .26), sweep(395, 184, .20, .19)],
    'stop-place': [tap(740, 0, .09, .25), ...tune([415, 622], { interval: .052, level: .11 })],
    'rail-travel': [tap(700, 0, .18, .22), sweep(455, 318, .26, .13, 'sine')],
    'power-up': [sweep(620, 1250, .21, .15, 'sawtooth'), tap(2680, 0, .16, .12)],
    character: tune([440, 554, 740], { level: .12 }),
    mission: [...paper, ...tune([523, 659], { level: .11 })],
    'mission-complete': tune([523, 659, 784, 1047], { length: .26 }),
    'core-draft': [...paper, ...tune([392, 494, 587, 784], { interval: .10 })],
    'core-roll': [tap(1700, 0, .17, .25), ...tune([466, 627], { interval: .055, level: .12 })],
    upgrade: chime,
    'city-core': [tap(1030), ...tune([392, 622, 784], { length: .18, level: .12 })],
    skill: [sweep(247, 494, .23, .14), ...tune([659, 880], { length: .22 })],
    'skill-0': coins,
    'skill-1': hammer,
    'skill-2': [tap(1530, 0, .14, .20), ...tune([349, 523, 698], { interval: .057 })],
    'skill-3': accept,
    'skill-4': [sweep(880, 284, .23, .15), tap(2460, .13, .11, .17)],
    'skill-5': [sweep(190, 880, .29, .15), ...tune([659, 988, 1319], { interval: .058, level: .10 })],
    'skill-6': [tap(630, 0, .29, .39, 'lowpass'), sweep(175, 62, .31, .26)],
    'skill-7': [sweep(315, 155, .46, .19, 'sine'), ...tune([294, 349, 277], { interval: .11, length: .28, level: .12 })],
    evolution: tune([392, 523, 659, 784, 1047], { interval: .09, length: .32 }),
    trait: [...paper, ...chime],
    'world-warning': tune([440, 587, 523], { interval: .13, length: .25, type: 'triangle', level: .13 }),
    'world-start': [tap(440, 0, .13, .25), ...tune([294, 440, 587, 784], { interval: .11, length: .29, type: 'triangle' })],
    'city-pause': drop,
    'city-resume': tune([294, 440], { level: .11 }),
    victory: [...tune([392, 523, 659, 784, 1047], { interval: .13, length: .38 }), tap(2200, .46, .27, .085)],
    defeat: tune([440, 349, 294, 220], { interval: .16, length: .32, level: .13 }),
    restart: tune([294, 392, 523], { level: .12 }),
    panel: [tap(1150, 0, .055, .11)],
    sticker: tune([590, 885], { interval: .047, length: .13, level: .11 })
};

const featuredCues = new Set(['auction-open', 'auction-win', 'bomb-hit', 'evolution', 'world-start', 'victory', 'defeat']);

export function createCityAudio() {
    let context;
    let musicBus;
    let effectsBus;
    let noiseBuffer;
    let musicBuffer;
    let musicLoad;
    let musicTrack;
    let musicOffset = 0;
    let musicEnabled = false;
    let effectsEnabled = false;

    function stopMusic() {
        if (!musicTrack) return;
        const now = context.currentTime;
        const { source, gain, startedAt } = musicTrack;
        musicOffset = (musicOffset + now - startedAt) % musicBuffer.duration;
        gain.gain.setTargetAtTime(0, now, .033);
        source.stop(now + .16);
        musicTrack = undefined;
    }

    function syncMusic() {
        if (!musicEnabled || context?.state !== 'running') {
            stopMusic();
            return;
        }
        if (musicTrack) return;
        if (!musicBuffer) {
            if (!musicLoad) {
                const decoder = context;
                musicLoad = fetch(theme).then(response => {
                    if (!response.ok) throw new Error('Music could not be loaded');
                    return response.arrayBuffer();
                }).then(data => decoder.decodeAudioData(data)).then(buffer => { musicBuffer = buffer; })
                    .catch(() => {}).finally(() => {
                        musicLoad = undefined;
                        if (musicBuffer) syncMusic();
                    });
            }
            return;
        }
        const source = context.createBufferSource();
        const gain = context.createGain();
        const startedAt = context.currentTime;
        source.buffer = musicBuffer;
        source.loop = true;
        gain.gain.value = 0;
        gain.gain.setTargetAtTime(1, startedAt, .11);
        source.connect(gain).connect(musicBus);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start(startedAt, musicOffset);
        musicTrack = { source, gain, startedAt };
    }

    function noise() {
        if (!noiseBuffer) {
            noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
            const samples = noiseBuffer.getChannelData(0);
            for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
        }
        return noiseBuffer;
    }

    function playVoice({ frequency, end, type, filter, at, length, level }, now) {
        const start = now + at;
        const volume = context.createGain();
        const source = filter ? context.createBufferSource() : context.createOscillator();
        let toneFilter;
        if (filter) {
            source.buffer = noise();
            toneFilter = context.createBiquadFilter();
            toneFilter.type = filter;
            toneFilter.frequency.value = frequency;
            toneFilter.Q.value = .85;
            source.connect(toneFilter).connect(volume);
        } else {
            source.type = type;
            source.frequency.setValueAtTime(frequency, start);
            if (end) source.frequency.exponentialRampToValueAtTime(end, start + length);
            source.connect(volume);
        }
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(level, start + (filter ? .004 : .014));
        volume.gain.exponentialRampToValueAtTime(.0001, start + length);
        volume.connect(effectsBus);
        source.onended = () => { source.disconnect(); toneFilter?.disconnect(); volume.disconnect(); };
        source.start(start);
        source.stop(start + length + .015);
    }

    return {
        settings({ music, sound }) {
            musicEnabled = music;
            effectsEnabled = sound;
            if (effectsBus) effectsBus.gain.value = sound ? .55 : 0;
            syncMusic();
        },
        unlock() {
            if ((!musicEnabled && !effectsEnabled) || !window.AudioContext) return;
            if (!context) {
                context = new AudioContext();
                musicBus = context.createGain();
                musicBus.gain.value = musicVolume;
                musicBus.connect(context.destination);
                effectsBus = context.createGain();
                effectsBus.gain.value = effectsEnabled ? .55 : 0;
                effectsBus.connect(context.destination);
            }
            if (context.state === 'running') syncMusic();
            else context.resume().then(syncMusic).catch(() => {});
        },
        play(cue) {
            if (!effectsEnabled || context?.state !== 'running' || !Object.hasOwn(cues, cue)) return;
            const now = context.currentTime;
            if (musicTrack && featuredCues.has(cue)) {
                const gain = musicBus.gain;
                gain.cancelScheduledValues(now);
                gain.setTargetAtTime(.13, now, .04);
                gain.setTargetAtTime(musicVolume, now + .45, .18);
            }
            for (const voice of cues[cue]) playVoice(voice, now);
        },
        dispose() {
            if (!context) return;
            stopMusic();
            context.close().catch(() => {});
            context = musicBus = effectsBus = noiseBuffer = undefined;
            musicOffset = 0;
        }
    };
}
