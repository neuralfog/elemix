import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type State = { count: number };

// #component
export class MethodApp extends Component {
    // #state
    state: State = { count: 0 };

    inc = (): void => {
        this.state.count++;
    };

    label = 'count';

    template(): Template {
        return tpl`
            <div class="method">
                <span class="lbl">${this.label}</span>
                <span class="count">${this.state.count}</span>
                <button class="inc" @click=${this.inc}>+1</button>
            </div>
        `;
    }
}
