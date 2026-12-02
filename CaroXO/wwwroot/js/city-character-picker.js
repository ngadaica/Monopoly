import { cityCharacters } from './city-roguelite.js';
import { cityPortraitStyle } from './city-character-art.js';

export function setupCityCharacterPicker(select) {
    const panel = document.querySelector('#city-character-picker');
    const heading = panel.querySelector('h2');
    const status = panel.querySelector('[role="status"]');
    const cards = panel.querySelector('.city-character-cards');
    const confirm = panel.querySelector('button');
    let currentTurn = null;

    cityCharacters.forEach((character, id) => {
        const card = document.createElement('label');
        card.className = 'city-character-card';
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'city-character';
        input.value = id;
        const portrait = document.createElement('span');
        portrait.className = 'city-character-portrait';
        portrait.setAttribute('style', cityPortraitStyle(id));
        portrait.setAttribute('aria-hidden', 'true');
        const name = document.createElement('strong');
        name.textContent = character.name;
        const passive = document.createElement('span');
        passive.textContent = character.passive;
        const skill = document.createElement('span');
        skill.className = 'city-character-skill';
        skill.textContent = character.skill + ' · Hồi ' + character.cooldown + ' lượt';
        card.append(input, portrait, name, passive, skill);
        cards.append(card);
    });

    function updateConfirm() {
        confirm.disabled = cards.disabled || !cards.querySelector(':checked');
    }
    cards.addEventListener('change', updateConfirm);
    panel.addEventListener('submit', event => {
        event.preventDefault();
        const choice = cards.querySelector(':checked');
        if (choice && !confirm.disabled) select(Number(choice.value));
    });

    return {
        update({ open = false, turn = null, message = '', allowed = false } = {}) {
            const entered = open && (panel.hidden || turn !== currentTurn);
            if (entered) {
                const choice = cards.querySelector(':checked');
                if (choice) choice.checked = false;
            }
            currentTurn = turn;
            panel.hidden = !open;
            cards.disabled = !allowed;
            if (status.textContent !== message) status.textContent = message;
            updateConfirm();
            if (entered) heading.focus({ preventScroll: true });
        }
    };
}
