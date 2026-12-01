import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './ResumeBadge';

type State = {
    kind: 'info' | 'plain';
};

// #component
export class ResumeApp extends Component {
    // #state
    state: State = { kind: 'info' };

    flip = (): void => {
        this.state.kind = this.state.kind === 'info' ? 'plain' : 'info';
    };

    template = (): Template => tpl`
        <resume-badge :kind=${this.state.kind} :label=${'Heads up'} />
        <resume-badge :kind=${'info'} :label=${'Static'} />
        <button class="flip" @click=${this.flip}>Flip</button>
    `;
}
