import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import { VdNavDocument } from './VdNavDocument';

type Data = { label: string };

// #component
export class VdNavApp extends Component<unknown, Data> {
    // #document
    document = VdNavDocument;

    template = (): Template => tpl`
        <main id="page">${this.view.data.label}</main>
    `;
}
