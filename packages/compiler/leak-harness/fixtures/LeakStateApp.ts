import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type State = { items: string[]; owner: { name: string } };

// #component
export class LeakStateApp extends Component {
    // #state
    count = 0;

    // #state
    state: State = { items: ['a', 'b'], owner: { name: 'Ada' } };

    change = (): void => {
        this.count++;
        this.state.items.push('c');
        this.state.owner.name = 'Grace';
    };

    template = (): Template => tpl`
        <button id="change" @click=${this.change}>${this.count}</button>
        <span>${this.state.items.length} ${this.state.owner.name}</span>
    `;
}
