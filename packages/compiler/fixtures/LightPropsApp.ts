import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import './LightPropsChild';

type State = { count: number; tags: string[] };

// #component #no-shadow
export class LightPropsApp extends Component {
    at = new Date(0);

    // #state
    state: State = { count: 0, tags: ['a'] };

    bump = (): void => {
        this.state.count++;
    };

    push = (): void => {
        this.state.tags.push('b');
    };

    template = (): Template => tpl`
        <div class="count">${this.state.count}</div>
        <light-props-child
            :label=${`count ${this.state.count}`}
            :tags=${this.state.tags}
            :at=${this.at}
            :onBump=${this.bump}
        />
        <button class="push" @click=${this.push}>push</button>
    `;
}
