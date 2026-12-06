using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Hydris.Build.Pipeline;

internal sealed record ChildMeta(string Tag, string Cls, bool Simple, string Body);

internal sealed record CompileFile(string Path, string? Source = null);

internal sealed record CompileJob(string Mode, bool Minify, IReadOnlyList<ChildMeta> Registry, IReadOnlyList<CompileFile> Files);

internal sealed record CompiledModule(string Path, string Code, bool Compiled, IReadOnlyList<ChildMeta> Meta, int Inlined);

internal sealed record EntryView(string Key, string Source, string? Export);

internal sealed record EntryJob(IReadOnlyList<EntryView> Views, EntryView? Document, string? Reset);

internal sealed record ViewEntries(string Key, string Ssr, string Client);

internal sealed record BunBuild(
    IReadOnlyList<string> Entrypoints,
    string Format,
    string? Outdir = null,
    bool Splitting = false,
    bool Minify = false,
    bool MinifySyntax = false,
    bool Hashed = false);

internal sealed record BunJob(string Compiler, string Mode, bool Minify, IReadOnlyDictionary<string, string> Modules, IReadOnlyList<BunBuild> Builds);

internal sealed record BunOutput(string? Path, string Kind, string? Text);

internal sealed record BunResult(bool Success, IReadOnlyList<string> Logs, IReadOnlyList<BunOutput> Outputs, IReadOnlyList<string>? Loaded = null);

[JsonSourceGenerationOptions(
    PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull)]
[JsonSerializable(typeof(CompileJob))]
[JsonSerializable(typeof(List<CompiledModule>))]
[JsonSerializable(typeof(EntryJob))]
[JsonSerializable(typeof(List<ViewEntries>))]
[JsonSerializable(typeof(BunJob))]
[JsonSerializable(typeof(List<BunResult>))]
internal sealed partial class PipelineJson : JsonSerializerContext;

internal static class Toolchain {
    private static readonly string[] ResetCandidates = [
        Path.Combine("Views", "Scss", "reset.scss"),
        Path.Combine("Views", "Scss", "reset.css"),
        "reset.scss",
        "reset.css",
    ];

    public static string Binary => OperatingSystem.IsWindows() ? "elemix-compiler.exe" : "elemix-compiler";

    public static string? FindCompiler(string root, string? configured) {
        if (!string.IsNullOrEmpty(configured))
            return configured;
        return DevBinary(root) ?? PlatformPackage(root);
    }

    public static string? FindReset(string root) =>
        ResetCandidates.Select(candidate => Path.Combine(root, candidate)).FirstOrDefault(File.Exists);

    public static string? DevBinary(string root) {
        for (var dir = new DirectoryInfo(root); dir is not null; dir = dir.Parent) {
            var target = Path.Combine(dir.FullName, "compiler", "target");
            var release = new FileInfo(Path.Combine(target, "release", Binary));
            var debug = new FileInfo(Path.Combine(target, "debug", Binary));
            if (release.Exists || debug.Exists) {
                if (!debug.Exists)
                    return release.FullName;
                if (!release.Exists)
                    return debug.FullName;
                return release.LastWriteTimeUtc >= debug.LastWriteTimeUtc ? release.FullName : debug.FullName;
            }
        }
        return null;
    }

    public static string? PlatformPackage(string root) {
        var package = $"@neuralfog/elemix-compiler-{Platform()}-{Arch()}";
        for (var dir = new DirectoryInfo(root); dir is not null; dir = dir.Parent) {
            var candidate = Path.Combine(dir.FullName, "node_modules", package, Binary);
            if (File.Exists(candidate))
                return candidate;
        }
        return null;
    }

    public static string? ElemixPackage(string root) {
        for (var dir = new DirectoryInfo(root); dir is not null; dir = dir.Parent) {
            var link = new DirectoryInfo(Path.Combine(dir.FullName, "node_modules", "@neuralfog", "elemix"));
            if (!link.Exists)
                continue;
            return link.ResolveLinkTarget(returnFinalTarget: true)?.FullName ?? link.FullName;
        }
        return null;
    }

    private static string Platform() =>
        OperatingSystem.IsWindows() ? "win32" : OperatingSystem.IsMacOS() ? "darwin" : "linux";

    private static string Arch() =>
        RuntimeInformation.OSArchitecture switch {
            Architecture.Arm64 => "arm64",
            Architecture.X86 => "ia32",
            _ => "x64",
        };
}

internal static class CompilerClient {
    public static async Task<bool> SupportsBatchAsync(string compiler, string root, CancellationToken cancellationToken) {
        var probe = JsonSerializer.Serialize(new CompileJob("ssr", false, [], []), PipelineJson.Default.CompileJob);
        var result = await ProcessCall.RunAsync(compiler, ["--batch"], probe, root, cancellationToken, echoErrors: false);
        return result.ExitCode == 0 && result.Output.Trim() == "[]";
    }

    public static async Task<List<CompiledModule>> BatchAsync(BuildContext context, CompileJob job, CancellationToken cancellationToken) {
        var input = JsonSerializer.Serialize(job, PipelineJson.Default.CompileJob);
        var result = await ProcessCall.RunAsync(context.Compiler, ["--batch"], input, context.Options.Root, cancellationToken);
        if (result.ExitCode != 0)
            throw new BuildFailedException($"compiler {job.Mode} batch failed");
        return JsonSerializer.Deserialize(result.Output, PipelineJson.Default.ListCompiledModule) ?? [];
    }

    public static async Task<List<ViewEntries>> EntriesAsync(BuildContext context, EntryJob job, CancellationToken cancellationToken) {
        var input = JsonSerializer.Serialize(job, PipelineJson.Default.EntryJob);
        var result = await ProcessCall.RunAsync(context.Compiler, ["--entries"], input, context.Options.Root, cancellationToken);
        if (result.ExitCode != 0)
            throw new BuildFailedException("generating view entries failed");
        return JsonSerializer.Deserialize(result.Output, PipelineJson.Default.ListViewEntries) ?? [];
    }
}

internal static class BunClient {
    public static async Task<List<BunResult>> BundleAsync(BuildContext context, BunJob job, CancellationToken cancellationToken) {
        var script = Path.Combine(context.Temp, "bundle.ts");
        if (!File.Exists(script))
            await File.WriteAllTextAsync(script, Template, cancellationToken);
        var input = JsonSerializer.Serialize(job, PipelineJson.Default.BunJob);
        var result = await ProcessCall.RunAsync(context.Bun, [script], input, context.Options.Root, cancellationToken);
        if (result.ExitCode != 0)
            throw new BuildFailedException($"bun {job.Mode} bundle failed");
        return JsonSerializer.Deserialize(result.Output, PipelineJson.Default.ListBunResult) ?? [];
    }

    internal const string Template =
        """
        const job = await Bun.stdin.json();
        const modules = new Map(Object.entries(job.modules));

        const compile = async (path) => {
            const proc = Bun.spawn([job.compiler, '--batch'], {
                stdin: new Blob([JSON.stringify({ mode: job.mode, minify: job.minify, files: [{ path }] })]),
                stdout: 'pipe',
                stderr: 'inherit',
            });
            const out = await new Response(proc.stdout).text();
            if ((await proc.exited) !== 0) throw new Error(`elemix-compiler failed on ${path}`);
            return JSON.parse(out)[0].code;
        };

        const plugin = (loaded) => ({
            name: 'hydris',
            setup(build) {
                build.onLoad({ filter: /\.ts$/ }, async (args) => {
                    loaded.add(args.path);
                    let code = modules.get(args.path);
                    if (code === undefined) {
                        code = await compile(args.path);
                        modules.set(args.path, code);
                    }
                    return { contents: code, loader: 'ts' };
                });
            },
        });

        const naming = { entry: '[name]-[hash].[ext]', chunk: '[name]-[hash].[ext]', asset: '[name]-[hash].[ext]' };

        const results = await Promise.all(job.builds.map(async (b) => {
            const loaded = new Set();
            const result = await Bun.build({
                entrypoints: b.entrypoints,
                outdir: b.outdir,
                target: 'browser',
                format: b.format,
                splitting: b.splitting,
                minify: b.minifySyntax ? { syntax: true, whitespace: false, identifiers: false } : b.minify,
                naming: b.hashed ? naming : undefined,
                plugins: [plugin(loaded)],
            });
            return {
                success: result.success,
                loaded: [...loaded],
                logs: result.logs.map((log) => String(log)),
                outputs: await Promise.all(result.outputs.map(async (o) => ({
                    path: b.outdir ? o.path : null,
                    kind: o.kind,
                    text: b.outdir ? null : await o.text(),
                }))),
            };
        }));

        await Bun.write(Bun.stdout, JSON.stringify(results));
        """;
}

[JsonSourceGenerationOptions(WriteIndented = true, IndentSize = 2)]
[JsonSerializable(typeof(SortedDictionary<string, string>))]
internal sealed partial class ManifestJson : JsonSerializerContext {
    public static string Write(SortedDictionary<string, string> manifest) =>
        JsonSerializer.Serialize(manifest, Default.SortedDictionaryStringString);
}
