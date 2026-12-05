<img src=".readme/elemix-banner.svg" alt="elemix - Reactive Elements" width="100%" />

[![release](https://github.com/neuralfog/elemix/actions/workflows/release.yml/badge.svg)](https://github.com/neuralfog/elemix/actions/workflows/release.yml)

<a href="https://www.producthunt.com/products/elemix-2?embed=true&amp;utm_source=badge-featured&amp;utm_medium=badge&amp;utm_campaign=badge-elemix-2" target="_blank" rel="noopener noreferrer"><img alt="elemix - Web components done right: compiled, reactive, fast | Product Hunt" width="250" height="54" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1344096&amp;theme=neutral&amp;t=1796430398919"></a>

# Elemix

A compiled frontend library built on Custom Elements - no virtual DOM, incredibly fast, with state management that doesn't suck and frictionless ergonomics that stay out of your way - for the love of the web 💙

**[elemix.dev](https://elemix.dev/)**

- Live playground: **[playground.elemix.dev](https://playground.elemix.dev/)**
- Compiler Explorer: **[compiler-explorer.elemix.dev](https://compiler-explorer.elemix.dev/)**

## AI agents

elemix.dev runs a public MCP server, so your agent reads the elemix docs while it writes your code. It is free and needs no sign-in.

```sh
claude mcp add elemix --transport http https://elemix.dev/mcp
```

For Claude Code there is also the elemix plugin. It adds the MCP server and an elemix skill, a cheat sheet the agent loads whenever it works on elemix code:

```
/plugin install elemix --marketplace neuralfog/elemix
```

Setup for Cursor, VS Code and other agents: **[elemix.dev/docs/1.0.x/ai-agents/mcp](https://elemix.dev/docs/1.0.x/ai-agents/mcp)**. Projects created with `create-elemix-app` come with it set up.

## Packages

| Package | Description | Docs |
| --- | --- | --- |
| `@neuralfog/elemix` | Reactive Elements (CustomElements). | [README](packages/elemix/README.md) |
| `@neuralfog/elemix-compiler` | Rust Compiler. | [README](packages/compiler/README.md) |
| `@neuralfog/elemix-analyzer` | Static Analysis For Elemix. | [README](packages/analyzer/README.md) |
| `@neuralfog/elemix-template-formatter` | Template Formatter For `tpl`. | [README](packages/formatter/README.md) |
| `@neuralfog/elemix-vite` | Vite Compiler plugin. | [README](packages/vite/README.md) |
| `@neuralfog/elemix-testing-library` | Shadow-piercing queries and real DOM events for testing Elemix components. | [README](packages/testing-library/README.md) |
| `@neuralfog/elemix-vscode` | VS Code Extension For Elemix. | [README](packages/vscode/README.md) |
| `@neuralfog/elemix-nvim` | Neovim Plugin For Elemix. | [README](packages/nvim/README.md) |
| `create-elemix-app` | Scaffold A New Elemix App. | [README](packages/create-app/README.md) |
| `Hydris` | Server-Side Rendering Framework For Elemix (Native-AOT C#). | [README](packages/hydris/Hydris/README.md) |

## References

| Reference | Description | Repo |
| --- | --- | --- |
| `elemix-template` | The Official Starter Template (`create-elemix-app`). | [GitHub](https://github.com/neuralfog/elemix-template) |
| `elemix-ssr-benchmarks` | Hydris SSR Benchmarks Against Next.js, Nuxt And ASP.NET. | [GitHub](https://github.com/neuralfog/elemix-ssr-benchmarks) |

## Contributing

- **Thanks for your interest!** Third-party contributions are not accepted as external pull requests - only selected contributors can raise one. I'm fully capable of maintaining my own project and code, and I don't need yours.
- **Bug reports are most welcome**, but they need clear reproduction steps with code examples - anything less will be rejected.
- **Feature requests** are only considered when they follow the spirit of the library. "I'm too lazy to maintain 5 lines of code myself, so I think it belongs in a library" is not one, and will be rejected.