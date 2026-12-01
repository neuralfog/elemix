import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type State = {
    read: string;
};

// #component #no-shadow
export class RefLightApp extends Component {
    field = ref<HTMLInputElement>();

    // #state
    state: State = { read: '' };

    read = (): void => {
        const el = this.field.value;
        this.state.read = el
            ? `${el.className}:${el.parentElement === this}:${this.shadowRoot === null}`
            : 'none';
    };

    template = (): Template => tpl`
        <input class="light-field" type="text" :ref=${this.field} />
        <button class="read" @click=${this.read}>Read</button>
        <div class="out">${this.state.read}</div>
    `;
}
