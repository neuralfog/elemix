import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjRootMixed extends Component {
    template = (): Template => tpl`
        ${adjacent.t}${when(adjacent.on, tpl`W`)}
        <i>x</i>
        ${adjacent.u}
    `;
}
