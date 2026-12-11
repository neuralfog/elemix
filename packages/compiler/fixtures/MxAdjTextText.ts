import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjTextText extends Component {
    template = (): Template => tpl`<p>${adjacent.t}${adjacent.u}</p>`;
}
