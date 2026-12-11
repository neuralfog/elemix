---
name: elemix
description: Cheat sheet for elemix 1.0.x, the compiled frontend library built on Custom Elements. Use it whenever writing, editing, reviewing or debugging elemix code or setting up an elemix project, including any TypeScript that imports from `@neuralfog/elemix`, uses `tpl`, `// #component` or other `// #` compiler hints, or classes that extend `Component`. Covers components, templates and bindings, state (`#state`, stores, `raw`, `reactive`, `silo`, effects), directives, the analyzer and formatter loop, and component testing.
---

# elemix cheat sheet

elemix is a compiled library: templates are compiled at build time into direct DOM operations. Every component is a Custom Element holding its view, state and styles (see the next section). Do not carry over assumptions from any other library. Follow this sheet and the docs.

## Components are Custom Elements

This is the most important fact about elemix. A component is a real Custom Element: `Component` extends `HTMLElement`, the element on the page is an instance of the component class, and `this` inside the class is that element.

- Everything that works with an element works with a component: DOM APIs, attributes, events, `document.createElement('cart-button')` or `new CartButton()`, and any code or library that takes an element.
- There is no wrapper and no separate component object. Reach for the platform first.

**Name clashes.** Because the class is the element, every field and method shares a namespace with `HTMLElement`, `Element` and `Node`. A member with a built-in name shadows the built-in, and everything that calls it, the browser, elemix and other code, gets yours instead.

- Example: elemix removes a single element `repeat` row by calling the element's `remove()`. A row component with its own `remove` method gets that method called, and the row stays on the page. Name it `removeItem` or `onRemove`.
- Never name a field or method after an element member. Common clashes: `remove`, `append`, `prepend`, `before`, `after`, `replaceWith`, `click`, `focus`, `blur`, `title`, `id`, `hidden`, `style`, `dataset`, `children`, `slot`, `role`, `closest`, `matches`, `contains`, `attributes`. When unsure, check whether the name exists on `HTMLElement`.
- Never override `connectedCallback` or `disconnectedCallback`: elemix uses them. Use the lifecycle hints (`#before-mount`, `#mount`, `#dispose`).
- elemix's own members are taken too: `template`, `props`, `render()`, `hasSlot()`, `internals`.

## 1. Sources of truth

- **Docs MCP server** `https://elemix.dev/mcp`. Tools: `list_docs` (every page, grouped by section, with the page id) and `read_doc` (one page as markdown, takes a page id such as `component/props`). Both take an optional `version`: pass the `@neuralfog/elemix` version from the project's `package.json`. Without `version` the server returns the latest docs. Read the relevant pages when you need help: a feature you have not used before, or something this cheat sheet does not cover.
- If the MCP server is not connected, the docs are at https://elemix.dev/docs.
- **Runnable examples**: https://playground.elemix.dev/llms.txt lists them. `https://playground.elemix.dev/examples/<id>.md` returns one example with every file as markdown. Fetch the matching example when you need to see a feature working.
- When this cheat sheet and the docs differ, the docs for the project's version win.

Everything a user imports, by entry point:

| Import from | Exports |
| --- | --- |
| `@neuralfog/elemix` | `Component`, `tpl`, `createApp`, `ref`, `raw`, `reactive`, `silo` |
| `@neuralfog/elemix/directives` | `repeat`, `when`, `choose`, `match`, `html` |
| `@neuralfog/elemix/types` (types only, `import type`) | `Template`, `Ref`, `Silo`, `ElemixApp`, `ElemixConfig` |

```ts
import { Component, ref, tpl } from '@neuralfog/elemix';
import { repeat } from '@neuralfog/elemix/directives';
import type { Ref, Template } from '@neuralfog/elemix/types';
```

Never import from any other `@neuralfog/elemix` entry point: those are for the compiler and the build tooling.

## 2. Workflow

The elemix analyzer (`ea`) and template formatter (`etf`) are part of every iteration, not a final check.

**Always run the project's scripts. Never hand roll commands.** Run every tool through the scripts in the project's `package.json`. If a script for a step is missing, add one to `package.json` first, then run it. The starter project has `lint:tpl` (check templates), `lint:fix` (format), `lint:analyze` (analyzer), `typecheck`, `lint` (all checks) and `test`.

### The iteration loop
Run this loop after every change, not only at the end:
1. **Look it up when you need help.** For a feature you have not used before, or one you are unsure about, read its docs page (`read_doc` with the project's version) and fetch the matching playground example. Skip this when you already know how.
2. **Write** the component, and import its module in every file that uses its tag.
3. **Format** the template markup with the project's format script (`lint:fix` in the starter).
4. **Analyze** with the project's analyzer script (`lint:analyze` in the starter). It type checks every prop and template binding, and validates compiler hints, directives and component imports. Fix every diagnostic before moving on.
5. **Then** run the project's own checks and tests, as its `package.json` scripts define them.

A compile error does not fail the build: it only shows in the browser when the component loads. The analyzer catches these errors while you work, so never skip step 4.

### Testing components
Use `@neuralfog/elemix-testing-library`. It needs no particular test framework. Components render into shadow roots, so a plain `querySelector` stops at the first boundary. The library's queries walk every open shadow root, and its events are real DOM events that drive `@event`, `~model` and reactivity the way a user would.

**Not for Playwright.** Playwright drives a real browser, its locators already reach into open shadow roots, and its actions are real user input. Use Playwright's own locators and actions there, and never add the testing library to Playwright tests.

| Import | Provides |
| --- | --- |
| `@neuralfog/elemix-testing-library` | `expect`, `waitFor` |
| `@neuralfog/elemix-testing-library/query` | `find`, `query`, `findFirst`, `findLast`, `findByTestId`, `queryByTestId` |
| `@neuralfog/elemix-testing-library/events` | `type`, `clear`, `setValue`, `click`, `dispatch`, `fire` |

- `expect` matchers: `toBe`, `toEqual`, `toContain`, `toBeNull`, `toBeDefined`, `toBeUndefined`, `toBeTruthy`, `toBeFalsy`, `toBeGreaterThan`, `toBeLessThan` (and the `OrEqual` forms), each negated with `.not`. `waitFor` retries a callback until it stops throwing or times out.

```ts
import { expect, waitFor } from '@neuralfog/elemix-testing-library';
import { click, type } from '@neuralfog/elemix-testing-library/events';
import { find } from '@neuralfog/elemix-testing-library/query';

type(find<HTMLInputElement>('.name', host), 'Ada');
click(find('.save', host));

await waitFor(() => expect(find('.status', host)?.textContent).toBe('saved'));
```

Mount the component under test with `createApp` into a host element, and wait until it has rendered:

```ts
export async function mount(
    root: CustomElementConstructor,
    ready: string,
): Promise<HTMLElement> {
    const host = document.createElement('div');
    document.body.appendChild(host);
    createApp(root).mount(host);
    await waitFor(() => expect(find(ready, host)).not.toBeNull());
    return host;
}
```

To test a component with props, mount a small harness component that passes them:

```ts
// #component
class UncheckedHarness extends Component {
    template = (): Template =>
        tpl`<todo-item :todo=${unchecked} :remove=${() => {}} />`;
}
```

## 3. Getting Started

### Introduction
- Templates are compiled ahead of time. The view is built once, and state changes update only the bound parts.
- The compiler, analyzer and formatter are native binaries.
- Compiler explorer (component beside its compiled output): https://compiler-explorer.elemix.dev

### Installation

```sh
pnpm create elemix-app my-app
```

The name is optional (default `elemix-app`). Then `cd my-app`, `pnpm install`, `pnpm dev`. The analyzer requires TypeScript 7. The starter is the public repo `neuralfog/elemix-template`.

### Mounting the app
- An app is a root component mounted into an element. `.mount()` takes a selector or an Element.
- Mounting appends to the end of the target element and never replaces what is there.
- A page can hold many apps, each with its own `createApp` call, element and state.
- Manual mounting: write the component's tag (for example `<root-app></root-app>`) into the page HTML and import the module (`import '#src/RootApp';`). Importing registers the component.

```ts
import { createApp } from '@neuralfog/elemix';
import { RootApp } from '#src/RootApp';

createApp(RootApp).mount('.app');
```

### Configuration
- Set with `.config()` on the app. Call `.config()` before `.mount()`: a component created earlier does not see it.
- Configuration is global: every `createApp` on the page shares one configuration, and a later `.config()` merges into it.

| Option | Default | What it does |
| --- | --- | --- |
| `shadow` | `true` | Render components into a shadow root. `false` renders into light DOM. Override per component with `#shadow` or `#no-shadow`. |
| `reset` | none | CSS applied to the document and to every component's shadow root, before the component's own styles. |
| `cloak` | `[data-cloak],:not(:defined){visibility:hidden}` | The CSS rule that hides a component until its first render. |

A component without a shadow root (`shadow: false` or `#no-shadow`) gets none of its own styles. Style it with global CSS.

```ts
createApp(RootApp)
    .config({
        shadow: true,
        reset: '*, *::before, *::after { box-sizing: border-box; }',
        cloak: '[data-cloak],:not(:defined){opacity:0}',
    })
    .mount('.app');
```

### Compiler hints
A compiler hint is a line comment starting with `#` that tells the compiler what the declaration below it is.

Placement rules:
- On the line directly above the declaration, with no blank line between.
- A class may take several hints on one line. Any other declaration takes exactly one.
- A hint on the wrong kind of declaration, or an unknown hint, is a compile error.

Class hints:

| Hint | What it does |
| --- | --- |
| `#component` | Registers the class as a Custom Element. Tag = class name in kebab case: `CartButton` becomes `cart-button`. |
| `#tag <name>` | Sets the tag explicitly. Last resort: name the class with two or more words instead, so the derived tag is valid (a valid tag contains a hyphen, starts with a lowercase letter, and has no uppercase letters). |
| `#shadow` | Renders into a shadow root, whatever the `shadow` setting says. |
| `#no-shadow` | Renders into light DOM, whatever the `shadow` setting says. Its own `#styles` are not applied. Cannot be combined with `#shadow`. |
| `#form` | Makes the component a form-associated Custom Element. Its `ElementInternals` are on `this.internals`. |

Member hints:

| Hint | Tags | What it does |
| --- | --- | --- |
| `#styles` | A field | The component's own styles, adopted into its shadow root. |
| `#state` | A field or a module level const | Reactive state. On a class field: local state. On a module level const: global state. |
| `#effect` | A method or an arrow function field | Side effect: reruns when reactive state it reads changes. |
| `#before-mount` | A method or an arrow function field | Runs when the component connects, before its first render. |
| `#mount` | A method or an arrow function field | Runs after the first render. |
| `#dispose` | A method or an arrow function field | Runs after the component is removed from the page. |

```ts
// #component
export class ShopCart extends Component {
    // #state
    items = 0;

    // #mount
    ready(): void {
        document.title = `Cart (${this.items})`;
    }

    template = (): Template => tpl`
        <button @click=${() => this.items++}>${this.items}</button>
    `;
}
```

### Reactivity
- Reactivity is granular: a change updates exactly the parts of the view that depend on it, down to a single text node or attribute. The view is never rebuilt or rerendered.
- One engine built on effects underneath. elemix creates and manages every effect; you never build or manage one.

## 4. State

State is plain data: no actions, no setters. Read and change it like any other value. `#state` covers most applications.

### Choosing a state tool (as the docs describe it)

| Need | Use |
| --- | --- |
| Reactive data one component owns | `#state` on a class field (local state) |
| State shared across components | `#state` on an exported module level const object (global state, a store) |
| React to state changes (title, storage, scroll) | `#effect` method |
| Reactive object outside components, with no hint and no component, or a reusable piece of reactive code | `reactive()` (advanced) |
| A single reactive value outside components, with no proxy | `silo()` (only when the user asks for it; use `#state` otherwise) |
| An object inside deep state that must not be proxied (`Date`, class instances with private fields, objects from other libraries) | `raw()` (advanced; only for objects inside deep state) |
| Data that should not be watched at all | A plain class field with no hint (not `raw()`) |
| Update the view by hand | `this.render()`, last resort only |

### Local state
- A class field marked `#state`. Primitives and objects both work.
- **Keep a component's local state in one `#state` object** (`state = { ... }`), read as `this.state.x`. Refs go inside it too: `state = { email: ref(''), pending: false }`, bound as `~model=${this.state.email}` or `:value=${this.state.email}`. Split it into more `#state` fields only when the split is needed or makes the code clearly cleaner, such as a component whose only state is one value (`count = 0`).
- Object state is deep state, backed by a proxy: nested writes and array mutations (`push`) update the view.
- Playground: https://playground.elemix.dev/examples/counter.md and https://playground.elemix.dev/examples/todo.md

```ts
// #state
state = {
    title: 'Groceries',
    items: ['milk', 'bread'],
    owner: { name: 'Ada' },
};

add = (item: string): void => {
    this.state.items.push(item);
};

rename = (title: string): void => {
    this.state.title = title;
};

handOver = (name: string): void => {
    this.state.owner.name = name;
};
```

### Global state (stores)
- `#state` on a module level const, shared by every component that reads it. Import it and read or write it directly.
- Global state must be an object. A bare primitive in module scope is a compile error.
- Playground: https://playground.elemix.dev/examples/stores.md

```ts
// #state
export const counter = { count: 0 };
```

```ts
template = (): Template => tpl`<div class="value">${counter.count}</div>`;
```

### Side effects
- A method marked `#effect` watches the reactive state it reads.
- Runs after the first render, then whenever the state it reads changes, until the component is removed.
- A component can have any number of `#effect` methods.
- An effect that compares against a ref also depends on that ref. When an effect keeps two refs in sync (for example it parses `text` into `model`), a handler that changes both writes the one the effect reads from first (`text`), then the other (`model`). In the other order, the effect reruns on the first write and reverts it from the stale value.
- Playground: https://playground.elemix.dev/examples/effects.md

```ts
// #state
count = 0;

// #effect
syncTitle(): void {
    document.title = `count is ${this.count}`;
}
```

### Raw
- `raw()` marks an object inside deep state so it is not wrapped in a proxy and changes inside it are not watched.
- A `Date`'s methods throw when called through a proxy, so a date in deep state needs `raw()`.
- Replacing the raw value is still watched. Wrap the new value in `raw()` too.
- Playground: https://playground.elemix.dev/examples/raw.md

```ts
import { raw } from '@neuralfog/elemix';

// #state
state = {
    title: 'Release',
    due: raw(new Date()),
};
```

```ts
postpone = (): void => {
    const next = new Date(this.state.due);
    next.setDate(next.getDate() + 7);
    this.state.due = raw(next);
};
```

### Reactive
- `reactive()` makes an object deep state with no `#state` hint and no component.
- Use it for global state made by hand, or for reusable pieces of reactive code where each call creates its own state.

```ts
import { reactive } from '@neuralfog/elemix';

export const loadUser = () =>
    reactive({
        data: null as User | null,
        loading: true,
        async run(id: string): Promise<void> {
            this.loading = true;
            this.data = await fetchUser(id);
            this.loading = false;
        },
    });
```

### Silo
- `silo(initial)` holds one value in `.value`, with no proxy. Reading `.value` is watched; setting it updates whatever read it. Works in a component or any module.
- Only setting `.value` is watched. A change inside it (pushing to an array) is not: call `.trigger()` after it.
- Always use `#state`. Use a silo only when the user asks for it.
- Playground: https://playground.elemix.dev/examples/silo.md

```ts
items = silo<string[]>([]);

add = (item: string): void => {
    this.items.value.push(item);
    this.items.trigger();
};
```

## 5. Component

### Anatomy
- A component is a class that extends `Component` (or `Component<Props>`), marked `// #component`. It holds styles (`#styles`), state (`#state`), props (`this.props`), lifecycle methods and the view (`template`).
- Another component imports its module and uses its tag like any element.
- Keep components small: one component, one job. Build the view from small components composed into larger ones, rather than growing one template.

```ts
import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import css from './CartButton.scss?inline';

type Props = { label: string };

// #component
export class CartButton extends Component<Props> {
    // #styles
    styles = css;

    // #state
    clicks = 0;

    // #mount
    ready(): void {
        document.title = this.props.label;
    }

    template = (): Template => tpl`
        <span>${this.props.label}</span>
        <button @click=${() => this.clicks++}>${this.clicks}</button>
    `;
}
```

```ts
import './CartButton';

// #component
export class ShopApp extends Component {
    template = (): Template => tpl`
        <cart-button :label=${'Add to cart'} />
    `;
}
```

### Template
- The view is a `tpl` tagged template literal in the `template` field, written ``template = () => tpl`...` ``.
- **The template is evaluated once.** It builds the DOM a single time and never runs again: there is no rerender. Only the holes rerun.
- A template can have several root elements.
- A hole is a `${}` expression. Each hole is its own binding: when the state it reads changes, only that hole reruns and updates its part of the DOM.
- Binding kinds: value, attribute, prop, event, ref, two way binding, conditional, directive.

```ts
template = (): Template => tpl`
    <h1 class=${this.state.theme}>${this.state.title}</h1>
    <user-card :user=${this.state.user} />
    <button @click=${this.save}>Save</button>
`;
```

**Never write a prelude.** The template is always an arrow that returns `tpl` directly. Never give it a block body with statements before `return tpl`. Code in a prelude runs once, when the view is built, so a value computed there is a snapshot: it never updates when state changes. Forbidden:

```ts
// WRONG: forbidden, never write this
template = (): Template => {
    const done = this.state.items.filter((item) => item.done);
    const label = `${done.length} done`;
    return tpl`<p>${label}</p>`;
};
```

Read state inside the hole instead. When the expression is long, move it into a getter or method and call it from the hole: the hole reruns it whenever the state it reads changes.

```ts
get doneLabel(): string {
    return `${this.state.items.filter((item) => item.done).length} done`;
}

template = (): Template => tpl`<p>${this.doneLabel}</p>`;
```

### Binding prefixes

| Syntax | Meaning |
| --- | --- |
| `${value}` in text | Value, rendered as text |
| `name=${value}` | Attribute |
| `:name=${value}` | Prop on a component |
| `:ref=${ref}` | Put the element (or component) into a ref |
| `@event=${handler}` | Event listener |
| `~model=${ref}` | Two way binding of an input to a ref |
| `~onmodel=${transform}` | Transform for a controlled input |

### Lifecycle
- Three hints: `#before-mount`, `#mount`, `#dispose`. Each tags a method or an arrow function field. Any hint can tag several methods.
- Fire and forget: called, never awaited, return value ignored. A method can be async; the view updates when it writes state.
- Each lifecycle method runs once at its point.

| Hint | Runs |
| --- | --- |
| `#before-mount` | Before the first render. Props are set. |
| `#mount` | After the first render. The view is in the DOM and refs hold their elements. |
| `#dispose` | After the component is removed from the DOM, once the current task finishes. |

- Playground: https://playground.elemix.dev/examples/lifecycle.md

Subscribe on mount, unsubscribe on dispose (event-bus example, https://playground.elemix.dev/examples/event-bus.md):

```ts
    off = (): void => {};

    // #mount
    subscribe(): void {
        this.off = bus.on('notify', (n) => {
            this.state.items = [n, ...this.state.items].slice(0, 5);
        });
    }

    // #dispose
    unsubscribe(): void {
        this.off();
    }
```

### Props
- Declare a `Props` type and extend `Component<Props>`. Read with `this.props.<name>`.
- The parent binds each prop with a `:` binding. The child's view updates when a bound value changes.
- Props can carry reactive objects. A child can change them in place and every component reading them updates.
- **Prefer passing reactive state as a prop over callbacks.** A child that changes the parent's state in place needs no callback chain to report every change back up. Fetch https://playground.elemix.dev/examples/state-in-props.md for the full pattern.
- A function is a prop like any other (callbacks). Use a callback only when passing state does not fit, and when you do, tell the user you chose a callback and why.
- The analyzer checks every prop binding.
- Playground: https://playground.elemix.dev/examples/props.md and https://playground.elemix.dev/examples/state-in-props.md

```ts
type Props = {
    name: string;
    role: string;
    likes: number;
};

// #component
export class ProfileCard extends Component<Props> {
    template = (): Template => tpl`
        <strong>${this.props.name}</strong>
        <span>${this.props.role}</span>
        <span>${this.props.likes}</span>
    `;
}
```

```ts
template = (): Template => tpl`
    <profile-card :name=${'Ada'} :role=${'Engineer'} :likes=${this.state.likes} />
`;
```

Callback prop:

```ts
type Props = {
    onSave: (name: string) => void;
};

template = (): Template => tpl`<button @click=${() => this.props.onSave('Ada')}>Save</button>`;
```

### Attributes
- `name=${value}` sets an attribute and updates it when the value changes. A hole can fill part of an attribute value.
- Boolean attributes: `true` sets the attribute with no value; `false`, `null` and `undefined` remove it.
- `class` takes a string or an object; each key with a truthy value is applied.
- `style` takes a string or an object, with property names written as in CSS.
- Playground: https://playground.elemix.dev/examples/attributes.md

```ts
<div class=${{ box: true, active: this.state.active }}>Box</div>
```

```ts
<div style=${{ color: this.state.color, 'font-size': `${this.state.size}px` }}>Box</div>
```

### Events
- `@` plus the event name, set to a handler. The handler receives the event object. Inline arrow handlers work.
- Any event name works, including custom events.

```ts
<button @click=${this.save}>Save</button>
<input @input=${this.search} />
<form @submit=${this.send}>...</form>
<input @keydown=${this.onKey} />
```

### Conditionals
- **Prefer directives for every conditional that renders templates:** `when` for true or false, `choose` for several conditions or ranges, `match` for a union or an enum. They read as intent and keep templates uniform. `when` compiles to the same code as a ternary, so it costs nothing.
- A ternary in a hole is only for plain values, such as a class name or a label, never for switching between templates.
- A branch with nothing to show is left out (`when` with no else template), or returns `''` or `null`.
- Never use `&&`: when the condition is false, the text "false" is shown.
- Playground: https://playground.elemix.dev/examples/conditionals.md and the directive examples in section 6.

```ts
${when(
    this.state.loggedIn,
    tpl`<p>Welcome back</p>`,
    tpl`<p>Please sign in</p>`,
)}
```

```ts
${when(this.state.showTip, tpl`<p class="tip">Tip</p>`)}
```

A ternary for a plain value is fine:

```ts
<p class=${this.state.done ? 'done' : 'open'}>${this.state.title}</p>
```

Avoid switching templates with a ternary:

```ts
// WRONG: use when instead
${this.state.loggedIn ? tpl`<p>Welcome back</p>` : tpl`<p>Please sign in</p>`}
```

### Two way binding
- `~model=${ref}` binds an input's value to a ref. Typing writes the ref; writing the ref updates the input. Read the value with `.value`.
- `~onmodel=${transform}` makes a controlled input: the transform runs on every input before anything is written, and its result goes into both the input and the ref. A transform is a `(value: string): string` function, for example `clamp` keeping a value between 0 and 100.
- An input uses `~model` or `@input`, never both. When it needs its own `@input` handler, drop `~model`: the handler writes the ref (`this.state.query.value = input.value`), and an `#effect` writes the ref back into the input.
- Never build a ref inline in a template (`~model=${ref('')}`, `:value=${ref('10')}`). When the hole reruns, the input or child gets a fresh ref and loses its value. Bound refs live in the component's `#state` object.
- Playground: https://playground.elemix.dev/examples/two-way-binding.md

```ts
// #state
state = { name: ref('Ada') };

template = (): Template => tpl`
    <input ~model=${this.state.name} />
    <p>Hello, ${this.state.name.value}</p>
`;
```

```ts
// #state
state = { volume: ref('50') };

template = (): Template => tpl`<input ~model=${this.state.volume} ~onmodel=${clamp} />`;
```

### Styling
- Styles live in a field marked `#styles`. It takes a string, a `CSSStyleSheet`, or an array of strings and stylesheets. Import SCSS or CSS with `?inline`, or write the string inline.
- Styles are scoped to the shadow DOM: page CSS does not reach in and component CSS does not leak out. Only inherited properties (such as `color`, `font`) and CSS custom properties get through.
- Use `:host` to style the component's own element.
- Each distinct CSS string becomes one constructable stylesheet shared by every instance (via `adoptedStyleSheets`).
- A `reset` passed in `.config()` applies to the page and to every component before its own styles. It becomes one shared stylesheet: it is adopted into the page once, and placed first in every component's shadow root, so the component's own `#styles` come after it and win. A `#no-shadow` component gets the reset only through the page. Set it in `.config()` before `.mount()`.
- A `#no-shadow` component has no shadow root: its `#styles` do not apply; page CSS styles it.
- Playground: https://playground.elemix.dev/examples/no-shadow.md

```scss
:host {
    display: block;
}
```

```ts
// #component #no-shadow
export class PageAlert extends Component {
    template = (): Template => tpl`<div class="alert">Heads up</div>`;
}
```

### Refs
- A ref is an object holding a value in `.value`, made with `ref()` as a class field.
- `:ref=${this.input}` on an element puts the element into the ref. On a component's tag it puts the component instance into the ref, so the parent can call its methods.
- A ref can be passed to a child as a prop; the child binds `:ref` to it and the element lands in the parent's ref.
- At `#mount` every ref holds its element. Refs are boxed values, not for keeping values alive between renders.
- Two way binding is built on refs.
- Playground: https://playground.elemix.dev/examples/refs.md

```ts
import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class RefApp extends Component {
    input = ref<HTMLInputElement>();

    focusInput = (): void => {
        this.input.value?.focus();
    };

    template = (): Template => tpl`
        <input type="text" :ref=${this.input} />
        <button @click=${this.focusInput}>Focus</button>
    `;
}
```

### Slots
- Slots need a shadow root. In a light DOM component, `<slot>` does nothing.
- `<slot>` with no name is the default slot: every child without a `slot` attribute, text included, goes there in order. Without a default slot that content is not shown.
- `<slot name="header">` takes children with `slot="header"`. A child whose slot name matches no slot is not shown. The `slot` attribute only counts on direct children.
- Content inside `<slot>` is fallback, shown only when nothing is passed for it.
- `this.hasSlot(name)` returns whether the parent passed a child with that slot name (named slots only). It runs when the template renders and does not update if children change later.
- Slotted children stay in the parent's DOM, so the parent's styles apply. Inside the component, style them with `::slotted()`.
- Playground: https://playground.elemix.dev/examples/slots.md

```ts
template = (): Template => tpl`<div class="card">
    ${when(
        this.hasSlot('header'),
        tpl`<div class="header"><slot name="header"></slot></div>`,
    )}
    <div class="body"><slot></slot></div>
    ${when(
        this.hasSlot('footer'),
        tpl`<div class="footer"><slot name="footer"></slot></div>`,
    )}
</div>`;
```

### Cloak
- Components stay hidden until their first render. Unregistered custom elements are hidden by `:not(:defined)`. A component carries `data-cloak` from connection until after its first render, removed right before its `#mount` methods run.
- elemix adds the default rule `[data-cloak],:not(:defined){visibility:hidden}` to the page when the first component connects. It uses `visibility` so layout does not jump.
- Change it with the `cloak` configuration option.

### Custom events
- **Do not use custom events to pass data between components unless the user asks for them.** elemix has better ways, in this order: pass reactive state as a prop so the child changes it in place and every reader updates, share a store (`#state` on a module level object), or, when neither fits, pass a callback as a prop. See Props and Global state.
- Fire the platform's own `CustomEvent` with `this.dispatchEvent`. Nothing elemix specific.
- The parent listens with an `@` binding named after the event. With `bubbles: true` the event can also be caught on an ancestor element (the custom-events example listens on a wrapper `div`).
- Playground: https://playground.elemix.dev/examples/custom-events.md

```ts
drop = (): void => {
    this.dispatchEvent(
        new CustomEvent('itemremove', {
            detail: { id: this.props.id },
            bubbles: true,
        }),
    );
};
```

```ts
onRemove = (e: Event): void => {
    const { id } = (e as CustomEvent<{ id: string }>).detail;
    this.state.lines = this.state.lines.filter((l) => l.id !== id);
};

template = (): Template => tpl`<cart-item :id=${line.id} @itemremove=${this.onRemove} />`;
```

### Form-associated components
- `#form` makes a form-associated Custom Element; `this.internals` holds its `ElementInternals`. Set the submitted value with `this.internals.setFormValue(...)`; reach the form with `this.internals.form`.
- Playground: https://playground.elemix.dev/examples/form-associated.md

```ts
    set = (n: number): void => {
        this.state.value = n;
        this.internals.setFormValue(String(n));
    };
```

### Imports
- A component registers its tag when its module loads, so bring components in with a side effect import.
- Registration is global, but import the module in every file that uses the tag, so no file depends on another having loaded it first.
- A named import used only as a type is removed at build time and the module never loads. For a class used as a type (for example in a ref), use a side effect import plus `import type`.
- The analyzer warns when a template uses a tag whose module the file does not import (directly or through its imports). Its "Import" quick fix adds the side effect import, using a `tsconfig.json` alias such as `#src/` when one matches.

```ts
import './SearchBox';
import type { SearchBox } from './SearchBox';
```

### Manual render
- `this.render()` reruns every hole in the component's own view, including nested templates and list rows. The DOM is not rebuilt; each hole updates in place.
- A plain field without `#state` is not reactive: changing it does not update the view until `render()` runs.
- Last resort: use reactive state first.
- Playground: https://playground.elemix.dev/examples/render.md

```ts
count = 0;

silent = (): void => {
    this.count++;
};

withRender = (): void => {
    this.count++;
    this.render();
};
```

## 6. Directives

Directives are functions called in a template, lowered by the compiler to direct DOM operations. Import them from `@neuralfog/elemix/directives`.

### repeat
- The only way to loop over an array in a template. Arguments: the list, a callback rendering each item (receives the item and its index), and an optional key function.
- Rows are kept, moved and removed by key. Without a key function the index is the key. Keys are recommended, must be unique, and the array index as key is discouraged.
- Playground: https://playground.elemix.dev/examples/repeat.md

```ts
${repeat(
    this.state.tracks,
    (track) => tpl`<li>${track.title}</li>`,
    (track) => track.id,
)}
```

### when
- Renders one template when a condition is true and another when false. Compiles to the same code as a ternary. Without an else template, nothing renders while false.
- Playground: https://playground.elemix.dev/examples/when.md

```ts
${when(
    this.state.loggedIn,
    tpl`<p>Welcome back</p>`,
    tpl`<p>Please log in</p>`,
)}
```

### choose
- Loose pattern matching for open conditions (such as ranges). Takes a list of `[condition, template]` cases and renders the first whose condition is true. A bare template as the last item is the default; without one, nothing renders.
- For a value from a fixed set (literal union or enum), use `match`.
- Playground: https://playground.elemix.dev/examples/choose.md

```ts
${choose([
    [this.state.score >= 90, tpl`<p>Excellent</p>`],
    [this.state.score >= 70, tpl`<p>Good</p>`],
    [this.state.score >= 40, tpl`<p>Fair</p>`],
    tpl`<p>Needs work</p>`,
])}
```

### match
- Fully typed, exhaustive pattern matching over a literal union or enum. Every possible value must have a case.
- `match(obj, 'key', cases)` picks the case by the value of that key and passes each case function the object narrowed to its variant.
- A missing case is a type error, and the analyzer reports a non exhaustive match naming the missing cases. A value that is not a literal union or enum is a type error: use `choose`.
- Playground: https://playground.elemix.dev/examples/match.md

```ts
template = (): Template => tpl`
    ${match(this.state.tab, {
        [Tab.Home]: tpl`<p>Home feed</p>`,
        [Tab.Profile]: tpl`<p>Your profile</p>`,
        [Tab.Settings]: tpl`<p>Settings</p>`,
    })}
`;
```

```ts
template = (): Template => tpl`
    ${match(this.state.shape, 'kind', {
        circle: (s) => tpl`<p>Circle, radius ${s.radius}</p>`,
        square: (s) => tpl`<p>Square, side ${s.side}</p>`,
        rect: (s) => tpl`<p>Rect, ${s.width} by ${s.height}</p>`,
    })}
`;
```

### html
- A string in a hole renders as text. `html(str)` inserts it as HTML. When the string changes it is parsed again and the new elements replace the old.
- Unescaped and unsanitised: never pass `html` anything a user can control.
- Playground: https://playground.elemix.dev/examples/html.md

```ts
template = (): Template => tpl`
    <div>${this.state.markup}</div>
    <div>${html(this.state.markup)}</div>
`;
```

## 7. Tooling

### Compiler
- Runs through the Vite plugin `elemix()` from `@neuralfog/elemix-vite`. The plugin's one option, `bin`, points to a compiler binary to use instead of the prebuilt one.
- A compile error does not stop the build. The component's module is replaced by one that throws, so the error shows in the browser when the component loads, for example `` [elemix] ErrorApp: unknown compiler hint `#frobnicate` ``.

```ts
import { resolve } from 'node:path';
import { elemix } from '@neuralfog/elemix-vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [elemix()],
    resolve: {
        alias: {
            '#src': resolve(import.meta.dirname, 'src'),
        },
    },
});
```

### Analyzer
- Static analysis, run with `ea`. `--dirs`: folders to analyse. `--root`: project root. Uses the project's TypeScript, which must be version 7 or later.
- Covers: full type checking of props and template bindings, compiler hint validation, missing component imports, directive validation. The same diagnostics appear in editors through its language server.

The starter's script:

```json
"lint:analyze": "ea --dirs src --root ."
```

### Formatter
- Formats the markup in templates, run with `etf`. Without `--write` it checks and fails if any template needs formatting.
- Options go in a `[formatter]` table in `elemix.toml` (searched from the project root upwards): `enabled` (default on), `indent_style` (`"space"` default or `"tab"`), `indent_width` (`4`), `line_width` (`80`).

The starter's scripts:

```json
"lint:tpl": "etf --dirs src",
"lint:fix": "biome check --write . && etf --dirs src --write"
```

### AI agents
- Public MCP server at `https://elemix.dev/mcp`, HTTP, no sign-in. Tools `list_docs` and `read_doc`, both with optional `version`. Claude Code setup: `claude mcp add elemix --transport http https://elemix.dev/mcp`. Every page is also a resource `elemix://docs/1.0.x/<section>/<page>`.

### Editors
VS Code ("Official elemix extension" by neuralfog) and Neovim (`neuralfog/elemix.nvim`) provide highlighting, prop and hint checks, completion, hover, a missing import quick fix and template formatting, using the analyzer and formatter installed in the project (without them, highlighting only).

## 8. Rules that are easy to get wrong

1. Every component class needs `// #component` on the line directly above it, with no blank line. Hints are comments starting with `// #`; an unknown or misplaced hint is a compile error.
2. The tag is the class name in kebab case. Always name component classes with two or more words (`ShopCart`, not `Cart`), so the tag gets its hyphen and `#tag` is never needed. `#tag <name>` is a last resort, only when the class name truly cannot change.
3. The view goes in ``template = () => tpl`...` ``, returning `tpl` directly. Never a block body with a prelude of statements before `return tpl` (see Template in section 5): it runs once and its values never update. Every branch of a conditional and every `repeat` row is its own `tpl` template.
4. Reactive class fields need `#state`. A plain field is not reactive. Module level stores need `#state` and must be objects, never bare primitives.
5. Prefixes: `:` for props and `:ref`, `@` for events, `~model` / `~onmodel` for two way binding, no prefix for attributes.
6. Use directives for conditionals that render templates: `when`, `choose` or `match`, not a ternary. Ternaries are only for plain values. Never use `&&` in a hole.
7. Loop only with `repeat`, and give it a key function returning a unique key (not the array index).
8. Import each component's module (side effect import) in every file that uses its tag. A class used only as a type needs `import type` plus the side effect import, or the module never loads.
9. Call `.config()` before `.mount()`.
10. `#no-shadow` (or `shadow: false`) means no own styles and no working slots. `#no-shadow` cannot be combined with `#shadow`.
11. Read element refs in `#mount` or later: that is the point where the docs say refs hold their elements. Lifecycle methods are fire and forget, never awaited.
12. `Date`, class instances with private fields and objects from other libraries inside deep state need `raw()`, and so does any replacement value.
13. A silo only reacts to setting `.value`; call `.trigger()` after mutating inside it.
14. `this.hasSlot()` is evaluated at render and does not update when children change.
15. `match` must be exhaustive and only takes literal unions or enums; use `choose` for ranges and open conditions.
16. Never pass user-controlled strings to `html`.
17. A compile error does not fail the build; it shows up in the browser when the component loads. Run the project's format and analyzer scripts after every change (section 2).
18. `render()` is a last resort; prefer reactive state.
19. Between components, prefer reactive state passed as a prop, then a store. Use a callback prop only when neither fits, and tell the user you chose it and why. Do not use custom events unless the user asks for them.
20. When elemix itself misbehaves, help the user report it (section 9). Never file an issue without the user's permission.
21. A component is its element: never name a field or method after an element member (`remove`, `click`, `title`, `id`, `hidden`, `style` and the rest), and never override `connectedCallback` or `disconnectedCallback`.
22. Prefer small components over big ones. When a template grows long, a part repeats, or a part owns its own state, move that part into its own component and pass it what it needs as props. Each component is a Custom Element, so splitting costs nothing.
23. Do not extend one component class from another unless the user asks for inheritance. Build on composition instead: small components, props and slots.
24. Use `#state` for reactive data, as one `#state` object per component with its refs inside it. Add more `#state` fields only when a split is needed or clearly cleaner. Do not use `silo()` unless the user asks for it.
25. Let TypeScript infer what it can. Write ``template = () => tpl`...` `` and `state = { counter: { value: 0 } }` without a `Template` annotation or a separate `State` type. Write types where inference cannot do the job: `Props`, unions, values that start as `null`, empty arrays. The docs and playground examples annotate everything on purpose, to show every import; do not copy that.
26. Never create a ref inline in a template hole; keep bound refs in `#state`. An input uses `~model` or `@input`, never both.
27. An `#effect` that compares against a ref depends on it: when a handler changes two refs an effect keeps in sync, write the one the effect reads from first.

## 9. Reporting elemix bugs

When elemix itself misbehaves, help the user report it. Bug reports go to https://github.com/neuralfog/elemix/issues and must have clear reproduction steps with code examples; reports without them are rejected.

1. **Make sure it is a bug, not a misuse.** Read the docs page for the project's version, run the analyzer, and compare with the matching playground example. Real bugs look like: the compiler, analyzer or formatter crashing, an error on code the docs show as valid, or behaviour that contradicts the docs.
2. **Reduce it** to the smallest component that still shows the bug. Leave out any project code the user has not agreed to share.
3. **Tell the user** what you found and draft the issue: a short title, what happens, what the docs say should happen (link the page), the minimal code, and the `@neuralfog/elemix` version plus the versions of the elemix tools involved, from `package.json`.
4. **File it only with the user's explicit permission**, because issues are public. With the GitHub CLI: `gh issue create --repo neuralfog/elemix --title "<title>" --body-file <file>`. Without it, give the user the draft and the link to open the issue themselves.
5. If you work around the bug in the meantime, say so, and link the issue next to the workaround.
