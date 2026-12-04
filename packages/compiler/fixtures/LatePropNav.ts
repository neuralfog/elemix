import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    version: string;
};

// #component
export class LatePropNav extends Component<Props> {
    template = (): Template => tpl`
        <header class="nav">
            <late-prop-brand :version=${this.props.version} :size=${38} />
        </header>
    `;
}
