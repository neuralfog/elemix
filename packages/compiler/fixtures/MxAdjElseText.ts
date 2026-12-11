import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjElseText extends Component {
    template = (): Template => tpl`
        <p>${when(adjacent.on, tpl`<b>W</b>`, tpl`<i>E</i>`)}${adjacent.t}</p>
    `;
}
