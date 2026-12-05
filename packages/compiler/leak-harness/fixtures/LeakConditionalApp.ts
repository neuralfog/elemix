import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { choose, match, when } from '@neuralfog/elemix/directives';

import './LeakBranch';

type State = { shown: boolean; first: boolean; mode: 'a' | 'b' };

// #component
export class LeakConditionalApp extends Component {
    // #state
    state: State = { shown: true, first: true, mode: 'a' };

    toggleWhen = (): void => {
        this.state.shown = !this.state.shown;
    };

    toggleChoose = (): void => {
        this.state.first = !this.state.first;
    };

    toggleMatch = (): void => {
        this.state.mode = this.state.mode === 'a' ? 'b' : 'a';
    };

    template = (): Template => tpl`
        <button id="toggle-when" @click=${this.toggleWhen}>when</button>
        <button id="toggle-choose" @click=${this.toggleChoose}>choose</button>
        <button id="toggle-match" @click=${this.toggleMatch}>match</button>
        ${when(this.state.shown, tpl`<leak-branch id="when-branch"></leak-branch>`)}
        ${choose([
            [
                this.state.first,
                tpl`<leak-branch id="choose-first"></leak-branch>`,
            ],
            tpl`<leak-branch id="choose-other"></leak-branch>`,
        ])} ${match(this.state.mode, {
            a: tpl`<leak-branch id="match-a"></leak-branch>`,
            b: tpl`<leak-branch id="match-b"></leak-branch>`,
        })}
    `;
}
