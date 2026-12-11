import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjStaticWhenText extends Component {
    template = (): Template => tpl`
        <p>[${when(adjacent.off, tpl`<b>W</b>`)}${adjacent.t}]</p>
    `;
}
