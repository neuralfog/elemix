import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { leakStore } from './leakStore';
import './LeakStoreReader';

// #component
export class LeakStoreApp extends Component {
    increment = (): void => {
        leakStore.count++;
    };

    template = (): Template => tpl`
        <button
            id="increment"
            @click=${this.increment}
        >${leakStore.count}</button>
        <leak-store-reader></leak-store-reader>
        <leak-store-reader></leak-store-reader>
    `;
}
