import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    onPick?: (event: MouseEvent) => void;
    onPing?: (event: Event) => void;
};

// #component
export class MxOptionalButton extends Component<Props> {
    template = (): Template => tpl`
        <button class="pick" @click=${this.props.onPick}>pick</button>
        <p class="ping" @ping=${this.props.onPing}>ping</p>
    `;
}

// #component
export class MxOptionalHandler extends Component {
    // #state
    state = { picks: 0, pings: 0 };

    pick = (): void => {
        this.state.picks++;
    };

    ping = (): void => {
        this.state.pings++;
    };

    template = (): Template => tpl`
        <mx-optional-button
            class="with"
            :onPick=${this.pick}
            :onPing=${this.ping}
        ></mx-optional-button>
        <mx-optional-button class="without"></mx-optional-button>
        <p class="count">${this.state.picks} ${this.state.pings}</p>
    `;
}
