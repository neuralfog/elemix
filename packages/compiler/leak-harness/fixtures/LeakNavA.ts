import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './LeakLeaf';
import { LeakNavDocument } from './LeakNavDocument';

// #component
export class LeakNavA extends Component {
    // #document
    document = LeakNavDocument;

    template = (): Template => tpl`
        <main id="page-a">
            <leak-leaf></leak-leaf>
            <leak-leaf></leak-leaf>
        </main>
    `;
}
