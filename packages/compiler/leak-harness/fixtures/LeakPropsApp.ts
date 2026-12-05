import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { when } from '@neuralfog/elemix/directives';

import './LeakPropChild';

type State = { item: { name: string }; show: boolean };

// #component
export class LeakPropsApp extends Component {
    // #state
    state: State = { item: { name: 'Ada' }, show: true };

    rename = (): void => {
        this.state.item.name = `${this.state.item.name}!`;
    };

    hide = (): void => {
        this.state.show = false;
    };

    template = (): Template => tpl`
        <button
            id="rename"
            @click=${this.rename}
        >${this.state.item.name}</button>
        <button id="hide" @click=${this.hide}>hide</button>
        ${when(this.state.show, tpl`<leak-prop-child :item=${this.state.item}></leak-prop-child>`)}
    `;
}
