import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class PropsMatrixFrame extends Component {
    template = (): Template => tpl`
        <div class="frame">
            <slot></slot>
        </div>
    `;
}
