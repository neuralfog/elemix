import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = { str: string };

// #component
export class PropsMatrixLeaf extends Component<Props> {
    template = (): Template =>
        tpl`<span data-case="leaf-text">${this.props.str}</span>`;
}
