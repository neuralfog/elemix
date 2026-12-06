use crate::diagnostics::Diagnostic;
use crate::optimise::{collect_meta, optimise, ChildMeta};
use crate::{compile_hydrate, compile_ssr, imports, scss};
use serde::{Deserialize, Serialize};
use std::path::Path;

pub const MARKERS: [&str; 5] = ["#component", "#document", "tpl`", "#state", "#store"];

pub fn needs_compile(source: &str) -> bool {
    MARKERS.iter().any(|marker| source.contains(marker))
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Ssr,
    Hydrate,
    Optimise,
}

#[derive(Deserialize)]
pub struct Job {
    pub mode: Mode,
    #[serde(default)]
    pub minify: bool,
    #[serde(default)]
    pub registry: Vec<ChildMeta>,
    pub files: Vec<JobFile>,
}

#[derive(Deserialize)]
pub struct JobFile {
    pub path: String,
    #[serde(default)]
    pub source: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Module {
    pub path: String,
    pub code: String,
    pub compiled: bool,
    pub meta: Vec<ChildMeta>,
    pub inlined: usize,
}

pub fn compile_module(
    path: &str,
    source: &str,
    mode: Mode,
    minify: bool,
    registry: &[ChildMeta],
) -> (Module, Vec<Diagnostic>) {
    let mut module = Module {
        path: path.to_string(),
        code: String::new(),
        compiled: false,
        meta: Vec::new(),
        inlined: 0,
    };

    if mode == Mode::Optimise {
        let (code, inlined) = optimise(source, registry);
        module.code = code;
        module.compiled = true;
        module.inlined = inlined;
        return (module, Vec::new());
    }

    if !needs_compile(source) {
        module.code = match mode {
            Mode::Ssr => imports::remap_ssr_component(source),
            _ => source.to_string(),
        };
        return (module, Vec::new());
    }

    let inlined = scss::inline_scss_imports(source, Path::new(path).parent(), minify);
    let (code, diags) = match mode {
        Mode::Hydrate => compile_hydrate(&inlined, minify),
        _ => compile_ssr(&inlined, minify),
    };
    module.compiled = true;
    if mode == Mode::Ssr {
        module.meta = collect_meta(&code);
        module.code = imports::remap_ssr_component(&code);
    } else {
        module.code = code;
    }
    (module, diags)
}
