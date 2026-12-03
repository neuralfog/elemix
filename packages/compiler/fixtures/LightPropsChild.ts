import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    label: string;
    tags: string[];
    at: Date;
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
            <button
                class="bump"
                @click=${() => this.props.onBump()}
            >bump</button>
        </div>
    `;
}
