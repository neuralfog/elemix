import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjWhenWhen extends Component {
    template = (): Template => tpl`
        <p>
            ${when(adjacent.on, tpl`<b>W</b>`)}${when(adjacent.off, tpl`<i>V</i>`)}
        </p>
    `;
}
