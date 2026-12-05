import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class LeakLeaf extends Component {
    // #state
    count = 0;

    increment = (): void => {
        this.count++;
    };

    template = (): Template =>
        tpl`<button @click=${this.increment}>${this.count}</button>`;
}
