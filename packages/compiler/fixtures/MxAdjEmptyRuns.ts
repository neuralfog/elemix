import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { adjacent } from './mxAdjacent';

// #component
export class MxAdjEmptyRuns extends Component {
    template = (): Template => tpl`<p>${adjacent.e}<b>x</b>${adjacent.t}</p>`;
}
