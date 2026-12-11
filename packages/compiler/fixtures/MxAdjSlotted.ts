import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import './MxAdjBox';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjSlotted extends Component {
    template = (): Template => tpl`
        <mx-adj-box>${adjacent.t}${when(adjacent.on, tpl`<b>W</b>`)}${when(adjacent.off, tpl`<i>V</i>`)}</mx-adj-box>
    `;
}
