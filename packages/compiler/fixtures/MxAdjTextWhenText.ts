import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjTextWhenText extends Component {
    template = (): Template => tpl`
        <p>${adjacent.t}${when(adjacent.off, tpl`<b>W</b>`)}${adjacent.u}</p>
    `;
}
