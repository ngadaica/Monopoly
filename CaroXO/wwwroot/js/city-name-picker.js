import { cityNameLimit, cityNamesAreDistinct, cleanCityName } from './city-roguelite.js';

export function setupCityNamePicker(submit) {
    const panel = document.querySelector('#city-name-picker');
    const heading = panel.querySelector('h2');
    const status = panel.querySelector('[role="status"]');
    const fields = panel.querySelector('fieldset');
    const error = panel.querySelector('[role="alert"]');
    const button = panel.querySelector('button');
    let seatsKey;
    let reserved = [];

    function showError(message = '') {
        error.textContent = message;
        error.hidden = !message;
    }

    fields.addEventListener('input', () => showError());
    panel.addEventListener('submit', event => {
        event.preventDefault();
        if (button.disabled) return;
        const names = Array.from(fields.querySelectorAll('input'), input => cleanCityName(input.value));
        if (names.some(name => !name)) {
            showError('Nhập tên từ 1 đến ' + cityNameLimit + ' ký tự cho mỗi người chơi.');
            return;
        }
        if (!cityNamesAreDistinct([...reserved, ...names])) {
            showError('Mỗi người cần một tên khác nhau.');
            return;
        }
        submit(names);
    });

    return {
        update({ open = false, seats = [], message = '', allowed = false, taken = [] } = {}) {
            const entered = open && panel.hidden;
            panel.hidden = !open;
            if (!open) {
                seatsKey = undefined;
                return;
            }
            reserved = taken;
            if (status.textContent !== message) status.textContent = message;
            const key = seats.map(({ seat }) => seat).join(',');
            if (key !== seatsKey) {
                seatsKey = key;
                fields.replaceChildren(...seats.map(({ label: caption }) => {
                    const label = document.createElement('label');
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.name = 'player-name';
                    input.required = true;
                    input.maxLength = cityNameLimit;
                    input.autocomplete = 'off';
                    label.append(caption, input);
                    return label;
                }));
                showError();
            }
            fields.disabled = !allowed;
            button.disabled = !allowed || !seats.length;
            button.hidden = !seats.length;
            fields.hidden = !seats.length;
            if (entered) heading.focus({ preventScroll: true });
        }
    };
}
