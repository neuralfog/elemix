import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class LeakBranch extends Component {
    template = (): Template => tpl`<span>branch</span>`;
}
