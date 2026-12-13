import { Component, tpl } from '@neuralfog/elemix';
import { html } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class IsoContext extends Component {
    template = (): Template => tpl`
        <div class="iso-ctx">
            <span class="token">${this.view.params.token ?? '-'}</span>
            <span class="q">${this.view.query.q ?? '-'}</span>
            <form class="csrf">${html(this.view.csrfField)}</form>
        </div>
    `;
}
