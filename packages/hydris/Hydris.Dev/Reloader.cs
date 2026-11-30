using System.Diagnostics;
using System.Globalization;
using System.Text;
using Hydris.Http;

namespace Hydris.Dev;

internal sealed class Reloader(string project, string output) {
    private static readonly TimeSpan PollTimeout = TimeSpan.FromSeconds(25);
    private static readonly TimeSpan Settle = TimeSpan.FromMilliseconds(100);

    private readonly string Instance = Guid.NewGuid().ToString("N");
    private readonly Lock Gate = new();
    private readonly List<FileSystemWatcher> Watchers = [];
    private TaskCompletionSource Changed = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private Timer? Debounce;
    private bool Building;
    private bool Dirty;
    private int Version;

    internal void Start() {
        var watch = Environment.GetEnvironmentVariable("HYDRIS_DEV_WATCH") ?? "Views";
        Debounce = new Timer(_ => Build(), null, Timeout.Infinite, Timeout.Infinite);
        foreach (var dir in watch.Split(' ', StringSplitOptions.RemoveEmptyEntries)) {
            var path = Path.Combine(project, dir);
            if (!Directory.Exists(path))
                continue;
            var watcher = new FileSystemWatcher(path) {
                IncludeSubdirectories = true,
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.DirectoryName,
            };
            watcher.Changed += (_, _) => Touch();
            watcher.Created += (_, _) => Touch();
            watcher.Deleted += (_, _) => Touch();
            watcher.Renamed += (_, _) => Touch();
            watcher.EnableRaisingEvents = true;
            Watchers.Add(watcher);
        }
    }

    internal async Task<Reply> Poll(Request request) {
        var since = int.TryParse(request.QueryValue("v"), NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed) ? parsed : -1;
        Task changed;
        lock (Gate) {
            if (since != Version || request.QueryValue("id") != Instance)
                return State();
            changed = Changed.Task;
        }
        try {
            await changed.WaitAsync(PollTimeout, request.Aborted);
        } catch (TimeoutException) {
            return State();
        } catch (OperationCanceledException) {
            return State();
        }
        return State();
    }

    internal byte[] Inject(byte[] html) => LiveReload.Inject(html, Instance, Volatile.Read(ref Version));

    private Reply State() =>
        Reply.Json(Encoding.UTF8.GetBytes($"{{\"id\":\"{Instance}\",\"v\":{Volatile.Read(ref Version)}}}"))
            .Header("Cache-Control", "no-store");

    private void Touch() => Debounce?.Change(Settle, Timeout.InfiniteTimeSpan);

    private void Build() {
        lock (Gate) {
            if (Building) {
                Dirty = true;
                return;
            }
            Building = true;
        }

        while (true) {
            if (RunBuild())
                Swap();
            lock (Gate) {
                if (!Dirty) {
                    Building = false;
                    return;
                }
                Dirty = false;
            }
        }
    }

    private bool RunBuild() {
        var command = Environment.GetEnvironmentVariable("HYDRIS_DEV_BUILD") ?? "dotnet hydris-build .";
        var start = new ProcessStartInfo("/bin/sh") {
            WorkingDirectory = project,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        start.ArgumentList.Add("-c");
        start.ArgumentList.Add(command);
        var timer = Stopwatch.StartNew();
        using var process = Process.Start(start);
        if (process is null)
            return false;
        var log = new StringBuilder();
        void Collect(object sender, DataReceivedEventArgs e) {
            if (e.Data is null)
                return;
            lock (log)
                log.AppendLine(e.Data);
        }
        process.OutputDataReceived += Collect;
        process.ErrorDataReceived += Collect;
        process.BeginOutputReadLine();
        process.BeginErrorReadLine();
        process.WaitForExit();
        if (process.ExitCode == 0) {
            Console.WriteLine($"  hydris dev: rebuilt in {timer.ElapsedMilliseconds} ms, reloading");
            return true;
        }
        Console.Error.WriteLine($"  hydris dev: build failed, keeping the current views (exit {process.ExitCode})\n{log}");
        return false;
    }

    private void Swap() {
        try {
            Mirror(Path.Combine(project, "ssr"), Path.Combine(output, "ssr"));
            Mirror(Path.Combine(project, "public"), Path.Combine(output, "public"));
        } catch (IOException e) {
            Console.Error.WriteLine($"  hydris dev: could not copy the build output: {e.Message}");
            return;
        }
        Views.Reload();
        Views.UseManifest(ElemixManifest.Load(Path.Combine(output, "public", "_elemix", "manifest.json")));
        ViewCache.Instance.Clear();
        lock (Gate) {
            Version++;
            var previous = Changed;
            Changed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            previous.TrySetResult();
        }
    }

    private static void Mirror(string source, string target) {
        if (!Directory.Exists(source))
            return;
        Directory.CreateDirectory(target);
        var keep = new HashSet<string>(StringComparer.Ordinal);
        foreach (var file in Directory.EnumerateFiles(source, "*", SearchOption.AllDirectories)) {
            var relative = Path.GetRelativePath(source, file);
            keep.Add(relative);
            var from = new FileInfo(file);
            var to = new FileInfo(Path.Combine(target, relative));
            if (to.Exists && to.Length == from.Length && to.LastWriteTimeUtc >= from.LastWriteTimeUtc)
                continue;
            to.Directory?.Create();
            var staging = to.FullName + ".hydris-dev";
            from.CopyTo(staging, overwrite: true);
            File.Move(staging, to.FullName, overwrite: true);
        }
        foreach (var file in Directory.EnumerateFiles(target, "*", SearchOption.AllDirectories)) {
            if (!keep.Contains(Path.GetRelativePath(target, file)))
                File.Delete(file);
        }
    }
}
