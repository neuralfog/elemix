import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class MxUserDataT extends Component {
    // #state
    state = { first: 'Ada', last: 'Lovelace' };

    swap = (): void => {
        const first = this.state.first;
        this.state.first = this.state.last;
        this.state.last = first;
    };

    template = (): Template => tpl`
        <p class="full" data-t="mine">${this.state.first}${this.state.last}</p>
        <button id="swap" @click=${this.swap}>swap</button>
    `;
}
