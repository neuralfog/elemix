import { Component, tpl } from '@neuralfog/elemix';
import { html } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import { ContextDocument } from './ContextDocument';

// #component
export class ContextApp extends Component {
    // #document
    document = ContextDocument;

    template = (): Template => tpl`
        <main>
            <p class="id">${this.view.params.id ?? '-'}</p>
            <p class="q">${this.view.query.q ?? '-'}</p>
            <form class="csrf">${html(this.view.csrfField)}</form>
        </main>
    `;
}
