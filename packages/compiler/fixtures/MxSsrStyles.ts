import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

const base = '.a { color: rgb(255, 0, 0); }';
const sheet = '.b { color: rgb(0, 0, 255); }';
const extra = '.c { color: rgb(0, 128, 0); }';
const parent = '.d { color: rgb(128, 0, 128); }';
const child = '.e { color: rgb(255, 165, 0); }';

// #component
export class MxSheetsCard extends Component {
    // #styles
    styles = [base, sheet];

    // #styles
    extraStyles = extra;

    template = (): Template => tpl`
        <p class="a">base</p>
        <p class="b">array</p>
        <p class="c">extra</p>
    `;
}

// #component
export class MxParentCard extends Component {
    // #styles
    styles = parent;

    template = (): Template => tpl`
        <p class="d">parent</p>
        <p class="e">child</p>
    `;
}

// #component
export class MxChildCard extends MxParentCard {
    // #styles
    childStyles = child;
}

// #component
export class MxSsrStyles extends Component {
    template = (): Template => tpl`
        <mx-sheets-card></mx-sheets-card>
        <mx-child-card></mx-child-card>
    `;
}
