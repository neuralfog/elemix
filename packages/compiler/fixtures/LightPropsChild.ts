import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

export class Wallet {
    #balance: number;

    constructor(balance: number) {
        this.#balance = balance;
    }

    balance(): number {
        return this.#balance;
    }
}

type Props = {
    label: string;
    tags: string[];
    at: Date;
    wallet: Wallet;
    item: { n: number };
    note?: string;
    onBump: () => void;
};

// #component
export class LightPropsChild extends Component<Props> {
    template = (): Template => tpl`
        <div class="light-child">
            <span class="label">${this.props.label}</span>
            <span class="tags">${this.props.tags.join(',')}</span>
            <span
                class="at"
            >${this.props.at instanceof Date ? 'date' : typeof this.props.at}</span>
            <span class="time">${this.props.at.getTime()}</span>
            <span class="wallet">${this.props.wallet.balance()}</span>
            <span class="item">${this.props.item.n}</span>
            <span class="note">${this.props.note ?? 'none'}</span>
            <button
                class="bump"
                @click=${() => this.props.onBump()}
            >bump</button>
        </div>
    `;
}
