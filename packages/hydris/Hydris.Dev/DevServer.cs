using System.Diagnostics;
using System.Reflection;
using Hydris.Http;
using Hydris.Routing;

namespace Hydris.Dev;

public static class DevServer {
    private static int Installed;

    public static void Install() {
        if (Interlocked.Exchange(ref Installed, 1) == 1)
            return;

        if (NativeBinary() || !DebugBuild())
            throw new InvalidOperationException("Hydris.Dev refuses to run outside a Debug build: reference it in Debug builds only");

        var output = AppContext.BaseDirectory;
        var project = ProjectRoot.Find(output);
        if (project is null) {
            Console.Error.WriteLine("hydris dev: no project directory found above the app, hot reload is off");
            return;
        }

        var reloader = new Reloader(project, output);
        Views.Decorate = reloader.Inject;
        Bootstrap.RegisterRoutes(router => {
            router.Map<Request>(Method.Get, LiveReload.ClientPath, [], false, true, static _ => LiveReload.Client());
            router.Map<Request>(Method.Get, LiveReload.PollPath, [], false, true, reloader.Poll);
        });
        reloader.Start();
    }

    private static bool NativeBinary() => string.IsNullOrEmpty(typeof(DevServer).Assembly.Location);

    private static bool DebugBuild() =>
        Assembly.GetEntryAssembly()?.GetCustomAttribute<DebuggableAttribute>() is { IsJITOptimizerDisabled: true };
}
