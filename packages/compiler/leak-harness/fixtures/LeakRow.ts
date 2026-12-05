import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = { row: { key: string; label: string } };

// #component
export class LeakRow extends Component<Props> {
    template = (): Template => tpl`<span>${this.props.row.label}</span>`;
}
