import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './InlineThisChild';

// #component
export class InlineThisApp extends Component {
    // #state
    values = [1, 2, 3];

    push = (): void => {
        this.values.push(this.values.length + 1);
    };

    template = (): Template => tpl`
        <inline-this-child :label=${'spark'} :values=${this.values} />
        <button class="push" @click=${this.push}>push</button>
    `;
}
