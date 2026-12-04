import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class LatePropLayout extends Component {
    template = (): Template => tpl`
        <div class="docs">
            <div class="main">
                <slot></slot>
            </div>
        </div>
    `;
}
