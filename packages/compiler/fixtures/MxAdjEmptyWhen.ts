import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjEmptyWhen extends Component {
    template = (): Template => tpl`
        <p>${adjacent.e}${when(adjacent.on, tpl`<b>W</b>`)}${adjacent.t}</p>
    `;
}
