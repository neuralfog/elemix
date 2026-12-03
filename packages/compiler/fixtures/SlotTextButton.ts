import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    href: string;
};

// #component
export class SlotTextButton extends Component<Props> {
    template = (): Template => tpl`
        <a class="btn" href=${this.props.href}>
            <slot></slot>
        </a>
    `;
}
