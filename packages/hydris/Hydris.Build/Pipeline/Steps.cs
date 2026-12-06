using System.Collections.Concurrent;
using Hydris.QuickJs;

namespace Hydris.Build.Pipeline;

internal sealed class DiscoverViewsStep : IBuildStep {
    public string Name => "views";

    public ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var options = context.Options;
        context.Views = ViewDiscovery.Scan(options.Root, options.ViewsRoot);
        if (context.Views.Count == 0) {
            Brand.Info($"no Reply.View(\"...\") references found under {options.Root}");
            context.Finish();
            return ValueTask.CompletedTask;
        }
        foreach (var view in context.Views.Where(view => !view.Exists))
            context.Fail($"missing view source: {view.Source}");

        var documents = ViewDiscovery.ScanDefaultDocuments(options.Root, options.ViewsRoot);
        if (documents.Count > 1)
            context.Fail($"DefaultDocument is set more than once: {string.Join(", ", documents.Select(d => d.Key))}");
        foreach (var document in documents.Where(document => !document.Exists))
            context.Fail($"missing default document source: {document.Source}");
        context.Document = documents.Count == 1 ? documents[0] : null;
        return ValueTask.CompletedTask;
    }
}

internal sealed class EmitContractsStep : IBuildStep {
    public string Name => "contracts";

    public ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        ContractEmit.Run(context.Options.Root, context.Options.ViewsRoot);
        return ValueTask.CompletedTask;
    }
}

internal sealed class ToolchainStep : IBuildStep {
    public string Name => "toolchain";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var root = context.Options.Root;
        context.Compiler = Toolchain.FindCompiler(root, Environment.GetEnvironmentVariable("ELEMIX_COMPILER"))
            ?? throw new BuildFailedException(
                "elemix-compiler not found (build packages/compiler, or install @neuralfog/elemix-compiler-<platform>)");
        if (!await CompilerClient.SupportsBatchAsync(context.Compiler, root, cancellationToken))
            throw new BuildFailedException(
                $"elemix-compiler at {context.Compiler} is too old for this build; update @neuralfog/elemix to the version matching Hydris.Build");
        context.Reset = Toolchain.FindReset(root);
    }
}

internal sealed class PrepareStep : IBuildStep {
    public string Name => "prepare";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var root = context.Options.Root;
        Remove(Path.Combine(root, "ssr"));
        Remove(Path.Combine(root, "public", "_elemix"));
        Remove(context.Temp);
        Directory.CreateDirectory(context.Temp);
        await File.WriteAllTextAsync(Path.Combine(context.Temp, "bundle.ts"), BunClient.Template, cancellationToken);
    }

    private static void Remove(string dir) {
        if (Directory.Exists(dir))
            Directory.Delete(dir, recursive: true);
    }
}

internal sealed class CompileStep : IBuildStep {
    private static readonly HashSet<string> Skipped = new(StringComparer.Ordinal) {
        "node_modules", "bin", "obj", ".git", "public", "ssr", "dist", "target", ".hydris-build", "test-results", "playwright-report",
    };

    public string Name => "compile";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var files = Sources(context).Select(path => new CompileFile(path)).ToList();
        var minify = context.Options.Minify;
        var ssr = CompilerClient.BatchAsync(context, new CompileJob("ssr", minify, [], files), cancellationToken);
        var hydrate = CompilerClient.BatchAsync(context, new CompileJob("hydrate", minify, [], files), cancellationToken);
        foreach (var module in await ssr)
            context.Ssr[module.Path] = module;
        foreach (var module in await hydrate)
            context.Hydrate[module.Path] = module;
    }

    internal static IEnumerable<string> Sources(BuildContext context) {
        var roots = new List<string> { context.Options.ViewsRoot };
        if (Toolchain.ElemixPackage(context.Options.Root) is { } elemix)
            roots.Add(elemix);
        return roots
            .SelectMany(Walk)
            .Select(Path.GetFullPath)
            .Distinct(StringComparer.Ordinal)
            .Order(StringComparer.Ordinal);
    }

    private static IEnumerable<string> Walk(string dir) {
        if (!Directory.Exists(dir))
            yield break;
        foreach (var file in Directory.EnumerateFiles(dir, "*.ts")) {
            if (!file.EndsWith(".d.ts", StringComparison.Ordinal))
                yield return file;
        }
        foreach (var child in Directory.EnumerateDirectories(dir)) {
            if (Skipped.Contains(Path.GetFileName(child)))
                continue;
            foreach (var file in Walk(child))
                yield return file;
        }
    }
}

internal sealed class OptimiseStep : IBuildStep {
    public string Name => "optimise";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var registry = context.Ssr.Values.SelectMany(module => module.Meta).ToList();
        var files = context.Ssr.Values
            .Where(module => module.Compiled)
            .OrderBy(module => module.Path, StringComparer.Ordinal)
            .Select(module => new CompileFile(module.Path, module.Code))
            .ToList();
        var optimised = await CompilerClient.BatchAsync(
            context, new CompileJob("optimise", context.Options.Minify, registry, files), cancellationToken);

        foreach (var module in optimised) {
            context.Ssr[module.Path] = context.Ssr[module.Path] with { Code = module.Code };
            if (module.Inlined > 0)
                context.Inlined[module.Path] = 0;
        }
    }
}

internal sealed class EntriesStep : IBuildStep {
    public string Name => "entries";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var job = new EntryJob(
            [.. context.Views.Select(ToEntry)],
            context.Document is { } document ? ToEntry(document) : null,
            context.Reset);
        var generated = await CompilerClient.EntriesAsync(context, job, cancellationToken);

        var prepared = new List<PreparedEntry>(generated.Count);
        foreach (var entry in generated) {
            var name = SafeName(entry.Key);
            var ssrPath = Path.Combine(context.Temp, $"{name}.entry.ts");
            var clientPath = Path.Combine(context.Temp, $"{name}.client.ts");
            await File.WriteAllTextAsync(ssrPath, entry.Ssr, cancellationToken);
            await File.WriteAllTextAsync(clientPath, entry.Client, cancellationToken);
            context.Ssr[ssrPath] = new CompiledModule(ssrPath, entry.Ssr, false, [], 0);
            context.Hydrate[clientPath] = new CompiledModule(clientPath, entry.Client, false, [], 0);
            prepared.Add(new PreparedEntry(entry.Key, $"{name}.client", ssrPath, clientPath));
        }
        context.Entries = prepared;
    }

    internal static string SafeName(string key) => key.Replace('/', '_').Replace('\\', '_').Replace('@', '_');

    private static EntryView ToEntry(View view) => new(view.Key, view.Source, view.Export);
}

internal sealed class SsrBundleStep : IBuildStep {
    public string Name => "ssr bundles";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var modules = context.Ssr.ToDictionary(pair => pair.Key, pair => pair.Value.Code, StringComparer.Ordinal);
        var chunks = context.Entries.Chunk(Math.Max(1, (context.Entries.Count + context.Options.Jobs - 1) / context.Options.Jobs));
        var failed = new ConcurrentQueue<string>();

        await context.ForEachAsync(chunks, async (chunk, token) => {
            var builds = chunk
                .Select(entry => new BunBuild([entry.SsrPath], "iife", MinifySyntax: true))
                .ToList();
            var results = await BunClient.BundleAsync(
                context, new BunJob(context.Compiler, "ssr", context.Options.Minify, modules, builds), token);
            for (var i = 0; i < chunk.Length; i++) {
                var entry = chunk[i];
                var result = results[i];
                if (!result.Success || result.Outputs.Count == 0 || result.Outputs[0].Text is not { } code) {
                    failed.Enqueue($"ssr {entry.Key} failed{Logs(result)}");
                    continue;
                }
                foreach (var path in result.Loaded ?? [])
                    context.Bundled[Path.GetFullPath(path)] = 0;
                var output = Path.Combine(context.Options.Root, "ssr", $"{entry.Key}.js");
                Directory.CreateDirectory(Path.GetDirectoryName(output)!);
                await File.WriteAllTextAsync(output, code, token);
                context.SsrBundles.Add(output);
            }
        }, cancellationToken);

        foreach (var message in failed)
            context.Fail(message);
    }

    internal static string Logs(BunResult result) =>
        result.Logs.Count == 0 ? string.Empty : $"\n{string.Join('\n', result.Logs)}";
}

internal sealed class ClientBundleStep : IBuildStep {
    public string Name => "client bundles";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var clientDir = Path.Combine(context.Options.Root, "public", "_elemix");
        Directory.CreateDirectory(clientDir);
        var modules = context.Hydrate.ToDictionary(pair => pair.Key, pair => pair.Value.Code, StringComparer.Ordinal);
        var build = new BunBuild(
            [.. context.Entries.Select(entry => entry.ClientPath)],
            "esm",
            clientDir,
            Splitting: true,
            Minify: context.Options.Minify,
            Hashed: true);
        var results = await BunClient.BundleAsync(
            context, new BunJob(context.Compiler, "hydrate", context.Options.Minify, modules, [build]), cancellationToken);
        var result = results[0];
        if (!result.Success)
            throw new BuildFailedException($"client build failed{SsrBundleStep.Logs(result)}");

        var manifest = new SortedDictionary<string, string>(StringComparer.Ordinal);
        var lines = new List<string>();
        var entries = result.Outputs.Where(output => output.Kind == "entry-point" && output.Path is not null).ToList();
        foreach (var entry in context.Entries) {
            var output = entries.FirstOrDefault(o => Path.GetFileName(o.Path!).StartsWith($"{entry.Name}-", StringComparison.Ordinal));
            if (output?.Path is null) {
                context.Fail($"client {entry.Key}: no entry output");
                continue;
            }
            manifest[entry.Key] = Path.GetFileName(output.Path);
            lines.Add(Path.GetFileName(output.Path));
        }
        lines.AddRange(result.Outputs.Where(o => o.Kind == "chunk" && o.Path is not null).Select(o => Path.GetFileName(o.Path!)));

        await File.WriteAllTextAsync(
            Path.Combine(clientDir, "manifest.json"),
            ManifestJson.Write(manifest),
            cancellationToken);
        context.HydrationBundles = lines.Count;
        Brand.Blank();
        foreach (var line in lines)
            Brand.Hydration($"public/_elemix/{line}");
    }
}

internal sealed class BytecodeStep : IBuildStep {
    public string Name => "bytecode";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var written = new ConcurrentBag<(string Path, long Size)>();
        await context.ForEachAsync(context.SsrBundles, async (js, token) => {
            var code = BytecodeCompiler.Compile(await File.ReadAllTextAsync(js, token));
            var ebc = Path.ChangeExtension(js, ".ebc");
            await File.WriteAllBytesAsync(ebc, code, token);
            File.Delete(js);
            written.Add((ebc, code.Length));
        }, cancellationToken);

        context.BytecodeFiles = written.Count;
        if (written.IsEmpty)
            return;
        Brand.Blank();
        foreach (var (path, size) in written.OrderBy(w => w.Path, StringComparer.Ordinal))
            Brand.Bytecode(Relative(context, path), size);
    }

    internal static string Relative(BuildContext context, string path) =>
        Path.GetRelativePath(context.Options.Root, path).Replace('\\', '/');
}

internal sealed class CompressStep : IBuildStep {
    public string Name => "compress";

    public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        var clientDir = Path.Combine(context.Options.Root, "public", "_elemix");
        if (!Directory.Exists(clientDir))
            return;
        var assets = Directory.GetFiles(clientDir, "*.js", SearchOption.AllDirectories);
        var results = new ConcurrentBag<(string Path, CompressResult Result)>();
        await context.ForEachAsync(assets, (asset, _) => {
            results.Add((asset, AssetCompressor.Compress(asset)));
            return ValueTask.CompletedTask;
        }, cancellationToken);

        if (results.IsEmpty)
            return;
        Brand.Blank();
        foreach (var (path, result) in results.OrderBy(r => r.Path, StringComparer.Ordinal)) {
            context.CompressedFrom += result.Raw;
            context.CompressedTo += result.Brotli;
            Brand.Compress(BytecodeStep.Relative(context, path), result.Raw, result.Brotli);
        }
    }
}

internal sealed class CleanupStep : IBuildStep {
    public string Name => "cleanup";

    public ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
        if (Directory.Exists(context.Temp))
            Directory.Delete(context.Temp, recursive: true);
        return ValueTask.CompletedTask;
    }
}

internal static class BuildStages {
    public static IReadOnlyList<BuildStage> For(BuildOptions options) {
        List<BuildStage> stages = [
            new("discover", [new EmitContractsStep(), new DiscoverViewsStep()]),
            new("prepare", [new ToolchainStep(), new PrepareStep()]),
            new("compile", [new CompileStep()]),
        ];
        if (options.Optimise)
            stages.Add(new("optimise", [new OptimiseStep()]));
        stages.Add(new("entries", [new EntriesStep()]));
        stages.Add(new("bundle", [new SsrBundleStep(), new ClientBundleStep()]));
        stages.Add(new("finish", [new BytecodeStep(), new CompressStep()]));
        stages.Add(new("cleanup", [new CleanupStep()]));
        return stages;
    }
}
