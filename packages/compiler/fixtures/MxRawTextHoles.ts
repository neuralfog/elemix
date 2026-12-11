import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class MxRawTextHoles extends Component {
    // #state
    state = { a: 'Ada', b: 'Lovelace' };

    swap = (): void => {
        const a = this.state.a;
        this.state.a = this.state.b;
        this.state.b = a;
    };

    template = (): Template => tpl`
        <title>${this.state.a} | ${this.state.b}</title>
        <textarea>${this.state.a} | ${this.state.b}</textarea>
        <button id="swap" @click=${this.swap}>swap</button>
    `;
}
