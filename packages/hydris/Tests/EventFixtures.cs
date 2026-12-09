using System.Runtime.CompilerServices;
using Hydris.Container;
using Hydris.Http;
using Hydris.Middleware;
using Hydris.Routing;

namespace Hydris.Tests;

[ViewData]
internal sealed partial record Tick(int N, string Label);

internal static class EventProbe {
    private static int Disposed;
    private static int Opened;

    public static int DisposedCount => Volatile.Read(ref Disposed);

    public static int OpenedCount => Volatile.Read(ref Opened);

    public static void Open() => Interlocked.Increment(ref Opened);

    public static void Close() => Interlocked.Increment(ref Disposed);
}

[Handler]
internal sealed class EventsFixture {
    [Events("/events/count/:label")]
    public async IAsyncEnumerable<Tick> Count(string label, int to, [EnumeratorCancellation] CancellationToken cancellation) {
        for (var i = 0; i < to; i++) {
            await Task.Yield();
            cancellation.ThrowIfCancellationRequested();
            yield return new Tick(i, label);
        }
    }

    [Events("/events/named")]
    public async IAsyncEnumerable<ServerEvent<Tick>> Named(string? lastEventId, [EnumeratorCancellation] CancellationToken cancellation) {
        var start = int.TryParse(lastEventId, out var last) ? last + 1 : 0;
        for (var i = start; i < start + 2; i++) {
            await Task.Yield();
            yield return ServerEvent.Of(new Tick(i, "named"), name: "tick", id: i.ToString(System.Globalization.CultureInfo.InvariantCulture), retry: TimeSpan.FromSeconds(2));
        }
    }

    [Events("/events/every")]
    [Middleware<GenMw>]
    public async IAsyncEnumerable<Tick> Every(int ms, [EnumeratorCancellation] CancellationToken cancellation) {
        EventProbe.Open();
        try {
            for (var i = 0; ; i++) {
                yield return new Tick(i, "every");
                await Task.Delay(ms, cancellation);
            }
        } finally {
            EventProbe.Close();
        }
    }

    [Events("/events/broken")]
    public async IAsyncEnumerable<Tick> Broken([EnumeratorCancellation] CancellationToken cancellation) {
        yield return new Tick(0, "ok");
        await Task.Yield();
        throw new InvalidOperationException("source failed");
    }

    [Events("/events/missing/:id")]
    public async IAsyncEnumerable<Tick> Missing(int id, [EnumeratorCancellation] CancellationToken cancellation) {
        await Task.Yield();
        if (id > 0)
            throw new Hydris.Error.NotFoundException();
        yield return new Tick(id, "found");
    }

    [Events("/events/late")]
    public async IAsyncEnumerable<Tick> Late(int ms, [EnumeratorCancellation] CancellationToken cancellation) {
        await Task.Delay(ms, cancellation);
        yield return new Tick(1, "late");
    }

    [Get("/gen-bind/token")]
    public Reply Token(CancellationToken cancellation) => Reply.Text(cancellation.CanBeCanceled ? "linked" : "none");
}
