use elemix_compiler::build::{compile_module, needs_compile, Mode};
use elemix_compiler::entry::{client_entry, resolve_export, ssr_entry, Binding, EntryView};
use elemix_compiler::imports::remap_ssr_component;

const COUNTER: &str = "import { Component, tpl } from '@neuralfog/elemix';\nimport type { Template } from '@neuralfog/elemix/types';\n\n// #component\nexport class CounterApp extends Component {\n    // #state\n    count = 0;\n\n    template = (): Template => tpl`<button>${this.count}</button>`;\n}\n";

fn view(source: &str, export: Option<&str>) -> EntryView {
    EntryView {
        key: "fixtures/CounterApp".to_string(),
        source: source.to_string(),
        export: export.map(str::to_string),
    }
}

#[test]
fn ssr_imports_of_elemix_point_at_the_ssr_component() {
    let out = remap_ssr_component(
        "import { Component, ref } from '@neuralfog/elemix';\nimport { when } from '@neuralfog/elemix/directives';\nimport { x } from \"@neuralfog/elemix\";\n",
    );
    assert_eq!(
        out,
        "import { Component, ref } from '@neuralfog/elemix/ssr/component';\nimport { when } from '@neuralfog/elemix/directives';\nimport { x } from '@neuralfog/elemix/ssr/component';\n"
    );
}

#[test]
fn ssr_re_exports_of_elemix_are_left_alone() {
    let source = "export { ref, raw } from '@neuralfog/elemix';\n";
    assert_eq!(remap_ssr_component(source), source);
}

#[test]
fn files_without_elemix_markers_pass_through() {
    let source =
        "import { reactive } from '@neuralfog/elemix';\nexport const store = reactive({ n: 1 });\n";
    assert!(!needs_compile(source));

    let (hydrate, _) = compile_module("store.ts", source, Mode::Hydrate, false, &[]);
    assert_eq!(hydrate.code, source);
    assert!(!hydrate.compiled);

    let (ssr, _) = compile_module("store.ts", source, Mode::Ssr, false, &[]);
    assert_eq!(
        ssr.code,
        "import { reactive } from '@neuralfog/elemix/ssr/component';\nexport const store = reactive({ n: 1 });\n"
    );
    assert!(!ssr.compiled);
}

#[test]
fn ssr_modules_are_compiled_remapped_and_carry_their_metadata() {
    let (module, diags) = compile_module("CounterApp.ts", COUNTER, Mode::Ssr, false, &[]);
    assert!(diags.is_empty());
    assert!(module.compiled);
    assert!(module
        .code
        .contains("from '@neuralfog/elemix/ssr/component'"));
    assert!(!module.code.contains("from '@neuralfog/elemix'"));
    assert!(!module.code.contains("tpl`"));
    assert_eq!(module.meta.len(), 1);
    assert_eq!(module.meta[0].tag, "counter-app");
}

#[test]
fn hydrate_modules_are_compiled_without_the_remap() {
    let (module, _) = compile_module("CounterApp.ts", COUNTER, Mode::Hydrate, false, &[]);
    assert!(module.compiled);
    assert!(module.code.contains("$$__hydrate"));
    assert!(!module.code.contains("ssr/component"));
    assert!(module.meta.is_empty());
}

#[test]
fn the_export_named_after_the_file_is_the_view() {
    assert_eq!(
        resolve_export(COUNTER, "/app/fixtures/CounterApp.ts", None),
        Ok(Binding::Named("CounterApp".to_string()))
    );
}

#[test]
fn an_explicit_export_wins_and_must_exist() {
    let source = "export class Home {}\nexport class About {}\n";
    assert_eq!(
        resolve_export(source, "/app/Views/Pages.ts", Some("About")),
        Ok(Binding::Named("About".to_string()))
    );
    assert_eq!(
        resolve_export(source, "/app/Views/Pages.ts", Some("Contact")),
        Err("/app/Views/Pages.ts has no export named Contact".to_string())
    );
}

#[test]
fn a_default_export_is_used_when_no_export_matches_the_file() {
    assert_eq!(
        resolve_export(
            "export default class extends Base {}\n",
            "/app/Views/Home.ts",
            None
        ),
        Ok(Binding::Default)
    );
}

#[test]
fn a_single_exported_class_is_used_when_nothing_else_matches() {
    assert_eq!(
        resolve_export(
            "export class Home {}\nexport const x = 1;\n",
            "/app/Views/Page.ts",
            None
        ),
        Ok(Binding::Named("Home".to_string()))
    );
}

#[test]
fn re_exported_names_count_as_exports() {
    assert_eq!(
        resolve_export(
            "export { Shell as Page } from './Shell';\n",
            "/app/Views/Page.ts",
            None
        ),
        Ok(Binding::Named("Page".to_string()))
    );
}

#[test]
fn ambiguous_or_missing_views_are_errors() {
    assert_eq!(
        resolve_export("export class Home {}\nexport class About {}\n", "/app/Views/Page.ts", None),
        Err("/app/Views/Page.ts exports Home, About; name the view after the file or pick one with @Export".to_string())
    );
    assert_eq!(
        resolve_export("export const x = 1;\n", "/app/Views/Page.ts", None),
        Err("/app/Views/Page.ts exports no class to render".to_string())
    );
}

#[test]
fn ssr_entry_imports_the_resolved_view_and_renders_it() {
    let entry = ssr_entry(
        &view("/app/fixtures/CounterApp.ts", None),
        COUNTER,
        None,
        None,
    )
    .unwrap();
    assert_eq!(
        entry,
        "import { render } from '@neuralfog/elemix/ssr';\nimport { CounterApp as view } from \"/app/fixtures/CounterApp.ts\";\nglobalThis.render = (ctx?: unknown) => render(view as never, ctx as never);\n"
    );
}

#[test]
fn ssr_entry_applies_the_default_document_and_reset_styles() {
    let document = EntryView {
        key: "fixtures/HarnessDocument".to_string(),
        source: "/app/fixtures/HarnessDocument.ts".to_string(),
        export: None,
    };
    let entry = ssr_entry(
        &view("/app/fixtures/CounterApp.ts", None),
        COUNTER,
        Some((&document, "// #document\nexport class HarnessDocument {}\n")),
        Some("*{margin:0}"),
    )
    .unwrap();
    assert_eq!(
        entry,
        "import { render, $__setResetStyles } from '@neuralfog/elemix/ssr';\nimport { CounterApp as view } from \"/app/fixtures/CounterApp.ts\";\nimport { HarnessDocument as fallbackDocument } from \"/app/fixtures/HarnessDocument.ts\";\n$__setResetStyles(\"*{margin:0}\");\n(view as { $$__document?: unknown }).$$__document ??= fallbackDocument;\nglobalThis.render = (ctx?: unknown) => render(view as never, ctx as never);\n"
    );
}

#[test]
fn ssr_entry_reports_a_missing_export() {
    let err = ssr_entry(
        &view("/app/fixtures/CounterApp.ts", Some("Nope")),
        COUNTER,
        None,
        None,
    )
    .unwrap_err();
    assert_eq!(err, "/app/fixtures/CounterApp.ts has no export named Nope");
}

#[test]
fn client_entry_loads_the_navigation_runtime_the_document_and_the_view() {
    let document = EntryView {
        key: "fixtures/HarnessDocument".to_string(),
        source: "/app/fixtures/HarnessDocument.ts".to_string(),
        export: None,
    };
    assert_eq!(
        client_entry(&view("/app/fixtures/CounterApp.ts", None), Some(&document)),
        "import '@neuralfog/elemix/ssr-runtime/client';\nimport \"/app/fixtures/HarnessDocument.ts\";\nimport \"/app/fixtures/CounterApp.ts\";\n"
    );
}
