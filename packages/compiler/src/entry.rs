use oxc_allocator::Allocator;
use oxc_ast::ast::{Declaration, Statement};
use oxc_parser::Parser;
use oxc_span::SourceType;
use serde::{Deserialize, Serialize};
use std::path::Path;

const SSR_RUNTIME_CLIENT: &str = "@neuralfog/elemix/ssr-runtime/client";

#[derive(Clone, Deserialize)]
pub struct EntryView {
    pub key: String,
    pub source: String,
    #[serde(default)]
    pub export: Option<String>,
}

#[derive(Deserialize)]
pub struct EntryJob {
    pub views: Vec<EntryView>,
    #[serde(default)]
    pub document: Option<EntryView>,
    #[serde(default)]
    pub reset: Option<String>,
}

#[derive(Serialize)]
pub struct Entries {
    pub key: String,
    pub ssr: String,
    pub client: String,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Binding {
    Named(String),
    Default,
}

struct Exports {
    named: Vec<String>,
    classes: Vec<String>,
    default: bool,
}

fn exports(source: &str) -> Exports {
    let allocator = Allocator::default();
    let ret = Parser::new(&allocator, source, SourceType::ts()).parse();
    let mut out = Exports {
        named: Vec::new(),
        classes: Vec::new(),
        default: false,
    };
    for stmt in &ret.program.body {
        match stmt {
            Statement::ExportDeclaration(decl) => match &decl.declaration {
                Declaration::ClassDeclaration(class) => {
                    if let Some(id) = &class.id {
                        out.named.push(id.name.to_string());
                        out.classes.push(id.name.to_string());
                    }
                }
                Declaration::FunctionDeclaration(function) => {
                    if let Some(id) = &function.id {
                        out.named.push(id.name.to_string());
                    }
                }
                _ => {}
            },
            Statement::ExportNamedDeclaration(decl) => {
                for spec in &decl.specifiers {
                    out.named.push(spec.exported.name().to_string());
                }
            }
            Statement::ExportFromDeclaration(decl) => {
                for spec in &decl.specifiers {
                    out.named.push(spec.exported.name().to_string());
                }
            }
            Statement::ExportDefaultDeclaration(_) => out.default = true,
            _ => {}
        }
    }
    out
}

fn stem(path: &str) -> String {
    Path::new(path)
        .file_stem()
        .map_or_else(String::new, |s| s.to_string_lossy().into_owned())
}

pub fn resolve_export(source: &str, path: &str, wanted: Option<&str>) -> Result<Binding, String> {
    let found = exports(source);
    if let Some(name) = wanted {
        if found.named.iter().any(|n| n == name) {
            return Ok(Binding::Named(name.to_string()));
        }
        if name == "default" && found.default {
            return Ok(Binding::Default);
        }
        return Err(format!("{path} has no export named {name}"));
    }

    let name = stem(path);
    if found.named.contains(&name) {
        return Ok(Binding::Named(name));
    }
    if found.default {
        return Ok(Binding::Default);
    }
    match found.classes.as_slice() {
        [only] => Ok(Binding::Named(only.clone())),
        [] => Err(format!("{path} exports no class to render")),
        many => Err(format!(
            "{path} exports {}; name the view after the file or pick one with @Export",
            many.join(", ")
        )),
    }
}

fn import_line(binding: &Binding, local: &str, path: &str) -> String {
    let from = serde_json::to_string(path).unwrap_or_default();
    match binding {
        Binding::Named(name) if name == local => format!("import {{ {name} }} from {from};\n"),
        Binding::Named(name) => format!("import {{ {name} as {local} }} from {from};\n"),
        Binding::Default => format!("import {local} from {from};\n"),
    }
}

pub fn ssr_entry(
    view: &EntryView,
    view_source: &str,
    document: Option<(&EntryView, &str)>,
    reset: Option<&str>,
) -> Result<String, String> {
    let binding = resolve_export(view_source, &view.source, view.export.as_deref())?;
    let document = document
        .map(|(doc, source)| {
            resolve_export(source, &doc.source, doc.export.as_deref()).map(|b| (doc, b))
        })
        .transpose()?;

    let mut out = String::new();
    out.push_str(if reset.is_some() {
        "import { render, $__setResetStyles } from '@neuralfog/elemix/ssr';\n"
    } else {
        "import { render } from '@neuralfog/elemix/ssr';\n"
    });
    out.push_str(&import_line(&binding, "view", &view.source));
    if let Some((doc, binding)) = &document {
        out.push_str(&import_line(binding, "fallbackDocument", &doc.source));
    }
    if let Some(css) = reset {
        out.push_str(&format!(
            "$__setResetStyles({});\n",
            serde_json::to_string(css).unwrap_or_default()
        ));
    }
    if document.is_some() {
        out.push_str("(view as { $$__document?: unknown }).$$__document ??= fallbackDocument;\n");
    }
    out.push_str("globalThis.render = (ctx?: unknown) => render(view as never, ctx as never);\n");
    Ok(out)
}

pub fn client_entry(view: &EntryView, document: Option<&EntryView>) -> String {
    let mut out = format!("import '{SSR_RUNTIME_CLIENT}';\n");
    if let Some(doc) = document {
        out.push_str(&format!(
            "import {};\n",
            serde_json::to_string(&doc.source).unwrap_or_default()
        ));
    }
    out.push_str(&format!(
        "import {};\n",
        serde_json::to_string(&view.source).unwrap_or_default()
    ));
    out
}
