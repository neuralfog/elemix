import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class SlotTextIcon extends Component {
    template = (): Template => tpl`<i class="icon">→</i>`;
}
