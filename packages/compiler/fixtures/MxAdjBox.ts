import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class MxAdjBox extends Component {
    template = (): Template => tpl`
        <p>
            <slot></slot>
        </p>
    `;
}
