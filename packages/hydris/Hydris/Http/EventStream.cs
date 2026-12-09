using System.Buffers;
using System.Diagnostics;
using System.Globalization;
using System.IO.Pipelines;
using System.Text;
using System.Text.Json;

namespace Hydris.Http;

internal interface IEventPump : IAsyncDisposable {
    Task PrimeAsync(CancellationToken cancellation);

    Task PumpAsync(PipeWriter writer, CancellationToken cancellation);
}

internal static class EventStream {
    public static readonly TimeSpan DefaultHeartbeat = TimeSpan.FromSeconds(15);

    public static IEventPump Of<T>(IAsyncEnumerable<T> source, TimeSpan heartbeat) where T : IViewData {
        Debug.Assert(source is not null);
        return new EventPump<T>(source, heartbeat, static (output, item) => Write(output, item, null, null, null));
    }

    public static IEventPump Of<T>(IAsyncEnumerable<ServerEvent<T>> source, TimeSpan heartbeat) where T : IViewData {
        Debug.Assert(source is not null);
        return new EventPump<ServerEvent<T>>(source, heartbeat,
            static (output, item) => Write(output, item.Data, item.Name, item.Id, item.Retry));
    }

    internal static void Validate(string? name, string? id) {
        if (name is not null && (name.Length == 0 || HasBreak(name)))
            throw new ArgumentException("Event name must be non-empty and must not contain line breaks.", nameof(name));
        if (id is not null && (HasBreak(id) || id.Contains('\0')))
            throw new ArgumentException("Event id must not contain line breaks or null bytes.", nameof(id));
    }

    private static void Write<T>(PipeWriter output, T data, string? name, string? id, TimeSpan? retry) where T : IViewData {
        Validate(name, id);
        if (id is not null)
            Field(output, "id: "u8, id);
        if (name is not null)
            Field(output, "event: "u8, name);
        if (retry is { } every)
            Field(output, "retry: "u8, ((long)Math.Max(0, every.TotalMilliseconds)).ToString(CultureInfo.InvariantCulture));

        output.Write("data: "u8);
        using (var json = new Utf8JsonWriter((IBufferWriter<byte>)output))
            data.Write(json);
        output.Write("\n\n"u8);
    }

    private static void Field(PipeWriter output, ReadOnlySpan<byte> prefix, string value) {
        output.Write(prefix);
        var span = output.GetSpan(Encoding.UTF8.GetMaxByteCount(value.Length) + 1);
        var written = Encoding.UTF8.GetBytes(value, span);
        span[written] = (byte)'\n';
        output.Advance(written + 1);
    }

    private static bool HasBreak(string value) => value.Contains('\n') || value.Contains('\r');

    private sealed class EventPump<T>(IAsyncEnumerable<T> source, TimeSpan heartbeat, Action<PipeWriter, T> write) : IEventPump {
        private static readonly byte[] Opened = ": open\n\n"u8.ToArray();
        private static readonly byte[] Ping = ": ping\n\n"u8.ToArray();

        private IAsyncEnumerator<T>? Items;
        private Task<bool>? Next;
        private bool Disposed;

        public async Task PrimeAsync(CancellationToken cancellation) {
            ObjectDisposedException.ThrowIf(Disposed, this);
            var next = Start(cancellation);
            if (!next.IsCompleted) {
                using var wait = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
                await Task.WhenAny(next, Task.Delay(heartbeat, wait.Token));
                await wait.CancelAsync();
            }

            if (next.IsFaulted || next.IsCanceled) {
                try {
                    await next;
                } finally {
                    await DisposeAsync();
                }
            }
        }

        public async Task PumpAsync(PipeWriter writer, CancellationToken cancellation) {
            ObjectDisposedException.ThrowIf(Disposed, this);
            var next = Start(cancellation);
            try {
                await writer.WriteAsync(Opened, cancellation);
                while (true) {
                    if (!next.IsCompleted) {
                        using var tick = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
                        var beat = Task.Delay(heartbeat, tick.Token);
                        if (await Task.WhenAny(next, beat) != next) {
                            cancellation.ThrowIfCancellationRequested();
                            await writer.WriteAsync(Ping, cancellation);
                            continue;
                        }

                        await tick.CancelAsync();
                    }

                    if (!await next)
                        return;

                    write(writer, Items!.Current);
                    var flushed = await writer.FlushAsync(cancellation);
                    if (flushed.IsCompleted || flushed.IsCanceled)
                        return;
                    next = Next = Items.MoveNextAsync().AsTask();
                }
            } finally {
                await DisposeAsync();
            }
        }

        public async ValueTask DisposeAsync() {
            if (Disposed)
                return;
            Disposed = true;
            if (Next is { } pending) {
                try {
                    await pending;
                } catch {
                    Next = null;
                }
            }

            if (Items is { } items)
                await items.DisposeAsync();
        }

        private Task<bool> Start(CancellationToken cancellation) {
            if (Next is { } next)
                return next;
            Items = source.GetAsyncEnumerator(cancellation);
            return Next = Items.MoveNextAsync().AsTask();
        }
    }
}
