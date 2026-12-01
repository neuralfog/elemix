import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './RefPropField';

type State = {
    read: string;
    boxed: string;
};

// #component
export class RefPropApp extends Component {
    input = ref<HTMLInputElement>();

    box = ref('start');

    // #state
    state: State = { read: '', boxed: '' };

    focusField = (): void => {
        this.input.value?.focus();
    };

    readField = (): void => {
        const el = this.input.value;
        this.state.read = el ? `${el.tagName}.${el.className}` : 'none';
    };

    readBox = (): void => {
        this.state.boxed = this.box.value;
    };

    template = (): Template => tpl`
        <ref-prop-field :input=${this.input} :box=${this.box} />
        <button class="focus" @click=${this.focusField}>Focus</button>
        <button class="read" @click=${this.readField}>Read</button>
        <button class="read-box" @click=${this.readBox}>Read box</button>
        <div class="out">${this.state.read}</div>
        <div class="boxed">${this.state.boxed}</div>
    `;
}
