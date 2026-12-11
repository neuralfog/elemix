import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjTextBare extends Component {
    template = (): Template => tpl`
        <p>${adjacent.t}${when(adjacent.off, tpl`W`)}</p>
    `;
}
