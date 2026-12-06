using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Hydris.Cli.Exec;

public sealed class ProcessRegistry {
    private static readonly TimeSpan ExitWait = TimeSpan.FromSeconds(5);
    private static readonly long StartTolerance = TimeSpan.TicksPerSecond;

    private readonly string Dir;

    public ProcessRegistry(string root, string store) {
        ArgumentException.ThrowIfNullOrEmpty(root);
        ArgumentException.ThrowIfNullOrEmpty(store);
        Dir = Path.Combine(store, Key(root));
    }

    public static ProcessRegistry ForProject(string root) =>
        new(root, Path.Combine(Path.GetTempPath(), "hydris", "processes"));

    public static string Key(string root) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Path.GetFullPath(root))))[..16];

    public IDisposable Register(int pid) {
        var started = StartTicks(pid) ?? throw new ArgumentException($"process {pid} is not running", nameof(pid));
        var path = Path.Combine(Dir, pid.ToString(CultureInfo.InvariantCulture));
        try {
            Directory.CreateDirectory(Dir);
            File.WriteAllText(path, started.ToString(CultureInfo.InvariantCulture));
        } catch (Exception e) when (e is IOException or UnauthorizedAccessException) {
            return NoLease.Instance;
        }
        return new Lease(path);
    }

    public IReadOnlyList<int> Live() {
        if (!Directory.Exists(Dir))
            return [];

        var live = new List<int>();
        foreach (var path in Directory.EnumerateFiles(Dir)) {
            if (IsLive(path, out var pid))
                live.Add(pid);
            else
                Forget(path);
        }
        live.Sort();
        return live;
    }

    public IReadOnlyList<int> Kill(int self) {
        var stopped = new List<int>();
        foreach (var pid in Live()) {
            if (pid == self)
                continue;
            if (Stop(pid))
                stopped.Add(pid);
            Forget(Path.Combine(Dir, pid.ToString(CultureInfo.InvariantCulture)));
        }
        return stopped;
    }

    private static bool IsLive(string path, out int pid) {
        pid = 0;
        if (!int.TryParse(Path.GetFileName(path), NumberStyles.None, CultureInfo.InvariantCulture, out pid))
            return false;
        if (!long.TryParse(ReadOrEmpty(path), NumberStyles.None, CultureInfo.InvariantCulture, out var recorded))
            return false;
        return StartTicks(pid) is long started && Math.Abs(started - recorded) < StartTolerance;
    }

    private static bool Stop(int pid) {
        try {
            using var process = Process.GetProcessById(pid);
            process.Kill(entireProcessTree: true);
            process.WaitForExit(ExitWait);
            return true;
        } catch (Exception e) when (e is ArgumentException or InvalidOperationException or Win32Exception) {
            return false;
        }
    }

    private static long? StartTicks(int pid) {
        try {
            using var process = Process.GetProcessById(pid);
            return process.HasExited ? null : process.StartTime.ToUniversalTime().Ticks;
        } catch (Exception e) when (e is ArgumentException or InvalidOperationException or Win32Exception) {
            return null;
        }
    }

    private static string ReadOrEmpty(string path) {
        try {
            return File.ReadAllText(path).Trim();
        } catch (IOException) {
            return string.Empty;
        }
    }

    private static void Forget(string path) {
        try {
            File.Delete(path);
        } catch (IOException) {
            return;
        }
    }

    private sealed class Lease(string path) : IDisposable {
        public void Dispose() => Forget(path);
    }

    private sealed class NoLease : IDisposable {
        public static readonly NoLease Instance = new();

        public void Dispose() {
        }
    }
}
