import { Component, tpl } from '@neuralfog/elemix';
import { repeat } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjRepeatText extends Component {
    template = (): Template => tpl`
        <p>
            ${repeat(
                adjacent.items,
                (item) => tpl`<u>${item}</u>`,
                (item) => item,
            )}${adjacent.t}
        </p>
    `;
}
