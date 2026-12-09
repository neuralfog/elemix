using System.Net;
using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Hosting.Internal;
using Microsoft.Extensions.Logging;

namespace Hydris;

internal static class ServerConfigMapper {
    internal static void Configure(KestrelServerOptions kestrel, ServerConfig config, long defaultMaxBody, ILoggerFactory loggerFactory) {
        ArgumentNullException.ThrowIfNull(kestrel);
        ArgumentNullException.ThrowIfNull(config);
        ArgumentNullException.ThrowIfNull(loggerFactory);

        kestrel.AddServerHeader = false;
        if (config.Tls is not null)
            kestrel.ApplicationServices = HttpsServices(loggerFactory);
        ApplyLimits(kestrel.Limits, config, defaultMaxBody);
        kestrel.Listen(ResolveHost(config.Host), config.Port, listen => {
            if (config.Protocols is { } protocols)
                listen.Protocols = protocols;
            if (config.Tls is { } tls)
                listen.UseHttps(https => https.ServerCertificate = LoadCertificate(tls));
        });
    }

    internal static IPAddress ResolveHost(string host) {
        if (string.IsNullOrWhiteSpace(host))
            return IPAddress.Loopback;
        return host.Trim().ToLowerInvariant() switch {
            "localhost" => IPAddress.Loopback,
            "*" or "0.0.0.0" or "any" => IPAddress.Any,
            "::" or "[::]" or "any6" => IPAddress.IPv6Any,
            _ => IPAddress.Parse(host),
        };
    }

    internal static void ApplyLimits(KestrelServerLimits limits, ServerConfig config, long defaultMaxBody) {
        limits.MaxRequestBodySize = config.MaxRequestBodyBytes ?? defaultMaxBody;
        if (config.MaxConcurrentConnections is { } connections)
            limits.MaxConcurrentConnections = connections;
        if (config.MaxRequestHeaderCount is { } headerCount)
            limits.MaxRequestHeaderCount = headerCount;
        if (config.KeepAliveTimeout is { } keepAlive)
            limits.KeepAliveTimeout = keepAlive;
        if (config.RequestHeadersTimeout is { } requestHeaders)
            limits.RequestHeadersTimeout = requestHeaders;
    }

    internal static ServiceProvider HttpsServices(ILoggerFactory loggerFactory) {
        var services = new ServiceCollection();
        services.AddSingleton(loggerFactory);
        services.AddSingleton(typeof(ILogger<>), typeof(Logger<>));
        services.AddMetrics();
        services.AddSingleton<IHostEnvironment>(new HostingEnvironment {
            EnvironmentName = Environment.GetEnvironmentVariable("DOTNET_ENVIRONMENT") ?? Environments.Production,
            ApplicationName = AppDomain.CurrentDomain.FriendlyName,
            ContentRootPath = AppContext.BaseDirectory,
        });
        new ServiceCapture(services).UseKestrelCore().UseKestrelHttpsConfiguration();
        return services.BuildServiceProvider();
    }

    internal static X509Certificate2 LoadCertificate(ServerTls tls) {
        ArgumentNullException.ThrowIfNull(tls);
        if (!string.IsNullOrEmpty(tls.PfxPath))
            return X509CertificateLoader.LoadPkcs12FromFile(tls.PfxPath, tls.PfxPassword);
        if (!string.IsNullOrEmpty(tls.PemCertPath) && !string.IsNullOrEmpty(tls.PemKeyPath))
            return X509Certificate2.CreateFromPemFile(tls.PemCertPath, tls.PemKeyPath);
        throw new ArgumentException("ServerTls requires PfxPath, or both PemCertPath and PemKeyPath");
    }

    private sealed class ServiceCapture(IServiceCollection services) : IWebHostBuilder {
#pragma warning disable ASPDEPR008
        public IWebHost Build() => throw new NotSupportedException();
#pragma warning restore ASPDEPR008

        public IWebHostBuilder ConfigureAppConfiguration(Action<WebHostBuilderContext, IConfigurationBuilder> configureDelegate) => this;

        public IWebHostBuilder ConfigureServices(Action<IServiceCollection> configureServices) {
            configureServices(services);
            return this;
        }

        public IWebHostBuilder ConfigureServices(Action<WebHostBuilderContext, IServiceCollection> configureServices) {
            configureServices(new WebHostBuilderContext(), services);
            return this;
        }

        public string? GetSetting(string key) => null;

        public IWebHostBuilder UseSetting(string key, string? value) => this;
    }
}
