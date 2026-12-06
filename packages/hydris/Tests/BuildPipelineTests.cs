using System.Collections.Concurrent;
using Hydris.Build.Pipeline;
using Xunit;

namespace Hydris.Tests;

public sealed class BuildPipelineTests {
    private sealed class Probe(string name, ConcurrentQueue<string> log, TaskCompletionSource? gate = null, Action<BuildContext>? action = null) : IBuildStep {
        public string Name => name;

        public async ValueTask RunAsync(BuildContext context, CancellationToken cancellationToken) {
            log.Enqueue($"{name}:start");
            if (gate is not null)
                await gate.Task.WaitAsync(cancellationToken);
            action?.Invoke(context);
            log.Enqueue($"{name}:end");
        }
    }

    private static BuildContext Context() => new(new BuildOptions("/app", "/app", Optimise: false, Minify: false, Jobs: 4));

    [Fact]
    public async Task StepsInAStageRunConcurrentlyAndStagesRunInOrder() {
        var log = new ConcurrentQueue<string>();
        var gate = new TaskCompletionSource();
        var pipeline = new BuildPipeline([
            new("one", [new Probe("a", log, gate), new Probe("b", log, action: _ => gate.SetResult())]),
            new("two", [new Probe("c", log)]),
        ]);

        Assert.True(await pipeline.RunAsync(Context(), CancellationToken.None));
        var order = log.ToList();
        Assert.True(order.IndexOf("b:start") < order.IndexOf("a:end"));
        Assert.True(order.IndexOf("a:end") < order.IndexOf("c:start"));
        Assert.True(order.IndexOf("b:end") < order.IndexOf("c:start"));
    }

    [Fact]
    public async Task AFailingStepCancelsItsSiblingsAndStopsLaterStages() {
        var log = new ConcurrentQueue<string>();
        var context = Context();
        var pipeline = new BuildPipeline([
            new("one", [
                new Probe("slow", log, new TaskCompletionSource()),
                new Probe("broken", log, action: _ => throw new BuildFailedException("compiler hydrate batch failed")),
            ]),
            new("two", [new Probe("after", log)]),
        ]);

        Assert.False(await pipeline.RunAsync(context, CancellationToken.None));
        Assert.Equal(["compiler hydrate batch failed"], context.Errors);
        Assert.DoesNotContain("slow:end", log);
        Assert.DoesNotContain("after:start", log);
    }

    [Fact]
    public async Task UnexpectedExceptionsAreReportedWithTheStepName() {
        var context = Context();
        var pipeline = new BuildPipeline([
            new("one", [new Probe("bytecode", new(), action: _ => throw new InvalidOperationException("bytecode compile failed"))]),
        ]);

        Assert.False(await pipeline.RunAsync(context, CancellationToken.None));
        Assert.Equal(["bytecode: bytecode compile failed"], context.Errors);
    }

    [Fact]
    public async Task FinishingEarlyEndsTheBuildSuccessfully() {
        var log = new ConcurrentQueue<string>();
        var context = Context();
        var pipeline = new BuildPipeline([
            new("one", [new Probe("views", log, action: c => c.Finish())]),
            new("two", [new Probe("after", log)]),
        ]);

        Assert.True(await pipeline.RunAsync(context, CancellationToken.None));
        Assert.True(context.Finished);
        Assert.DoesNotContain("after:start", log);
    }

    [Fact]
    public async Task EveryStepAndStageIsTimed() {
        var context = Context();
        var pipeline = new BuildPipeline([
            new("one", [new Probe("a", new()), new Probe("b", new())]),
        ]);

        await pipeline.RunAsync(context, CancellationToken.None);
        Assert.Equal(["a", "b", "one"], context.Timings.Select(t => t.Step).Order());
    }

    [Fact]
    public void OptimiseIsAStageOnlyWhenAskedFor() {
        var plain = BuildStages.For(new BuildOptions("/app", "/app", Optimise: false, Minify: false, Jobs: 1));
        var optimised = BuildStages.For(new BuildOptions("/app", "/app", Optimise: true, Minify: false, Jobs: 1));

        Assert.Equal(["discover", "prepare", "compile", "entries", "bundle", "finish", "cleanup"], plain.Select(s => s.Name));
        Assert.Equal(["discover", "prepare", "compile", "optimise", "entries", "bundle", "finish", "cleanup"], optimised.Select(s => s.Name));
    }

    [Fact]
    public void OnlyBundledModulesCountAsOptimised() {
        var context = Context();
        context.Inlined["/app/Views/Home.ts"] = 0;
        context.Inlined["/app/Views/Unused.ts"] = 0;
        context.Bundled["/app/Views/Home.ts"] = 0;
        context.Bundled["/app/Views/Plain.ts"] = 0;

        Assert.Equal(1, context.Optimised);
    }

    [Fact]
    public void EntryNamesAreSafeFileNames() =>
        Assert.Equal("Views_Pages_Home", EntriesStep.SafeName("Views/Pages@Home"));

    [Fact]
    public void ResetStylesPreferTheViewsScssFolder() {
        var temp = Directory.CreateTempSubdirectory("hydris-build-reset");
        try {
            File.WriteAllText(Path.Combine(temp.FullName, "reset.css"), "*{margin:0}");
            Assert.Equal(Path.Combine(temp.FullName, "reset.css"), Toolchain.FindReset(temp.FullName));

            Directory.CreateDirectory(Path.Combine(temp.FullName, "Views", "Scss"));
            File.WriteAllText(Path.Combine(temp.FullName, "Views", "Scss", "reset.scss"), "*{margin:0}");
            Assert.Equal(Path.Combine(temp.FullName, "Views", "Scss", "reset.scss"), Toolchain.FindReset(temp.FullName));
        } finally {
            temp.Delete(true);
        }
    }

    [Fact]
    public void NoResetStylesMeansNone() {
        var temp = Directory.CreateTempSubdirectory("hydris-build-reset");
        try {
            Assert.Null(Toolchain.FindReset(temp.FullName));
        } finally {
            temp.Delete(true);
        }
    }

    [Fact]
    public void AConfiguredCompilerWins() =>
        Assert.Equal("/opt/elemix-compiler", Toolchain.FindCompiler("/nowhere", "/opt/elemix-compiler"));

    [Fact]
    public void TheNewestDevCompilerBuildIsUsed() {
        var temp = Directory.CreateTempSubdirectory("hydris-build-compiler");
        try {
            var release = Path.Combine(temp.FullName, "compiler", "target", "release", Toolchain.Binary);
            var debug = Path.Combine(temp.FullName, "compiler", "target", "debug", Toolchain.Binary);
            Directory.CreateDirectory(Path.GetDirectoryName(release)!);
            Directory.CreateDirectory(Path.GetDirectoryName(debug)!);
            File.WriteAllText(release, string.Empty);
            File.WriteAllText(debug, string.Empty);
            File.SetLastWriteTimeUtc(release, DateTime.UtcNow.AddMinutes(-5));
            File.SetLastWriteTimeUtc(debug, DateTime.UtcNow);

            var app = Directory.CreateDirectory(Path.Combine(temp.FullName, "app"));
            Assert.Equal(debug, Toolchain.DevBinary(app.FullName));
        } finally {
            temp.Delete(true);
        }
    }
}
