import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    label: string;
};

// #component
export class SlotHoleBadge extends Component<Props> {
    template = (): Template => tpl`<b class="badge">${this.props.label}</b>`;
}
