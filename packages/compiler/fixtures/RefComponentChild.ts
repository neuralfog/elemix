import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    label: string;
};

type State = {
    count: number;
};

// #component
export class RefComponentChild extends Component<Props> {
    // #state
    state: State = { count: 0 };

    bump = (): void => {
        this.state.count++;
    };

    reset = (): void => {
        this.state.count = 0;
    };

    template = (): Template => tpl`
        <span class="label">${this.props.label}</span>
        <span class="count">${this.state.count}</span>
    `;
}
