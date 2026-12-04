import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { PropsMatrixDocument } from './PropsMatrixDocument';
import './PropsMatrixLeaf';

// #component
export class PropsMatrixHome extends Component {
    // #document
    document = PropsMatrixDocument;

    template = (): Template => tpl`
        <main id="home">
            <props-matrix-leaf :str=${'home'} />
        </main>
    `;
}
