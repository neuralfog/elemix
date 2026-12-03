import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    label: string;
    values: number[];
};

// #component
export class InlineThisChild extends Component<Props> {
    unit = 'pts';

    total = (): number =>
        this.props.values.reduce((sum, value) => sum + value, 0);

    path = (): string =>
        `M${this.props.values.map((value, i) => `${i * 10},${value}`).join(' L')}`;

    describe(): string {
        return `${this.props.label} has ${this.props.values.length} points`;
    }

    get upper(): string {
        return this.props.label.toUpperCase();
    }

    template = (): Template => tpl`
        <div class="child">
            <span class="upper">${this.upper}</span>
            <span class="total">${this.total()} ${this.unit}</span>
            <span class="describe">${this.describe()}</span>
            <svg viewBox="0 0 40 40">
                <path class="line" d=${this.path()} />
            </svg>
        </div>
    `;
}
