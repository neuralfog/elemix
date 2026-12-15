using System.Net;
using Hydris.Container;
using Hydris.Core;
using Hydris.Error;
using Hydris.Http;
using Hydris.Routing;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;

namespace Hydris.Tests;

public sealed class DispatcherMiddlewareTests {
    private sealed class Calls {
        public int Count { get; set; }
    }

    private sealed class CountingMiddleware(Calls calls) : Hydris.Middleware.IMiddleware {
        public Task<Reply> Handle(Hydris.Middleware.Next next) {
            calls.Count++;
            return next();
        }
    }

    private static (Dispatcher Dispatcher, Calls Calls, Router Router) Setup() {
        var calls = new Calls();
        var container = new DiContainer();
        new CoreServiceProvider().Register(container);
        container.Singleton(_ => calls);
        container.Scoped(c => new CountingMiddleware(c.Get<Calls>()));
        var router = new Router();
        var dispatcher = new Dispatcher(router, container, false, [typeof(CountingMiddleware)], new DefaultErrorRenderer(), 1_000_000);
        return (dispatcher, calls, router);
    }

    private static async Task Send(Dispatcher dispatcher, string target) {
        var features = new FeatureCollection();
        features.Set<IHttpRequestFeature>(new HttpRequestFeature {
            Method = "GET",
            RawTarget = target,
            Path = target,
            Scheme = "http",
            QueryString = string.Empty,
            Body = Stream.Null,
            Headers = new HeaderDictionary(),
        });
        features.Set<IHttpResponseFeature>(new HttpResponseFeature());
        features.Set<IHttpResponseBodyFeature>(new StreamResponseBodyFeature(new MemoryStream()));
        features.Set<IHttpConnectionFeature>(new HttpConnectionFeature { RemoteIpAddress = IPAddress.Loopback });
        features.Set<IHttpRequestLifetimeFeature>(new HttpRequestLifetimeFeature());
        await dispatcher.ProcessRequestAsync(dispatcher.CreateContext(features));
    }

    [Fact]
    public async Task GlobalMiddlewareRunsOnHandlerRoutes() {
        var (dispatcher, calls, router) = Setup();
        router.Map(Method.Get, "/page", [], false, false, _ => Task.FromResult(Reply.Text("page")), global: true);

        await Send(dispatcher, "/page");

        Assert.Equal(1, calls.Count);
    }

    [Fact]
    public async Task GlobalMiddlewareSkipsRoutesTheAppDidNotDefine() {
        var (dispatcher, calls, router) = Setup();
        router.Map(Method.Get, "/_hydris/dev/poll", [], false, true, _ => Task.FromResult(Reply.Text("poll")));

        await Send(dispatcher, "/_hydris/dev/poll");

        Assert.Equal(0, calls.Count);
    }

    [Fact]
    public async Task GlobalMiddlewareSkipsBareRoutesLikeAssets() {
        var (dispatcher, calls, router) = Setup();
        router.Get("/static/*", () => Reply.Text("asset"));

        await Send(dispatcher, "/static/theme.css");

        Assert.Equal(0, calls.Count);
    }
}
