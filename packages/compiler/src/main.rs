use clap::Parser;
use elemix_compiler::build::{compile_module, Job, Module};
use elemix_compiler::codegen::codegen;
use elemix_compiler::diagnostics::{Diagnostic, Severity};
use elemix_compiler::emit::TsEmitter;
use elemix_compiler::entry::{client_entry, ssr_entry, Entries, EntryJob};
use elemix_compiler::sourcemap::{json_string, line_map};
use elemix_compiler::{
    collect_ts_files, compile_diagnostics_mode, compile_hydrate, compile_ssr, find_html_templates,
    FoundTemplate,
};
use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

#[cfg(target_env = "musl")]
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

#[derive(Parser)]
#[command(name = "elemix-compiler", about = "Compile elemix templates")]
struct Cli {
    #[arg(long, num_args = 1..)]
    dirs: Vec<String>,

    #[arg(long)]
    file: Option<PathBuf>,

    #[arg(long)]
    out: Option<PathBuf>,

    #[arg(long)]
    stdin: bool,

    #[arg(long)]
    path: Option<PathBuf>,

    #[arg(long)]
    scss: Option<PathBuf>,

    #[arg(long)]
    ssr: bool,

    #[arg(long)]
    hydrate: bool,

    #[arg(long)]
    minify: bool,

    #[arg(long)]
    sourcemap: bool,

    #[arg(long = "ssr-collect-meta")]
    ssr_collect_meta: bool,

    #[arg(long = "ssr-optimise")]
    ssr_optimise: bool,

    #[arg(long)]
    registry: Option<PathBuf>,

    #[arg(long)]
    batch: bool,

    #[arg(long)]
    entries: bool,
}

fn main() {
    let cli = Cli::parse();

    if let Some(path) = cli.scss.as_deref() {
        match elemix_compiler::scss::compile_path(path, cli.minify) {
            Some(css) => io::stdout()
                .write_all(css.as_bytes())
                .expect("write stdout"),
            None => {
                eprintln!("error: failed to compile scss {}", path.display());
                std::process::exit(1);
            }
        }
        return;
    }

    if cli.batch {
        std::process::exit(run_batch());
    }

    if cli.entries {
        std::process::exit(run_entries());
    }

    if cli.ssr_collect_meta {
        let mut source = String::new();
        io::stdin().read_to_string(&mut source).expect("read stdin");
        let metas = elemix_compiler::optimise::collect_meta(&source);
        let json = serde_json::to_string(&metas).expect("serialize metas");
        io::stdout()
            .write_all(json.as_bytes())
            .expect("write stdout");
        return;
    }

    if cli.ssr_optimise {
        let mut source = String::new();
        io::stdin().read_to_string(&mut source).expect("read stdin");
        let registry: Vec<elemix_compiler::optimise::ChildMeta> = match &cli.registry {
            Some(p) => {
                let txt = fs::read_to_string(p).expect("read registry file");
                serde_json::from_str(&txt).expect("parse registry json")
            }
            None => Vec::new(),
        };
        let (code, inlined) = elemix_compiler::optimise::optimise(&source, &registry);
        io::stdout()
            .write_all(code.as_bytes())
            .expect("write stdout");
        eprintln!("inlined:{inlined}");
        return;
    }

    if cli.stdin {
        let mut source = String::new();
        io::stdin().read_to_string(&mut source).expect("read stdin");
        let (code, diags) = compile_dispatch(
            &source,
            cli.ssr,
            cli.hydrate,
            cli.minify,
            cli.path.as_deref().and_then(Path::parent),
        );
        report(None, &diags);
        let payload = if cli.sourcemap {
            let map = line_map(&source, &code, "input.ts");
            format!("{{\"code\":{},\"map\":{map}}}", json_string(&code))
        } else {
            code
        };
        io::stdout()
            .write_all(payload.as_bytes())
            .expect("write stdout");
        return;
    }

    banner();

    if cli.dirs.is_empty() && cli.file.is_none() {
        eprintln!("error: pass --file <path>, --dirs <dir|glob>..., or --stdin");
        std::process::exit(2);
    }

    for path in collect_ts_files(&cli.dirs) {
        process(
            &path,
            cli.out.as_deref(),
            cli.sourcemap,
            cli.ssr,
            cli.hydrate,
            cli.minify,
            false,
        );
    }
    if let Some(path) = cli.file.clone() {
        process(
            &path,
            cli.out.as_deref(),
            cli.sourcemap,
            cli.ssr,
            cli.hydrate,
            cli.minify,
            true,
        );
    }
}

fn read_stdin() -> String {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).expect("read stdin");
    input
}

fn write_json<T: serde::Serialize>(value: &T) {
    let json = serde_json::to_string(value).expect("serialize output");
    io::stdout()
        .write_all(json.as_bytes())
        .expect("write stdout");
}

fn run_batch() -> i32 {
    let job: Job = match serde_json::from_str(&read_stdin()) {
        Ok(job) => job,
        Err(e) => {
            eprintln!("error: invalid batch job: {e}");
            return 2;
        }
    };

    let mut sources = Vec::with_capacity(job.files.len());
    for file in &job.files {
        match &file.source {
            Some(source) => sources.push(source.clone()),
            None => match fs::read_to_string(&file.path) {
                Ok(source) => sources.push(source),
                Err(e) => {
                    eprintln!("error reading {}: {e}", file.path);
                    return 1;
                }
            },
        }
    }

    let workers = std::thread::available_parallelism()
        .map_or(1, std::num::NonZero::get)
        .min(job.files.len().max(1));
    let chunk = job.files.len().div_ceil(workers).max(1);
    let indices: Vec<usize> = (0..job.files.len()).collect();
    let mut results: Vec<Option<(Module, Vec<Diagnostic>)>> = Vec::new();
    results.resize_with(job.files.len(), || None);

    std::thread::scope(|scope| {
        let handles: Vec<_> = indices
            .chunks(chunk)
            .map(|slice| {
                let job = &job;
                let sources = &sources;
                scope.spawn(move || {
                    slice
                        .iter()
                        .map(|&i| {
                            (
                                i,
                                compile_module(
                                    &job.files[i].path,
                                    &sources[i],
                                    job.mode,
                                    job.minify,
                                    &job.registry,
                                ),
                            )
                        })
                        .collect::<Vec<_>>()
                })
            })
            .collect();
        for handle in handles {
            for (i, result) in handle.join().expect("batch worker panicked") {
                results[i] = Some(result);
            }
        }
    });

    let mut modules = Vec::with_capacity(results.len());
    for result in results.into_iter().flatten() {
        let (module, diags) = result;
        report(Some(Path::new(&module.path)), &diags);
        modules.push(module);
    }
    write_json(&modules);
    0
}

fn run_entries() -> i32 {
    let job: EntryJob = match serde_json::from_str(&read_stdin()) {
        Ok(job) => job,
        Err(e) => {
            eprintln!("error: invalid entries job: {e}");
            return 2;
        }
    };

    let reset = match &job.reset {
        Some(path) => match elemix_compiler::scss::compile_path(Path::new(path), true) {
            Some(css) => Some(css),
            None => {
                eprintln!("error: failed to compile reset styles {path}");
                return 1;
            }
        },
        None => None,
    };

    let document = match &job.document {
        Some(doc) => match fs::read_to_string(&doc.source) {
            Ok(source) => Some((doc, source)),
            Err(e) => {
                eprintln!("error reading {}: {e}", doc.source);
                return 1;
            }
        },
        None => None,
    };

    let mut failed = false;
    let mut out = Vec::with_capacity(job.views.len());
    for view in &job.views {
        let source = match fs::read_to_string(&view.source) {
            Ok(source) => source,
            Err(e) => {
                eprintln!("error reading {}: {e}", view.source);
                failed = true;
                continue;
            }
        };
        let doc = document
            .as_ref()
            .map(|(doc, source)| (*doc, source.as_str()));
        match ssr_entry(view, &source, doc, reset.as_deref()) {
            Ok(ssr) => out.push(Entries {
                key: view.key.clone(),
                ssr,
                client: client_entry(view, job.document.as_ref()),
            }),
            Err(message) => {
                eprintln!("error: view {}: {message}", view.key);
                failed = true;
            }
        }
    }
    if failed {
        return 1;
    }
    write_json(&out);
    0
}

fn report(path: Option<&Path>, diags: &[Diagnostic]) {
    if diags.is_empty() {
        return;
    }
    if let Some(p) = path {
        eprintln!("  \x1b[1m{}\x1b[0m", p.display());
    }
    for d in diags {
        let (label, color) = match d.severity {
            Severity::Error => ("error", "\x1b[31m"),
            Severity::Warning => ("warn ", "\x1b[33m"),
        };
        let who = d
            .component
            .as_deref()
            .map_or_else(String::new, |c| format!("{c}: "));
        eprintln!("  {color}{label}\x1b[0m  {who}{}", d.message);
    }
}

const VERSION: &str = match option_env!("ELEMIX_VERSION") {
    Some(v) => v,
    None => env!("CARGO_PKG_VERSION"),
};

fn banner() {
    eprintln!();
    eprintln!("  \x1b[35m▐▌\x1b[0m  \x1b[1melemix\x1b[0m \x1b[2m·\x1b[0m template compiler");
    eprintln!("  \x1b[35m▐▌\x1b[0m  \x1b[2mv{VERSION}\x1b[0m");
    eprintln!();
}

fn process(
    path: &Path,
    out: Option<&Path>,
    sourcemap: bool,
    ssr: bool,
    hydrate: bool,
    minify: bool,
    verbose: bool,
) {
    let source = match fs::read_to_string(path) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error reading {}: {e}", path.display());
            std::process::exit(1);
        }
    };
    match out {
        Some(dir) => emit(dir, path, &source, sourcemap, ssr, hydrate, minify),
        None if verbose => print_detail(path, &find_html_templates(&source)),
        None => {
            let n = find_html_templates(&source).len();
            println!("{}: {n} template(s)", path.display());
        }
    }
}

fn compile_dispatch(
    source: &str,
    ssr: bool,
    hydrate: bool,
    minify: bool,
    base_dir: Option<&Path>,
) -> (String, Vec<Diagnostic>) {
    let inlined = elemix_compiler::scss::inline_scss_imports(source, base_dir, minify);
    let source = inlined.as_str();
    if hydrate {
        compile_hydrate(source, minify)
    } else if ssr {
        compile_ssr(source, minify)
    } else {
        compile_diagnostics_mode(source, false, false, minify)
    }
}

fn emit(
    dir: &Path,
    src: &Path,
    source: &str,
    sourcemap: bool,
    ssr: bool,
    hydrate: bool,
    minify: bool,
) {
    let name = src.file_name().expect("source has a file name");
    let dest = dir.join(name);

    let (code, diags) = compile_dispatch(source, ssr, hydrate, minify, src.parent());
    report(Some(src), &diags);

    fs::create_dir_all(dir).expect("create out dir");
    if sourcemap {
        let map = line_map(source, &code, &name.to_string_lossy());
        let map_name = format!("{}.map", name.to_string_lossy());
        let mut compiled = code;
        compiled.push_str(&format!("\n//# sourceMappingURL={map_name}\n"));
        fs::write(dir.join(&map_name), map).expect("write source map");
        fs::write(&dest, compiled).expect("write emitted file");
    } else {
        fs::write(&dest, code).expect("write emitted file");
    }
    println!("emitted {}", dest.display());
}

fn print_detail(path: &Path, templates: &[FoundTemplate]) {
    println!("{} - {} template(s)", path.display(), templates.len());
    let emitter = TsEmitter::new();
    for (i, t) in templates.iter().enumerate() {
        let generated = codegen(&t.statics, &t.holes, &emitter);
        println!("  [{i}] generated:");
        for line in generated.lines() {
            println!("        {line}");
        }
    }
}
