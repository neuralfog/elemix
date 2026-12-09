using System.IO.Pipelines;
using System.Net;
using System.Net.Sockets;
using System.Text;
using Hydris.Container;
using Hydris.Core;
using Hydris.Error;
using Hydris.Http;
using Hydris.Routing;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.AspNetCore.Server.Kestrel.Transport.Sockets;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Hydris.Tests;

public sealed class EventsTests {
    private sealed class Response : IHttpResponseFeature {
        public int StatusCode { get; set; }
        public string? ReasonPhrase { get; set; }
        public IHeaderDictionary Headers { get; set; } = new HeaderDictionary();
        public Stream Body { get; set; } = Stream.Null;
        public bool HasStarted { get; private set; }
        public void OnStarting(Func<object, Task> callback, object state) { }
        public void OnCompleted(Func<object, Task> callback, object state) { }
        public void Start() => HasStarted = true;
    }

    private sealed class Body(Response response) : IHttpResponseBodyFeature {
        private PipeWriter? Cached;

        public MemoryStream Sink { get; } = new();
        public bool Unbuffered { get; private set; }
        public Stream Stream => Sink;
        public PipeWriter Writer => Cached ??= PipeWriter.Create(Sink);

        public Task SendFileAsync(string path, long offset, long? count, CancellationToken cancellationToken = default) =>
            throw new InvalidOperationException("no files here");

        public Task StartAsync(CancellationToken cancellationToken = default) {
            response.Start();
            return Task.CompletedTask;
        }

        public Task CompleteAsync() => Task.CompletedTask;
        public void DisableBuffering() => Unbuffered = true;
        public string Text => Encoding.UTF8.GetString(Sink.ToArray());
    }

    private static async Task<Reply> Handle(Method method, string path, string? query = null, string? lastEventId = null, CancellationToken aborted = default) {
        var container = new DiContainer().AddServices();
        var router = new Router();
        router.MapRoutes();
        var match = router.Match(method, path)!;
        var headers = new HeaderDictionary();
        if (lastEventId is not null)
            headers["Last-Event-ID"] = lastEventId;
        var request = new Request(method, match.Path, match.Params, headers) { Aborted = aborted };
        if (query is not null)
            request.Query = query;
        await using var scope = CoreServiceProvider.RequestScope(container, request);
        return await match.Handler(scope);
    }

    private static async Task<(Response Response, Body Body)> Write(Reply reply, bool head = false, CancellationToken cancellation = default) {
        var response = new Response();
        var body = new Body(response);
        await reply.WriteTo(response, body, head, cancellation);
        return (response, body);
    }

    private static async IAsyncEnumerable<Tick> Slow(TimeSpan gap, int count) {
        for (var i = 0; i < count; i++) {
            await Task.Delay(gap);
            yield return new Tick(i, "slow");
        }
    }

    private static async IAsyncEnumerable<Tick> Hang([System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken cancellation = default) {
        await Task.Delay(Timeout.Infinite, cancellation);
        yield break;
    }

    [Fact]
    public void EventsRouteIsMappedAsGet() {
        var router = new Router();
        router.MapRoutes();

        Assert.NotNull(router.Match(Method.Get, "/events/count/a"));
        Assert.Null(router.Match(Method.Post, "/events/count/a"));
        Assert.Contains(typeof(GenMw), router.Match(Method.Get, "/events/every")!.Middlewares);
    }

    [Fact]
    public async Task EventsReplyIsAnUncachedEventStream() {
        var reply = await Handle(Method.Get, "/events/count/a", "?to=1");

        Assert.True(reply.IsStream);
        Assert.Equal(200, reply.StatusCode);
        Assert.Equal("text/event-stream; charset=utf-8", reply.HeaderValue(HeaderNames.ContentType));
        Assert.Equal("no-store", reply.HeaderValue(HeaderNames.CacheControl));
        Assert.Equal("no", reply.HeaderValue("X-Accel-Buffering"));
    }

    [Fact]
    public async Task WritesEachItemAsADataEventInOrder() {
        var (response, body) = await Write(await Handle(Method.Get, "/events/count/ada", "?to=3"));

        Assert.True(response.HasStarted);
        Assert.True(body.Unbuffered);
        Assert.Null(response.Headers.ContentLength);
        Assert.Equal(
            ": open\n\n" +
            "data: {\"n\":0,\"label\":\"ada\"}\n\n" +
            "data: {\"n\":1,\"label\":\"ada\"}\n\n" +
            "data: {\"n\":2,\"label\":\"ada\"}\n\n",
            body.Text);
    }

    [Fact]
    public async Task EmptySourceEndsAfterTheOpeningComment() {
        var (_, body) = await Write(await Handle(Method.Get, "/events/count/x", "?to=0"));

        Assert.Equal(": open\n\n", body.Text);
    }

    [Fact]
    public async Task MissingRequiredQueryIsA400NotAStream() {
        var reply = await Handle(Method.Get, "/events/count/a");

        Assert.False(reply.IsStream);
        Assert.Equal(400, reply.StatusCode);
        Assert.Contains("\"field\":\"to\"", Encoding.UTF8.GetString(reply.Content));
    }

    [Fact]
    public async Task InvalidQueryIsA400() {
        var reply = await Handle(Method.Get, "/events/count/a", "?to=lots");

        Assert.Equal(400, reply.StatusCode);
        Assert.Contains("\"code\":\"invalid\"", Encoding.UTF8.GetString(reply.Content));
    }

    [Fact]
    public async Task ServerEventsCarryIdNameAndRetry() {
        var (_, body) = await Write(await Handle(Method.Get, "/events/named"));

        Assert.Equal(
            ": open\n\n" +
            "id: 0\nevent: tick\nretry: 2000\ndata: {\"n\":0,\"label\":\"named\"}\n\n" +
            "id: 1\nevent: tick\nretry: 2000\ndata: {\"n\":1,\"label\":\"named\"}\n\n",
            body.Text);
    }

    [Fact]
    public async Task LastEventIdHeaderBindsSoClientsResume() {
        var (_, body) = await Write(await Handle(Method.Get, "/events/named", lastEventId: "41"));

        Assert.Contains("id: 42\n", body.Text);
        Assert.Contains("id: 43\n", body.Text);
        Assert.DoesNotContain("id: 41\n", body.Text);
    }

    [Fact]
    public async Task SendsHeartbeatsWhileTheSourceIsQuiet() {
        var reply = Reply.Events(Slow(TimeSpan.FromMilliseconds(250), 1), TimeSpan.FromMilliseconds(40));

        var (_, body) = await Write(reply);

        Assert.True(body.Text.Split(": ping\n\n").Length - 1 >= 2, body.Text);
        Assert.EndsWith("data: {\"n\":0,\"label\":\"slow\"}\n\n", body.Text);
    }

    [Fact]
    public async Task NoHeartbeatWhenItemsArriveFaster() {
        var reply = Reply.Events(Slow(TimeSpan.FromMilliseconds(5), 5), TimeSpan.FromSeconds(10));

        var (_, body) = await Write(reply);

        Assert.DoesNotContain(": ping", body.Text);
        Assert.Equal(5, body.Text.Split("data: ").Length - 1);
    }

    [Fact]
    public async Task CancellationStopsTheStreamAndDisposesTheSource() {
        using var cancel = new CancellationTokenSource();
        var before = EventProbe.DisposedCount;
        var reply = await Handle(Method.Get, "/events/every", "?ms=20", aborted: cancel.Token);

        var writing = Write(reply, cancellation: cancel.Token);
        await Task.Delay(120);
        await cancel.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => writing);
        Assert.True(EventProbe.DisposedCount > before);
    }

    [Fact]
    public async Task CancellationWhileWaitingForTheFirstItemEndsPromptly() {
        using var cancel = new CancellationTokenSource(TimeSpan.FromMilliseconds(80));
        var reply = Reply.Events(Hang(cancel.Token), TimeSpan.FromSeconds(30));

        var started = DateTime.UtcNow;
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Write(reply, cancellation: cancel.Token));

        Assert.True(DateTime.UtcNow - started < TimeSpan.FromSeconds(5));
    }

    [Fact]
    public async Task HeadSendsHeadersOnly() {
        var (response, body) = await Write(await Handle(Method.Get, "/events/count/a", "?to=3"), head: true);

        Assert.Equal(200, response.StatusCode);
        Assert.Equal("text/event-stream; charset=utf-8", response.Headers.ContentType.ToString());
        Assert.Equal(0, body.Sink.Length);
    }

    [Fact]
    public async Task NoContentStatusSkipsTheStream() {
        var reply = Reply.Events(Slow(TimeSpan.Zero, 3)).Status(Status.NoContent);

        var (_, body) = await Write(reply);

        Assert.Equal(0, body.Sink.Length);
    }

    [Fact]
    public async Task SourceFailureSurfacesFromWriteAfterEarlierEvents() {
        var reply = await Handle(Method.Get, "/events/broken");
        var response = new Response();
        var body = new Body(response);

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => reply.WriteTo(response, body, false, CancellationToken.None));

        Assert.Equal("source failed", error.Message);
        Assert.Contains("data: {\"n\":0,\"label\":\"ok\"}", body.Text);
    }

    [Theory]
    [InlineData("bad\nname", null)]
    [InlineData("", null)]
    [InlineData("tick", "bad\rid")]
    [InlineData("tick", "bad\0id")]
    public async Task EventFieldsRejectLineBreaks(string name, string? id) {
        async IAsyncEnumerable<ServerEvent<Tick>> Source() {
            await Task.Yield();
            yield return new ServerEvent<Tick>(new Tick(0, "x"), name, id);
        }

        await Assert.ThrowsAsync<ArgumentException>(() => Write(Reply.Events(Source())));
        Assert.Throws<ArgumentException>(() => ServerEvent.Of(new Tick(0, "x"), name, id));
    }

    [Fact]
    public void HeartbeatMustBePositive() {
        Assert.Throws<ArgumentOutOfRangeException>(() => Reply.Events(Slow(TimeSpan.Zero, 1), TimeSpan.Zero));
    }

    [Fact]
    public async Task CancellationTokenBindsOnOrdinaryRoutes() {
        using var cancel = new CancellationTokenSource();
        var reply = await Handle(Method.Get, "/gen-bind/token", aborted: cancel.Token);

        Assert.Equal("linked", Encoding.UTF8.GetString(reply.Content));
    }

    [Fact]
    public void CacheIsANoOpOnStreams() {
        var reply = Reply.Events(Slow(TimeSpan.Zero, 1)).Cache().InfiniteCache();

        Assert.True(reply.IsStream);
        Assert.Equal("no-store", reply.HeaderValue(HeaderNames.CacheControl));
    }

    [Fact]
    public async Task CompressionNeverTouchesAStream() {
        var reply = Reply.Events(Slow(TimeSpan.Zero, 1));
        var request = new Request(Method.Get, "/s", new Dictionary<string, string>(), new HeaderDictionary { [HeaderNames.AcceptEncoding] = "br, gzip" });

        Compressor.ApplyDynamic(reply, request);

        Assert.Null(reply.HeaderValue(HeaderNames.ContentEncoding));
        var (_, body) = await Write(reply);
        Assert.StartsWith(": open", body.Text);
    }

    [Fact]
    public async Task DispatcherStopsOpenStreamsOnShutdown() {
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        using var stopping = new CancellationTokenSource();
        var dispatcher = new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000, stopping.Token);
        var (features, response, body) = Features("/events/every?ms=10");

        var running = dispatcher.ProcessRequestAsync(dispatcher.CreateContext(features));
        await Task.Delay(100);
        Assert.False(running.IsCompleted);

        await stopping.CancelAsync();
        await running.WaitAsync(TimeSpan.FromSeconds(5));

        Assert.Equal(200, response.StatusCode);
        Assert.StartsWith(": open\n\ndata: {\"n\":0,\"label\":\"every\"}", Encoding.UTF8.GetString(body.ToArray()));
    }

    [Fact]
    public async Task DispatcherLogsAndSurvivesABrokenSource() {
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        var dispatcher = new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000);
        var (features, response, body) = Features("/events/broken");

        await dispatcher.ProcessRequestAsync(dispatcher.CreateContext(features));

        Assert.Equal(200, response.StatusCode);
        Assert.Contains("data: {\"n\":0,\"label\":\"ok\"}", Encoding.UTF8.GetString(body.ToArray()));
    }

    [Fact]
    public async Task DispatcherRendersBindingErrorsNormally() {
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        var dispatcher = new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000);
        var (features, response, body) = Features("/events/count/a?to=nope");

        await dispatcher.ProcessRequestAsync(dispatcher.CreateContext(features));

        Assert.Equal(400, response.StatusCode);
        Assert.Contains("\"field\":\"to\"", Encoding.UTF8.GetString(body.ToArray()));
    }

    private static async Task<(HttpResponseFeature Response, string Body)> Dispatch(string target, string method = "GET") {
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        var dispatcher = new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000);
        var (features, response, body) = Features(target);
        features.Get<IHttpRequestFeature>()!.Method = method;
        await dispatcher.ProcessRequestAsync(dispatcher.CreateContext(features));
        return (response, Encoding.UTF8.GetString(body.ToArray()));
    }

    [Fact]
    public async Task FailureBeforeTheFirstEventIsANormalErrorReply() {
        var (response, body) = await Dispatch("/events/missing/7");

        Assert.Equal(404, response.StatusCode);
        Assert.DoesNotContain(": open", body);
        Assert.NotEqual("text/event-stream; charset=utf-8", response.Headers.ContentType.ToString());
    }

    [Fact]
    public async Task PrimedFirstEventIsStillDelivered() {
        var (response, body) = await Dispatch("/events/missing/0");

        Assert.Equal(200, response.StatusCode);
        Assert.Equal(": open\n\ndata: {\"n\":0,\"label\":\"found\"}\n\n", body);
    }

    [Fact]
    public async Task SlowFirstEventDoesNotHoldTheHeadersBeyondOneHeartbeat() {
        var reply = Reply.Events(Slow(TimeSpan.FromMilliseconds(300), 1), TimeSpan.FromMilliseconds(50));

        var started = DateTime.UtcNow;
        await reply.PrimeAsync(CancellationToken.None);
        Assert.True(DateTime.UtcNow - started < TimeSpan.FromMilliseconds(250));

        var (_, body) = await Write(reply);
        Assert.Contains(": ping\n\n", body.Text);
        Assert.EndsWith("data: {\"n\":0,\"label\":\"slow\"}\n\n", body.Text);
    }

    [Fact]
    public async Task DispatcherStreamsAFirstEventThatArrivesAfterTheHeartbeat() {
        var (response, body) = await Dispatch("/events/late?ms=50");

        Assert.Equal(200, response.StatusCode);
        Assert.EndsWith("data: {\"n\":1,\"label\":\"late\"}\n\n", body);
    }

    [Fact]
    public async Task HeadThroughTheDispatcherNeverStartsTheSource() {
        var opened = EventProbe.OpenedCount;

        var (response, body) = await Dispatch("/events/every?ms=10", "HEAD");

        Assert.Equal(200, response.StatusCode);
        Assert.Equal(string.Empty, body);
        Assert.Equal(opened, EventProbe.OpenedCount);
    }

    [Fact]
    public async Task KestrelDeliversEventsAsTheyHappenAndReleasesTheSourceOnDisconnect() {
        var port = FreePort();
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        using var stopping = new CancellationTokenSource();
        var kestrel = new KestrelServerOptions();
        kestrel.Listen(IPAddress.Loopback, port);
        using var server = new KestrelServer(Options.Create(kestrel), new SocketTransportFactory(Options.Create(new SocketTransportOptions()), NullLoggerFactory.Instance), NullLoggerFactory.Instance);
        await server.StartAsync(new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000, stopping.Token), CancellationToken.None);

        try {
            var opened = EventProbe.OpenedCount;
            var disposed = EventProbe.DisposedCount;
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
            using (var response = await client.GetAsync($"http://127.0.0.1:{port}/events/every?ms=150", HttpCompletionOption.ResponseHeadersRead)) {
                Assert.Equal(HttpStatusCode.OK, response.StatusCode);
                Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);
                Assert.Null(response.Content.Headers.ContentLength);

                using var reader = new StreamReader(await response.Content.ReadAsStreamAsync());
                var first = await ReadEvent(reader);
                var stamp = DateTime.UtcNow;
                var second = await ReadEvent(reader);
                var third = await ReadEvent(reader);

                Assert.Equal("data: {\"n\":0,\"label\":\"every\"}", first);
                Assert.Equal("data: {\"n\":1,\"label\":\"every\"}", second);
                Assert.Equal("data: {\"n\":2,\"label\":\"every\"}", third);
                Assert.True(DateTime.UtcNow - stamp >= TimeSpan.FromMilliseconds(200), "events arrived together, so the stream is buffered");
            }

            Assert.True(EventProbe.OpenedCount > opened);
            Assert.True(await Eventually(() => EventProbe.DisposedCount > disposed), "the source was not disposed after the client left");
        } finally {
            await stopping.CancelAsync();
            await server.StopAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(5));
        }
    }

    [Fact]
    public async Task KestrelShutdownIsNotHeldOpenByStreams() {
        var port = FreePort();
        var container = new DiContainer().AddServices();
        new CoreServiceProvider().Register(container);
        var router = new Router();
        router.MapRoutes();
        using var stopping = new CancellationTokenSource();
        var kestrel = new KestrelServerOptions();
        kestrel.Listen(IPAddress.Loopback, port);
        using var server = new KestrelServer(Options.Create(kestrel), new SocketTransportFactory(Options.Create(new SocketTransportOptions()), NullLoggerFactory.Instance), NullLoggerFactory.Instance);
        await server.StartAsync(new Dispatcher(router, container, false, [], new DefaultErrorRenderer(), 1_000_000, stopping.Token), CancellationToken.None);

        using var client = new HttpClient { Timeout = Timeout.InfiniteTimeSpan };
        using var response = await client.GetAsync($"http://127.0.0.1:{port}/events/every?ms=50", HttpCompletionOption.ResponseHeadersRead);
        using var reader = new StreamReader(await response.Content.ReadAsStreamAsync());
        await ReadEvent(reader);

        await stopping.CancelAsync();
        await server.StopAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(5));

        var rest = await reader.ReadToEndAsync().WaitAsync(TimeSpan.FromSeconds(5));
        Assert.NotNull(rest);
    }

    private static async Task<string> ReadEvent(StreamReader reader) {
        while (true) {
            var line = await reader.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(5)) ?? throw new EndOfStreamException();
            if (line.StartsWith("data: ", StringComparison.Ordinal))
                return line;
        }
    }

    private static async Task<bool> Eventually(Func<bool> check) {
        for (var i = 0; i < 100; i++) {
            if (check())
                return true;
            await Task.Delay(50);
        }

        return check();
    }

    private static int FreePort() {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    private static (IFeatureCollection Features, HttpResponseFeature Response, MemoryStream Body) Features(string target) {
        var query = target.IndexOf('?');
        var features = new FeatureCollection();
        features.Set<IHttpRequestFeature>(new HttpRequestFeature {
            Method = "GET",
            RawTarget = target,
            Path = query < 0 ? target : target[..query],
            Scheme = "http",
            QueryString = query < 0 ? string.Empty : target[query..],
            Body = Stream.Null,
            Headers = new HeaderDictionary(),
        });
        var response = new HttpResponseFeature();
        features.Set<IHttpResponseFeature>(response);
        var body = new MemoryStream();
        features.Set<IHttpResponseBodyFeature>(new StreamResponseBodyFeature(body));
        features.Set<IHttpConnectionFeature>(new HttpConnectionFeature { RemoteIpAddress = IPAddress.Loopback });
        features.Set<IHttpRequestLifetimeFeature>(new HttpRequestLifetimeFeature());
        return (features, response, body);
    }
}
