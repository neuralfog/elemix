import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { RefComponentChild } from './RefComponentChild';

type State = {
    read: string;
};

// #component
export class RefComponentApp extends Component {
    child = ref<RefComponentChild>();

    // #state
    state: State = { read: '' };

    bump = (): void => {
        this.child.value?.bump();
    };

    reset = (): void => {
        this.child.value?.reset();
    };

    readChild = (): void => {
        const child = this.child.value;
        this.state.read = child
            ? `${child.tagName.toLowerCase()}:${child instanceof RefComponentChild}:${child.state.count}:${child.props.label}`
            : 'none';
    };

    template = (): Template => tpl`
        <ref-component-child :ref=${this.child} :label=${'Counter'} />
        <button class="bump" @click=${this.bump}>Bump</button>
        <button class="reset" @click=${this.reset}>Reset</button>
        <button class="read" @click=${this.readChild}>Read</button>
        <div class="out">${this.state.read}</div>
    `;
}
