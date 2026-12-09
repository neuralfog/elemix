using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Hydris;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.AspNetCore.Server.Kestrel.Transport.Sockets;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Hydris.Tests;

public sealed class ServerConfigTests {
    [Fact]
    public void DefaultsAreLoopbackAndUnset() {
        var config = new ServerConfig();

        Assert.Equal("127.0.0.1", config.Host);
        Assert.Equal(5000, config.Port);
        Assert.Null(config.Tls);
        Assert.Null(config.MaxRequestBodyBytes);
        Assert.Null(config.MaxConcurrentConnections);
        Assert.Null(config.MaxRequestHeaderCount);
        Assert.Null(config.KeepAliveTimeout);
        Assert.Null(config.RequestHeadersTimeout);
        Assert.Null(config.Protocols);
    }

    [Theory]
    [InlineData("localhost")]
    [InlineData("")]
    [InlineData("   ")]
    public void ResolveHostLoopback(string host) =>
        Assert.Equal(IPAddress.Loopback, ServerConfigMapper.ResolveHost(host));

    [Theory]
    [InlineData("0.0.0.0")]
    [InlineData("*")]
    [InlineData("ANY")]
    public void ResolveHostAny(string host) =>
        Assert.Equal(IPAddress.Any, ServerConfigMapper.ResolveHost(host));

    [Fact]
    public void ResolveHostParsesExplicitIp() =>
        Assert.Equal(IPAddress.Parse("192.168.1.50"), ServerConfigMapper.ResolveHost("192.168.1.50"));

    [Fact]
    public void ResolveHostIPv6Any() =>
        Assert.Equal(IPAddress.IPv6Any, ServerConfigMapper.ResolveHost("::"));

    [Fact]
    public void ResolveHostRejectsHostname() =>
        Assert.Throws<FormatException>(() => ServerConfigMapper.ResolveHost("example.com"));

    [Fact]
    public void ApplyLimitsUsesDefaultBodyWhenUnset() {
        var kestrel = new KestrelServerOptions();

        ServerConfigMapper.ApplyLimits(kestrel.Limits, new ServerConfig(), 4096);

        Assert.Equal(4096, kestrel.Limits.MaxRequestBodySize);
    }

    [Fact]
    public void ApplyLimitsAppliesEveryOverride() {
        var kestrel = new KestrelServerOptions();
        var config = new ServerConfig {
            MaxRequestBodyBytes = 10,
            MaxConcurrentConnections = 20,
            MaxRequestHeaderCount = 30,
            KeepAliveTimeout = TimeSpan.FromSeconds(5),
            RequestHeadersTimeout = TimeSpan.FromSeconds(7),
        };

        ServerConfigMapper.ApplyLimits(kestrel.Limits, config, 999);

        Assert.Equal(10, kestrel.Limits.MaxRequestBodySize);
        Assert.Equal(20, kestrel.Limits.MaxConcurrentConnections);
        Assert.Equal(30, kestrel.Limits.MaxRequestHeaderCount);
        Assert.Equal(TimeSpan.FromSeconds(5), kestrel.Limits.KeepAliveTimeout);
        Assert.Equal(TimeSpan.FromSeconds(7), kestrel.Limits.RequestHeadersTimeout);
    }

    [Fact]
    public void ApplyLimitsLeavesUnsetOptionsAtKestrelDefaults() {
        var kestrel = new KestrelServerOptions();
        var defaultKeepAlive = kestrel.Limits.KeepAliveTimeout;
        var defaultHeaderCount = kestrel.Limits.MaxRequestHeaderCount;

        ServerConfigMapper.ApplyLimits(kestrel.Limits, new ServerConfig(), 4096);

        Assert.Equal(defaultKeepAlive, kestrel.Limits.KeepAliveTimeout);
        Assert.Equal(defaultHeaderCount, kestrel.Limits.MaxRequestHeaderCount);
        Assert.Null(kestrel.Limits.MaxConcurrentConnections);
    }

    [Fact]
    public void LoadCertificateRequiresPfxOrPem() {
        var ex = Assert.Throws<ArgumentException>(() => ServerConfigMapper.LoadCertificate(new ServerTls()));
        Assert.Contains("PfxPath", ex.Message);
    }

    [Fact]
    public void LoadCertificateReadsPfxFile() {
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("cn=hydris-test", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        using var cert = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddDays(1));
        var path = Path.Combine(Path.GetTempPath(), $"hydris-{Guid.NewGuid():N}.pfx");
        File.WriteAllBytes(path, cert.Export(X509ContentType.Pfx, "secret"));

        try {
            using var loaded = ServerConfigMapper.LoadCertificate(new ServerTls { PfxPath = path, PfxPassword = "secret" });
            Assert.Equal(cert.Thumbprint, loaded.Thumbprint);
        } finally {
            File.Delete(path);
        }
    }

    [Fact]
    public void ConfigureAppliesLimitsWithoutThrowing() {
        var kestrel = new KestrelServerOptions();
        var config = new ServerConfig {
            Host = "127.0.0.1",
            Port = 8099,
            MaxConcurrentConnections = 42,
            Protocols = HttpProtocols.Http1,
        };

        ServerConfigMapper.Configure(kestrel, config, 4096, NullLoggerFactory.Instance);

        Assert.Equal(4096, kestrel.Limits.MaxRequestBodySize);
        Assert.Equal(42, kestrel.Limits.MaxConcurrentConnections);
    }

    [Fact]
    public void ConfigureWithTlsSetsUpHttps() {
        var (pem, key) = WritePemCertificate();
        try {
            var kestrel = new KestrelServerOptions();
            var config = new ServerConfig { Port = 8098, Tls = new ServerTls { PemCertPath = pem, PemKeyPath = key } };

            ServerConfigMapper.Configure(kestrel, config, 4096, NullLoggerFactory.Instance);

            Assert.NotNull(kestrel.ApplicationServices);
        } finally {
            File.Delete(pem);
            File.Delete(key);
        }
    }

    [Fact]
    public void ConfigureWithoutTlsLeavesTheServicesAlone() {
        var kestrel = new KestrelServerOptions();

        ServerConfigMapper.Configure(kestrel, new ServerConfig { Port = 8097 }, 4096, NullLoggerFactory.Instance);

        Assert.Null(kestrel.ApplicationServices);
    }

    [Fact]
    public async Task ServesRequestsOverHttps() {
        var (pem, key) = WritePemCertificate();
        var port = FreePort();
        try {
            var kestrel = new KestrelServerOptions();
            var config = new ServerConfig { Port = port, Tls = new ServerTls { PemCertPath = pem, PemKeyPath = key } };
            ServerConfigMapper.Configure(kestrel, config, 4096, NullLoggerFactory.Instance);
            var transport = new SocketTransportFactory(Options.Create(new SocketTransportOptions()), NullLoggerFactory.Instance);
            using var server = new KestrelServer(Options.Create(kestrel), transport, NullLoggerFactory.Instance);
            await server.StartAsync(new Hello(), CancellationToken.None);

            try {
                using var handler = new HttpClientHandler { ServerCertificateCustomValidationCallback = (_, _, _, _) => true };
                using var http = new HttpClient(handler);
                var body = await http.GetStringAsync(new Uri($"https://127.0.0.1:{port}/"));
                Assert.Equal("hello over tls", body);
            } finally {
                await server.StopAsync(CancellationToken.None);
            }
        } finally {
            File.Delete(pem);
            File.Delete(key);
        }
    }

    private static (string Pem, string Key) WritePemCertificate() {
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("cn=127.0.0.1", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        using var cert = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddDays(1));
        var stem = Path.Combine(Path.GetTempPath(), $"hydris-{Guid.NewGuid():N}");
        File.WriteAllText($"{stem}.pem", cert.ExportCertificatePem());
        File.WriteAllText($"{stem}-key.pem", rsa.ExportPkcs8PrivateKeyPem());
        return ($"{stem}.pem", $"{stem}-key.pem");
    }

    private static int FreePort() {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    private sealed class Hello : IHttpApplication<IFeatureCollection> {
        public IFeatureCollection CreateContext(IFeatureCollection contextFeatures) => contextFeatures;

        public void DisposeContext(IFeatureCollection context, Exception? exception) {
        }

        public async Task ProcessRequestAsync(IFeatureCollection context) =>
            await context.Get<IHttpResponseBodyFeature>()!.Writer.WriteAsync("hello over tls"u8.ToArray());
    }
}
