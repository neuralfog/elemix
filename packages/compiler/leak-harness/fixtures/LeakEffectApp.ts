import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { leakStore } from './leakStore';

// #component
export class LeakEffectApp extends Component {
    // #state
    local = 0;

    // #effect
    sync(): void {
        document.title = `${leakStore.count} ${this.local}`;
    }

    increment = (): void => {
        leakStore.count++;
        this.local++;
    };

    template = (): Template =>
        tpl`
            <button
                id="increment"
                @click=${this.increment}
            >${this.local}</button>
        `;
}
