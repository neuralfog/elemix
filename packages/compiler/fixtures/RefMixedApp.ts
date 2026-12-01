import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type State = {
    open: boolean;
    tone: string;
    clicks: number;
    probe: string;
};

// #component
export class RefMixedApp extends Component {
    first = ref<HTMLButtonElement>();

    last = ref<HTMLButtonElement>();

    icon = ref<SVGCircleElement>();

    // #state
    state: State = { open: false, tone: 'calm', clicks: 0, probe: '' };

    hit = (): void => {
        this.state.clicks++;
    };

    toggle = (): void => {
        this.state.open = !this.state.open;
        this.state.tone = this.state.open ? 'loud' : 'calm';
    };

    probe = (): void => {
        const f = this.first.value;
        const l = this.last.value;
        const c = this.icon.value;
        this.state.probe = [
            f ? `${f.className}:${f.dataset.tone}` : 'none',
            l ? `${l.className}:${l.dataset.tone}` : 'none',
            c ? `${c.tagName}:${c.namespaceURI === 'http://www.w3.org/2000/svg'}` : 'none',
        ].join(' ');
    };

    template = (): Template => tpl`
        <button
            class="first"
            data-tone=${this.state.tone}
            :ref=${this.first}
            @click=${this.hit}
        >First</button>
        ${this.state.open ? tpl`<p class="panel">Open</p>` : ''}
        <button
            class="last"
            :ref=${this.last}
            data-tone=${this.state.tone}
            @click=${this.toggle}
        >Last</button>
        <svg width="10" height="10">
            <circle :ref=${this.icon} cx="5" cy="5" r="4"></circle>
        </svg>
        <button class="probe" @click=${this.probe}>Probe</button>
        <div class="clicks">${this.state.clicks}</div>
        <div class="out">${this.state.probe}</div>
    `;
}
