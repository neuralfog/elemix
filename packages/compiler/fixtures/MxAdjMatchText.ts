import { Component, tpl } from '@neuralfog/elemix';
import { match } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjMatchText extends Component {
    template = (): Template => tpl`
        <p>
            ${match(adjacent.mode, {
                a: tpl`<b>MA</b>`,
                b: tpl`MB`,
            })}${adjacent.t}
        </p>
    `;
}
