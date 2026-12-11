import { Component, tpl } from '@neuralfog/elemix';
import { repeat, when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjWhenRepeatText extends Component {
    template = (): Template => tpl`
        <p>
            ${when(adjacent.on, tpl`<b>W</b>`)}${repeat(
                adjacent.items,
                (item) => tpl`<u>${item}</u>`,
                (item) => item,
            )}${adjacent.t}
        </p>
    `;
}
