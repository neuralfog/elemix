using System.Diagnostics;
using System.Runtime.InteropServices;
using Hydris.Container;
using Hydris.Core;
using Hydris.Error;
using Hydris.Http;
using Hydris.Middleware;
using Hydris.Renderer;
using Hydris.Routing;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.AspNetCore.Server.Kestrel.Transport.Sockets;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using HLog = Hydris.Logging;

namespace Hydris;

public sealed class App {
    public Router Routes { get; } = new();
    public DiContainer Container { get; } = new();
    private bool TrustProxyEnabled;

    private readonly List<Type> Middlewares = [];
    private IErrorRenderer Errors = new DefaultErrorRenderer();
    private long MaxBody = Request.DefaultMaxBodyBytes;

    public App() {
        new CoreServiceProvider().Register(Container);
        Bootstrap.ApplyServices(Container);
        Bootstrap.ApplyRoutes(Routes);

        var elemix = new AssetConfig("public/_elemix", new AssetOptions { Immutable = true });
        Routes.Get<Request>("/_elemix/*", request => AssetHandler.ServeElemix(request, elemix));
    }

    public App DefaultDocument(string view) {
        ArgumentException.ThrowIfNullOrEmpty(view);
        return this;
    }

    public App Middleware<T>() where T : IMiddleware {
        Middlewares.Add(typeof(T));
        return this;
    }

    public App TrustProxy(bool trust = true) {
        TrustProxyEnabled = trust;
        return this;
    }

    public App Compression(CompressionOptions? options = null) {
        Compressor.Configure(options ?? new CompressionOptions());
        return this;
    }

    public App EnableCsrf(CsrfOptions? options = null) {
        var config = options ?? new CsrfOptions();
        Csrf.Configure(config.Secure, config.CookieName, config.HeaderName, config.FieldName);
        Csrf.Enable();
        return this;
    }

    public App EnableCsp(CspOptions? options = null) {
        var config = options ?? new CspOptions();
        if (!string.IsNullOrEmpty(config.EnvFile))
            Env.Load(config.EnvFile);

        Csp.Configure(Container.Get<CspPolicy>(), config.ReportOnly ?? Container.Get<CspConfig>().ReportOnly);
        Csp.Enable();
        return this;
    }

    public App EnableSecurityHeaders(SecurityHeadersOptions? options = null) {
        var config = options ?? new SecurityHeadersOptions();
        if (!string.IsNullOrEmpty(config.EnvFile))
            Env.Load(config.EnvFile);

        SecurityHeaderGate.Configure(Container.Get<SecurityHeaders>());
        SecurityHeaderGate.Enable();
        return this;
    }

    public App Logger(HLog.ILoggerDriver? driver = null, HLog.LogLevel minimum = HLog.LogLevel.Info) {
        Container.Singleton(_ => new HLog.Logger(driver ?? new HLog.ConsoleLoggerDriver(), minimum));
        return this;
    }

    public App Assets(string prefix, string dir, AssetOptions? options = null) {
        ArgumentException.ThrowIfNullOrEmpty(prefix);
        ArgumentException.ThrowIfNullOrEmpty(dir);

        var config = new AssetConfig(dir, options ?? new AssetOptions());
        var trimmed = prefix.Trim('/');
        var route = trimmed.Length == 0 ? "/*" : $"/{trimmed}/*";
        Routes.Get<Request>(route, request => AssetHandler.Serve(request, config));
        return this;
    }

    public App RenderErrors(IErrorRenderer renderer) {
        ArgumentNullException.ThrowIfNull(renderer);
        Errors = renderer;
        return this;
    }

    public App MaxBodySize(long bytes) {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(bytes);
        MaxBody = bytes;
        return this;
    }

    public Task Serve(int port = 5000) {
        var host = Environment.GetEnvironmentVariable("HYDRIS_HOST");
        return Serve(new ServerConfig {
            Host = string.IsNullOrEmpty(host) ? "127.0.0.1" : host,
            Port = port,
        });
    }

    public async Task Serve(ServerConfig config) {
        ArgumentNullException.ThrowIfNull(config);

        var stopwatch = Stopwatch.StartNew();

        Container.Start();
        var log = Container.Get<HLog.Logger>();

        using var loggerFactory = LoggerFactory.Create(builder =>
            builder.AddProvider(new HLog.MicrosoftLoggerBridge(log)).SetMinimumLevel(LogLevel.Warning));

        if (Container.Has<IRenderer>())
            Views.UseRenderer(Container.Get<IRenderer>());
        Views.UseManifest(Container.Get<ElemixManifest>());
        Compressor.Lock();

        var maxBody = config.MaxRequestBodyBytes ?? MaxBody;
        var kestrel = new KestrelServerOptions();
        ServerConfigMapper.Configure(kestrel, config, MaxBody, loggerFactory);

        var transport = new SocketTransportFactory(
            Options.Create(new SocketTransportOptions()),
            loggerFactory);

        using var server = new KestrelServer(Options.Create(kestrel), transport, loggerFactory);

        using var stopping = new CancellationTokenSource();
        await server.StartAsync(new Dispatcher(Routes, Container, TrustProxyEnabled, Middlewares, Errors, maxBody, stopping.Token), CancellationToken.None);

        var version = typeof(App).Assembly.GetName().Version?.ToString(3) ?? string.Empty;
        var development = Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT") != "Production";
        var scheme = config.Tls is null ? "http" : "https";
        log.Ready(new HLog.ServerReady(version, scheme, config.Host, config.Port, stopwatch.ElapsedMilliseconds, development));

        var shutdown = new TaskCompletionSource();
        using var sigint = PosixSignalRegistration.Create(PosixSignal.SIGINT, Stop);
        using var sigterm = PosixSignalRegistration.Create(PosixSignal.SIGTERM, Stop);

        await shutdown.Task;

        await stopping.CancelAsync();
        await server.StopAsync(CancellationToken.None);
        await Container.DisposeAsync();

        void Stop(PosixSignalContext context) {
            context.Cancel = true;
            shutdown.TrySetResult();
        }
    }
}
