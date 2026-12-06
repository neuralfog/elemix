using System.Diagnostics;
using Hydris;
using Hydris.Build;
using Hydris.Build.Pipeline;

var positional = args.Where(a => !a.StartsWith('-')).ToArray();
var root = Path.GetFullPath(positional.Length > 0 ? positional[0] : Directory.GetCurrentDirectory());
var viewsRoot = positional.Length > 1 ? Path.GetFullPath(positional[1]) : root;
Env.Load(Path.Combine(root, ".env"));
var options = new BuildOptions(
    root,
    viewsRoot,
    Optimise: args.Contains("-O"),
    Minify: Env.Get("DOTNET_ENVIRONMENT", string.Empty) == "Production",
    Jobs: Jobs(args));

Brand.Banner();
var timer = Stopwatch.StartNew();
var context = new BuildContext(options);
var pipeline = new BuildPipeline(BuildStages.For(options));
var succeeded = await pipeline.RunAsync(context, CancellationToken.None);

foreach (var error in context.Errors)
    Brand.Error(error);
if (!succeeded)
    return 1;
if (context.Finished)
    return 0;

timer.Stop();
Brand.Summary(
    context.Views.Count,
    options.Optimise ? context.Optimised : -1,
    context.HydrationBundles,
    context.BytecodeFiles,
    context.CompressedFrom,
    context.CompressedTo,
    timer.Elapsed);
Brand.Timings(pipeline.Stages.Select(stage => (stage.Name, context.Timings.Where(t => t.Step == stage.Name).Select(t => t.Elapsed).FirstOrDefault())));
Brand.Blank();
return 0;

static int Jobs(string[] args) {
    var at = Array.IndexOf(args, "-j");
    if (at >= 0 && at + 1 < args.Length && int.TryParse(args[at + 1], out var jobs) && jobs > 0)
        return jobs;
    return Environment.ProcessorCount;
}
