using Hydris.Container;
using Hydris.Core;
using Hydris.Error;
using Hydris.Http;
using Hydris.Logging;
using Hydris.Middleware;
using Hydris.Routing;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Http.Features;

namespace Hydris;

internal sealed class Dispatcher(
    Router router,
    DiContainer services,
    bool trustProxy,
    IReadOnlyList<Type> middlewares,
    IErrorRenderer errors,
    long maxBodyBytes,
    CancellationToken stopping = default)
    : IHttpApplication<Dispatcher.Context> {
    public sealed class Context(IFeatureCollection features) {
        public IHttpRequestFeature Request { get; } = features.GetRequiredFeature<IHttpRequestFeature>();
        public IHttpResponseFeature Response { get; } = features.GetRequiredFeature<IHttpResponseFeature>();
        public IHttpResponseBodyFeature Body { get; } = features.GetRequiredFeature<IHttpResponseBodyFeature>();
        public IHttpConnectionFeature Connection { get; } = features.GetRequiredFeature<IHttpConnectionFeature>();
        public IHttpRequestLifetimeFeature Lifetime { get; } = features.GetRequiredFeature<IHttpRequestLifetimeFeature>();
    }

    public Context CreateContext(IFeatureCollection features) => new(features);

    public async Task ProcessRequestAsync(Context context) {
        var target = context.Request.RawTarget;
        var parsed = TryParseMethod(context.Request.Method, out var method);
        var match = parsed ? router.Match(method, target) : null;
        if (match is null && method == Method.Head)
            match = router.Match(Method.Get, target);

        var request = new Request(method, match?.Path ?? PathOf(target), match?.Params ?? Empty, context.Request.Headers);
        request.Ip = ProxyResolver.ResolveIp(request, context.Connection.RemoteIpAddress?.ToString() ?? string.Empty, trustProxy);
        request.Protocol = ProxyResolver.ResolveProtocol(request, context.Request.Scheme, trustProxy);
        request.Query = context.Request.QueryString;
        request.BodyStream = context.Request.Body;
        request.MaxBodyBytes = maxBodyBytes;
        using var linked = stopping.CanBeCanceled
            ? CancellationTokenSource.CreateLinkedTokenSource(context.Lifetime.RequestAborted, stopping)
            : null;
        request.Aborted = linked?.Token ?? context.Lifetime.RequestAborted;

        await using var scope = CoreServiceProvider.RequestScope(services, request);
        Reply reply;
        Reply? stream = null;
        try {
            if (match is null) {
                var allowed = router.AllowedMethods(target);
                throw allowed.Count > 0
                    ? new MethodNotAllowedException(AllowTokens(allowed))
                    : new NotFoundException();
            }

            var guarded = Csrf.Enabled && IsUnsafe(method) && !match.NoCsrf;
            if (guarded && request.IsForm)
                await request.ReadFormAsync();
            if (guarded && !scope.Get<ICsrf>().Verify()) {
                reply = Reply.Text("CSRF token mismatch.").Status(Status.PageExpired);
            } else {
                var chain = match.Global ? Chain(middlewares, match.Middlewares) : match.Middlewares;
                reply = await Pipeline.Run(scope, chain, () => match.Handler(scope));
            }
            reply.Materialize(request, scope);
            if (reply.IsStream) {
                stream = reply;
                if (method != Method.Head)
                    await reply.PrimeAsync(request.Aborted);
            }
        } catch (Exception error) {
            if (stream is not null)
                await stream.ReleaseAsync();
            if (request.Aborted.IsCancellationRequested && error is OperationCanceledException)
                return;
            reply = Fail(error, request, match?.Json ?? false);
            try {
                reply.Materialize(request, scope);
            } catch {
                reply = Reply.Text(Status.InternalServerError.Reason()).Status(Status.InternalServerError);
            }
        }

        if (Csp.Enabled)
            Csp.Apply(reply);
        if (SecurityHeaderGate.Enabled)
            SecurityHeaderGate.Apply(reply);
        if (Compressor.Enabled)
            Compressor.ApplyDynamic(reply, request);
        if (!reply.IsStream) {
            await reply.WriteTo(context.Response, context.Body, method == Method.Head, context.Lifetime.RequestAborted);
            return;
        }

        try {
            await reply.WriteTo(context.Response, context.Body, method == Method.Head, request.Aborted);
        } catch (Exception error) when (request.Aborted.IsCancellationRequested
            && error is OperationCanceledException or IOException or ObjectDisposedException) {
            return;
        } catch (Exception error) {
            services.Get<Logger>().Error($"event stream {request.Path} failed: {error.Message}", error);
        }
    }

    public void DisposeContext(Context context, Exception? exception) { }

    private Reply Fail(Exception error, Request request, bool json) {
        if (DefaultErrorRenderer.StatusOf(error).Code() >= Status.InternalServerError.Code())
            services.Get<Logger>().Error(error.Message, error);

        Reply reply;
        try {
            reply = errors.Render(error, request, json);
        } catch {
            reply = Reply.Text(Status.InternalServerError.Reason()).Status(Status.InternalServerError);
        }

        if (error is MethodNotAllowedException allowed && allowed.Allowed.Count > 0)
            reply.Header(HeaderNames.Allow, string.Join(", ", allowed.Allowed));

        return reply;
    }

    private static readonly Dictionary<string, string> Empty = [];

    private static string PathOf(string target) {
        var query = target.IndexOf('?', StringComparison.Ordinal);
        return query < 0 ? target : target[..query];
    }

    private static string[] AllowTokens(IReadOnlyList<Method> allowed) {
        var tokens = new string[allowed.Count];
        for (var i = 0; i < allowed.Count; i++)
            tokens[i] = allowed[i].ToString().ToUpperInvariant();
        return tokens;
    }

    private static IReadOnlyList<Type> Chain(IReadOnlyList<Type> global, IReadOnlyList<Type> route) {
        if (route.Count == 0)
            return global;
        if (global.Count == 0)
            return route;

        var combined = new Type[global.Count + route.Count];
        for (var i = 0; i < global.Count; i++)
            combined[i] = global[i];
        for (var i = 0; i < route.Count; i++)
            combined[global.Count + i] = route[i];
        return combined;
    }

    private static bool IsUnsafe(Method method) =>
        method is not (Method.Get or Method.Head or Method.Options);

    private static bool TryParseMethod(string method, out Method result) {
        result = method switch {
            "GET" => Method.Get,
            "HEAD" => Method.Head,
            "POST" => Method.Post,
            "PUT" => Method.Put,
            "PATCH" => Method.Patch,
            "DELETE" => Method.Delete,
            "CONNECT" => Method.Connect,
            "OPTIONS" => Method.Options,
            "TRACE" => Method.Trace,
            _ => (Method)(-1),
        };
        return (int)result >= 0;
    }
}
