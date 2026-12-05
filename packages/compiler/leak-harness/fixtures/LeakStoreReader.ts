import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { leakStore } from './leakStore';

// #component
export class LeakStoreReader extends Component {
    template = (): Template => tpl`<span>${leakStore.count}</span>`;
}
