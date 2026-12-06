using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using Hydris.Cli.Builtins;
using Hydris.Cli.Exec;

namespace Hydris.Cli.Tests;

public sealed class KillCommandTests : IDisposable {
    private readonly DirectoryInfo Store = Directory.CreateTempSubdirectory("hcli-kill");
    private readonly List<Process> Spawned = [];

    public void Dispose() {
        foreach (var process in Spawned) {
            if (!process.HasExited)
                process.Kill(entireProcessTree: true);
            process.Dispose();
        }
        Store.Delete(true);
    }

    private ProcessRegistry Registry(string root = "/projects/app") => new(root, Store.FullName);

    private Process Spawn(string script) {
        var info = new ProcessStartInfo("sh", ["-c", script]) { RedirectStandardOutput = true };
        var process = Process.Start(info) ?? throw new InvalidOperationException("sh did not start");
        Spawned.Add(process);
        return process;
    }

    private static bool Gone(int pid) {
        var deadline = Environment.TickCount64 + 5_000;
        while (Environment.TickCount64 < deadline) {
            try {
                using var process = Process.GetProcessById(pid);
                if (process.HasExited)
                    return true;
            } catch (ArgumentException) {
                return true;
            }
            Thread.Sleep(50);
        }
        return false;
    }

    [Fact]
    public void RegisteredProcessIsLiveUntilItsLeaseEnds() {
        var registry = Registry();
        using (registry.Register(Environment.ProcessId))
            Assert.Equal([Environment.ProcessId], registry.Live());

        Assert.Empty(registry.Live());
    }

    [Fact]
    public void EachProjectHasItsOwnRegistry() {
        using var lease = Registry("/projects/one").Register(Environment.ProcessId);

        Assert.Single(Registry("/projects/one").Live());
        Assert.Empty(Registry("/projects/two").Live());
    }

    [Fact]
    public void ExitedProcessesAreDroppedFromTheRegistry() {
        var registry = Registry();
        var process = Spawn("sleep 30");
        registry.Register(process.Id);
        process.Kill(entireProcessTree: true);
        process.WaitForExit();

        Assert.Empty(registry.Live());
    }

    [Fact]
    public void AReusedPidIsNotMistakenForTheRegisteredProcess() {
        var registry = Registry();
        var dir = Path.Combine(Store.FullName, ProcessRegistry.Key("/projects/app"));
        Directory.CreateDirectory(dir);
        File.WriteAllText(Path.Combine(dir, Environment.ProcessId.ToString()), "1");

        Assert.Empty(registry.Live());
        Assert.Empty(Directory.EnumerateFiles(dir));
    }

    [Theory]
    [InlineData(-5_000_000, true)]
    [InlineData(5_000_000, true)]
    [InlineData(20_000_000, false)]
    public void StartTimesReadByAnotherProcessMayDriftSlightly(long drift, bool live) {
        var registry = Registry();
        var dir = Path.Combine(Store.FullName, ProcessRegistry.Key("/projects/app"));
        Directory.CreateDirectory(dir);
        using var self = Process.GetCurrentProcess();
        var recorded = self.StartTime.ToUniversalTime().Ticks + drift;
        File.WriteAllText(Path.Combine(dir, Environment.ProcessId.ToString()), recorded.ToString());

        Assert.Equal(live, registry.Live().Contains(Environment.ProcessId));
    }

    [Fact]
    public void KillStopsTheRegisteredProcessAndItsChildren() {
        var registry = Registry();
        var parent = Spawn("sleep 30 & echo $!; wait");
        var child = int.Parse(parent.StandardOutput.ReadLine() ?? "0");
        registry.Register(parent.Id);

        Assert.Equal([parent.Id], registry.Kill(Environment.ProcessId));
        Assert.True(parent.WaitForExit(TimeSpan.FromSeconds(5)));
        Assert.True(Gone(child));
        Assert.Empty(registry.Live());
    }

    [Fact]
    public void KillLeavesTheCallingProcessAlone() {
        var registry = Registry();
        using var lease = registry.Register(Environment.ProcessId);

        Assert.Empty(registry.Kill(Environment.ProcessId));
        Assert.Equal([Environment.ProcessId], registry.Live());
    }

    [Fact]
    public void PortInUseFollowsTheListener() {
        var listener = new TcpListener(IPAddress.Any, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;

        Assert.True(KillCommand.PortInUse(port));
        listener.Stop();
        Assert.False(KillCommand.PortInUse(port));
    }

    [Fact]
    public void KillFailsWhenAnotherProcessHoldsThePort() {
        var listener = new TcpListener(IPAddress.Any, 0);
        listener.Start();
        try {
            var port = ((IPEndPoint)listener.LocalEndpoint).Port.ToString();
            Assert.Equal(1, KillCommand.Run([port], Registry(), new Dictionary<string, string>()));
        } finally {
            listener.Stop();
        }
    }

    [Fact]
    public void KillReadsThePortFromTheEnvironment() {
        var listener = new TcpListener(IPAddress.Any, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port.ToString();
        listener.Stop();

        Assert.Equal(0, KillCommand.Run([], Registry(), new Dictionary<string, string> { ["PORT"] = port }));
    }

    [Fact]
    public void KillRejectsSomethingThatIsNotAPort() {
        Assert.Equal(1, KillCommand.Run(["nope"], Registry(), new Dictionary<string, string>()));
        Assert.Equal(1, KillCommand.Run(["70000"], Registry(), new Dictionary<string, string>()));
        Assert.Equal(1, KillCommand.Run(["1", "2"], Registry(), new Dictionary<string, string>()));
    }

    [Fact]
    public void KillIsListedAndRunsAsABuiltin() {
        Assert.Contains(BuiltinCatalog.All, b => b.Usage.StartsWith("kill", StringComparison.Ordinal));
        Assert.False(Dispatcher.ShouldRunTask("kill", 0, false));
        Assert.True(Dispatcher.ShouldRunTask("kill", 0, true));
        Assert.False(Dispatcher.ShouldRunTask("kill", 1, true));
    }
}
