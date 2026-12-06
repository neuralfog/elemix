using System.Globalization;
using System.Net;
using System.Net.Sockets;
using Hydris.Cli.Exec;

namespace Hydris.Cli;

public static class KillCommand {
    private static readonly TimeSpan PortWait = TimeSpan.FromSeconds(3);

    public static int Run(string[] args, ProcessRegistry registry, IReadOnlyDictionary<string, string> env) {
        if (args.Length > 1) {
            Brand.Error("usage: hydris kill [port]");
            return 1;
        }

        var raw = args.Length == 1 ? args[0] : env.GetValueOrDefault("PORT");
        int? port = null;
        if (raw is not null) {
            if (!int.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out var parsed) || parsed is < 1 or > 65535) {
                Brand.Error($"kill: '{raw}' is not a port");
                return 1;
            }
            port = parsed;
        }

        var stopped = registry.Kill(Environment.ProcessId);
        Brand.Info(stopped.Count == 0 ? "nothing running" : $"stopped {string.Join(' ', stopped)}");

        if (port is not int value)
            return 0;
        if (WaitForFree(value, PortWait)) {
            Brand.Info($"port {value} is free");
            return 0;
        }
        Brand.Error($"port {value} is still in use by a process hydris did not start");
        return 1;
    }

    public static bool PortInUse(int port) {
        ArgumentOutOfRangeException.ThrowIfLessThan(port, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(port, 65535);
        try {
            var listener = new TcpListener(IPAddress.Any, port);
            listener.Start();
            listener.Stop();
            return false;
        } catch (SocketException) {
            return true;
        }
    }

    private static bool WaitForFree(int port, TimeSpan timeout) {
        var deadline = Environment.TickCount64 + (long)timeout.TotalMilliseconds;
        while (PortInUse(port)) {
            if (Environment.TickCount64 >= deadline)
                return false;
            Thread.Sleep(100);
        }
        return true;
    }
}
