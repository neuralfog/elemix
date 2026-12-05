# Spike: `.elx` components with a TypeScript content mapper

Goal: a named import used only inside a `tpl` template, with `noUnusedLocals` on and plain `tsc`.

```ts
import { SiteNav } from './SiteNav.elx';

// #component
export class Page extends Component {
    template = (): Template => tpl`<SiteNav :version=${'1.0.1'} />`;
}
```

## Outcome

Works on `typescript@7.1.1-rc`.

| Case | `tsc --noEmit --runExternalCode` |
|---|---|
| `import { SiteNav }` and `<SiteNav />` in `tpl` | passes, exit 0 |
| Import never used in the template | TS6133 "'SiteNav' is declared but its value is never read" |
| `<Footer />` with no import | TS2304 "Cannot find name 'Footer'" at `Missing.elx(6,37)`, on the tag in the template |
| Plain type error | TS2322 on the right line |
| `main.ts` importing `./Page.elx` | resolves, fully typed |

## How it works

`spikes/elx/mapper/mapper.mjs` is a content mapper: a Node process TypeScript spawns and talks to over JSON-RPC on stdio (LSP-style `Content-Length` framing). For each `.elx` file it returns the source unchanged, plus `void [SiteNav, …];` for the PascalCase tags found in `tpl`. Each appended name is mapped back to its tag, so diagnostics land on the tag in the template.

The project registers it in `tsconfig.json`:

```json
"contentMappers": [{ "package": "elx-mapper", "extensions": [".elx"] }]
```

## Findings

- Content mappers ship in TypeScript 7.1. 7.0.2, the current stable, has none.
- `--runExternalCode` is command line only. In `tsconfig.json` it is rejected with TS6266.
- A mapper cannot register `.ts` or any other built-in extension, so components need their own extension.
- TypeScript 7 does not load `tsconfig` `plugins`. They are parsed only so tools can report them as unsupported.

## Not covered yet

- Build: the elemix compiler and Vite plugin compiling `.elx` and rewriting `<SiteNav>` to its tag.
- Editor: go to definition and rename through TypeScript's language server.
- Biome does not lint or format `.elx`.
- Tags are found with a regex; the real mapper would use the compiler's template parser.

## Run it

```sh
cd spikes/elx/fixture
pnpm install --ignore-workspace
./node_modules/.bin/tsc --noEmit --runExternalCode
```
