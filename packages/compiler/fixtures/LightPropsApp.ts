import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { Wallet } from './LightPropsChild';
import './LightPropsChild';

type State = { count: number; tags: string[]; note?: string };

// #component #no-shadow
export class LightPropsApp extends Component {
    at = new Date(0);

    wallet = new Wallet(5);

    item = { n: 1 };

    // #state
    state: State = { count: 0, tags: ['a'], note: undefined };

    bump = (): void => {
        this.state.count++;
    };

    push = (): void => {
        this.state.tags.push('b');
    };

    setNote = (): void => {
        this.state.note = 'set';
    };

    template = (): Template => tpl`
        <div class="count">${this.state.count}</div>
        <light-props-child
            :label=${`count ${this.state.count}`}
            :tags=${this.state.tags}
            :at=${this.at}
            :wallet=${this.wallet}
            :item=${this.item}
            :note=${this.state.note}
            :onBump=${this.bump}
        />
        <button class="push" @click=${this.push}>push</button>
        <button class="note-set" @click=${this.setNote}>note</button>
    `;
}
