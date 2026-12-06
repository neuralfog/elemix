using System.Collections.Concurrent;
using System.Diagnostics;

namespace Hydris.Build.Pipeline;

internal interface IBuildStep {
    string Name { get; }

    ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken);
}

internal sealed record BuildStage(string Name, IReadOnlyList<IBuildStep> Steps);

internal sealed record StepTiming(string Stage, string Step, TimeSpan Elapsed);

internal sealed class BuildFailedException(string message) : Exception(message);

internal sealed class BuildPipeline(IReadOnlyList<BuildStage> stages) {
    public IReadOnlyList<BuildStage> Stages { get; } = stages;

    public async Task<bool> RunAsync(BuildContext context, CancellationToken cancellationToken) {
        using var failure = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        foreach (var stage in Stages) {
            var started = Stopwatch.StartNew();
            await Task.WhenAll(stage.Steps.Select(step => RunStepAsync(stage, step, context, failure)));
            context.Timings.Enqueue(new StepTiming(stage.Name, stage.Name, started.Elapsed));
            if (context.Failed || cancellationToken.IsCancellationRequested)
                return false;
            if (context.Finished)
                return true;
        }
        return true;
    }

    private static async Task RunStepAsync(BuildStage stage, IBuildStep step, BuildContext context, CancellationTokenSource failure) {
        var started = Stopwatch.StartNew();
        try {
            await step.RunAsync(context, failure.Token);
        } catch (OperationCanceledException) when (failure.IsCancellationRequested) {
            return;
        } catch (Exception e) {
            context.Fail(e is BuildFailedException ? e.Message : $"{step.Name}: {e.Message}");
        } finally {
            context.Timings.Enqueue(new StepTiming(stage.Name, step.Name, started.Elapsed));
        }

        if (context.Failed)
            await failure.CancelAsync();
    }
}

internal sealed class BuildContext(BuildOptions options) {
    private int Failures;
    private int Done;

    public BuildOptions Options { get; } = options;

    public string Temp => Path.Combine(Options.Root, ".hydris-build");

    public IReadOnlyList<View> Views { get; set; } = [];

    public View? Document { get; set; }

    public string Compiler { get; set; } = string.Empty;

    public string Bun { get; set; } = "bun";

    public string? Reset { get; set; }

    public ConcurrentDictionary<string, CompiledModule> Ssr { get; } = new(StringComparer.Ordinal);

    public ConcurrentDictionary<string, CompiledModule> Hydrate { get; } = new(StringComparer.Ordinal);

    public IReadOnlyList<PreparedEntry> Entries { get; set; } = [];

    public ConcurrentBag<string> SsrBundles { get; } = [];

    public ConcurrentQueue<string> Errors { get; } = new();

    public ConcurrentQueue<StepTiming> Timings { get; } = new();

    public ConcurrentDictionary<string, byte> Inlined { get; } = new(StringComparer.Ordinal);

    public ConcurrentDictionary<string, byte> Bundled { get; } = new(StringComparer.Ordinal);

    public int Optimised => Inlined.Keys.Count(Bundled.ContainsKey);

    public int HydrationBundles { get; set; }

    public int BytecodeFiles { get; set; }

    public long CompressedFrom { get; set; }

    public long CompressedTo { get; set; }

    public bool Failed => Volatile.Read(ref Failures) > 0;

    public bool Finished => Volatile.Read(ref Done) > 0;

    public void Finish() => Interlocked.Exchange(ref Done, 1);

    public void Fail(string message) {
        Errors.Enqueue(message);
        Interlocked.Increment(ref Failures);
    }

    public Task ForEachAsync<T>(IEnumerable<T> items, Func<T, CancellationToken, ValueTask> body, CancellationToken cancellationToken) =>
        Parallel.ForEachAsync(
            items,
            new ParallelOptions { MaxDegreeOfParallelism = Options.Jobs, CancellationToken = cancellationToken },
            body);
}

internal sealed record BuildOptions(string Root, string ViewsRoot, bool Optimise, bool Minify, int Jobs);

internal sealed record PreparedEntry(string Key, string Name, string SsrPath, string ClientPath);
