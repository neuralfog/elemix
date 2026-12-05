import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = { item: { name: string } };

// #component
export class LeakPropChild extends Component<Props> {
    template = (): Template => tpl`<span>${this.props.item.name}</span>`;
}
