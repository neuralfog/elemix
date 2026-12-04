import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './LatePropBrand';
import { LatePropDocument } from './LatePropDocument';
import './LatePropLayout';
import './LatePropShell';
import './LatePropNav';
import './LatePropFooter';

type Data = { siteVersion: string };

// #component
export class LatePropApp extends Component<unknown, Data> {
    // #document
    document = LatePropDocument;

    template = (): Template => tpl`
        <late-prop-shell>
            <article class="prose">
                <h1>Page</h1>
            </article>
        </late-prop-shell>
    `;
}
