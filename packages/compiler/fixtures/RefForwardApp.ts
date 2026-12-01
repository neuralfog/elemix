import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './RefForwardMiddle';

type State = {
    read: string;
};

// #component
export class RefForwardApp extends Component {
    input = ref<HTMLInputElement>();

    // #state
    state: State = { read: '' };

    focusField = (): void => {
        this.input.value?.focus();
    };

    readField = (): void => {
        const el = this.input.value;
        this.state.read = el ? `${el.tagName}.${el.className}` : 'none';
    };

    template = (): Template => tpl`
        <ref-forward-middle :input=${this.input} />
        <button class="focus" @click=${this.focusField}>Focus</button>
        <button class="read" @click=${this.readField}>Read</button>
        <div class="out">${this.state.read}</div>
    `;
}
