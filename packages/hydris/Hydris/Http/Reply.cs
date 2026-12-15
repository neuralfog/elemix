using System.Buffers;
using System.Collections.Frozen;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;
using Hydris.Container;
using Hydris.Error;
using Microsoft.AspNetCore.Http.Features;
using HttpStatus = Hydris.Http.Status;

namespace Hydris.Http;

public sealed class Reply {
    private static string RootPath = Normalize(AppContext.BaseDirectory);

    private static readonly FrozenDictionary<string, ContentType> MimeTypes = new Dictionary<string, ContentType> {
        [".html"] = ContentType.Html,
        [".htm"] = ContentType.Html,
        [".css"] = ContentType.Css,
        [".js"] = ContentType.JavaScript,
        [".mjs"] = ContentType.JavaScript,
        [".json"] = ContentType.Json,
        [".txt"] = ContentType.Text,
        [".csv"] = ContentType.Csv,
        [".xml"] = ContentType.Xml,
        [".svg"] = ContentType.Svg,
        [".png"] = ContentType.Png,
        [".jpg"] = ContentType.Jpeg,
        [".jpeg"] = ContentType.Jpeg,
        [".gif"] = ContentType.Gif,
        [".webp"] = ContentType.Webp,
        [".avif"] = ContentType.Avif,
        [".ico"] = ContentType.Icon,
        [".pdf"] = ContentType.Pdf,
        [".zip"] = ContentType.Zip,
        [".gz"] = ContentType.Gzip,
        [".wasm"] = ContentType.Wasm,
        [".mp3"] = ContentType.Mp3,
        [".wav"] = ContentType.Wav,
        [".ogg"] = ContentType.Ogg,
        [".mp4"] = ContentType.Mp4,
        [".webm"] = ContentType.Webm,
        [".woff"] = ContentType.Woff,
        [".woff2"] = ContentType.Woff2,
        [".ttf"] = ContentType.Ttf,
        [".otf"] = ContentType.Otf,
    }.ToFrozenDictionary();

    private readonly Dictionary<string, string> HeaderMap;
    private byte[] Payload;
    private readonly string? FilePath;
    private List<string>? CookieList;
    private int Code;
    private PendingRender? Pending;
    private IEventPump? Streamer;
    private Flash? Outgoing;

    private Reply(byte[] payload, HttpStatus status, ContentType contentType) {
        Payload = payload;
        Code = (int)status;
        HeaderMap = new Dictionary<string, string> { [HeaderNames.ContentType] = contentType.Mime() };
    }

    private Reply(string filePath, HttpStatus status, ContentType contentType) {
        Payload = [];
        FilePath = filePath;
        Code = (int)status;
        HeaderMap = new Dictionary<string, string> { [HeaderNames.ContentType] = contentType.Mime() };
    }

    public static Reply Text(string body) =>
        new(Encoding.UTF8.GetBytes(body), HttpStatus.Ok, ContentType.Text);

    public static Reply Html(string body) =>
        new(Encoding.UTF8.GetBytes(body), HttpStatus.Ok, ContentType.Html);

    public static Reply View(string view) {
        ArgumentException.ThrowIfNullOrEmpty(view);
        return new Reply([], HttpStatus.Ok, ContentType.Html) {
            Pending = new PendingRender(view, null, CacheMode.None),
        };
    }

    public static Reply View<T>(string view, T data) where T : IViewData {
        ArgumentException.ThrowIfNullOrEmpty(view);
        Debug.Assert(data is not null);
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
            data.Write(writer);
        return new Reply([], HttpStatus.Ok, ContentType.Html) {
            Pending = new PendingRender(view, Encoding.UTF8.GetString(buffer.WrittenSpan), CacheMode.None),
        };
    }

    public Reply WithError(string field, string message, string bag = Flash.DefaultBag) {
        ArgumentException.ThrowIfNullOrEmpty(field);
        ArgumentException.ThrowIfNullOrEmpty(message);
        ArgumentException.ThrowIfNullOrEmpty(bag);
        (Outgoing ??= new Flash()).AddError(bag, field, message);
        return this;
    }

    public Reply WithErrors(Contracts.ContractValidation errors, string bag = Flash.DefaultBag) =>
        WithErrors(errors, static error => error.Message, bag);

    public Reply WithErrors(
        Contracts.ContractValidation errors,
        Func<Contracts.ValidationError, string> describe,
        string bag = Flash.DefaultBag) {
        ArgumentNullException.ThrowIfNull(errors);
        ArgumentNullException.ThrowIfNull(describe);
        ArgumentException.ThrowIfNullOrEmpty(bag);
        foreach (var error in errors.All)
            WithError(error.Field, describe(error), bag);
        return this;
    }

    public Reply WithInput(params string[] except) {
        ArgumentNullException.ThrowIfNull(except);
        (Outgoing ??= new Flash()).Input(except);
        return this;
    }

    public Reply WithOld(string field, string? value) {
        ArgumentException.ThrowIfNullOrEmpty(field);
        (Outgoing ??= new Flash()).AddOld(field, value);
        return this;
    }

    internal void Materialize(Request request, DiContainer scope) {
        if (Outgoing is { } outgoing) {
            outgoing.Collect(request);
            new CookieAuthority(request).SetCookie(this, Flash.CookieName, outgoing.Encode(), Flash.Options(request));
        }
        if (Pending is not { } pending)
            return;
        Pending = null;
        var authority = new CookieAuthority(request);
        var incoming = authority.Get(Flash.CookieName) is { } raw ? Flash.Decode(raw) : null;
        if (incoming is not null && Outgoing is null)
            ClearCookie(Flash.CookieName, Flash.Options(request));
        var stores = authority.Stores();
        var csrf = Csrf.Enabled ? scope.Get<ICsrf>().Issue(this) : string.Empty;
        var context = RequestContext.Build(request, csrf, incoming, scope.Has<SharedView>() ? scope.Get<SharedView>() : null);
        if (pending.Cache == CacheMode.None) {
            HeaderMap[HeaderNames.CacheControl] = "no-store";
            Payload = Views.Render(pending.View, Context(pending.ViewData, stores, context));
            return;
        }
        var key = RenderCache<Renderer.CachedView>.Key(pending.View, pending.ViewData ?? string.Empty, stores, context);
        if (ViewCache.Instance.TryGet(key, out var hit)) {
            Payload = hit.Html;
            Cached = hit;
            return;
        }
        Payload = Views.Render(pending.View, Context(pending.ViewData, stores, context));
        var view = new Renderer.CachedView(Payload);
        if (pending.Cache == CacheMode.Infinite)
            ViewCache.Instance.SetForever(key, view);
        else
            ViewCache.Instance.Set(key, view);
    }

    private static string Context(string? viewData, string stores, string context) {
        var builder = new StringBuilder("{\"stores\":");
        builder.Append(stores);
        builder.Append(",\"context\":").Append(context);
        if (viewData is not null)
            builder.Append(",\"viewData\":").Append(viewData);
        return builder.Append('}').ToString();
    }

    public static Reply Json<T>(T value, JsonTypeInfo<T> typeInfo) =>
        new(JsonSerializer.SerializeToUtf8Bytes(value, typeInfo), HttpStatus.Ok, ContentType.Json);

    public static Reply Json(ReadOnlySpan<byte> utf8Json) =>
        new(utf8Json.ToArray(), HttpStatus.Ok, ContentType.Json);

    public static Reply Json<T>(T value) where T : IViewData {
        Debug.Assert(value is not null);
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
            value.Write(writer);
        return new Reply(buffer.WrittenSpan.ToArray(), HttpStatus.Ok, ContentType.Json);
    }

    public static Reply Events<T>(IAsyncEnumerable<T> source, TimeSpan? heartbeat = null) where T : IViewData {
        ArgumentNullException.ThrowIfNull(source);
        return Stream(EventStream.Of(source, Heartbeat(heartbeat)));
    }

    public static Reply Events<T>(IAsyncEnumerable<ServerEvent<T>> source, TimeSpan? heartbeat = null) where T : IViewData {
        ArgumentNullException.ThrowIfNull(source);
        return Stream(EventStream.Of(source, Heartbeat(heartbeat)));
    }

    private static TimeSpan Heartbeat(TimeSpan? heartbeat) {
        var every = heartbeat ?? EventStream.DefaultHeartbeat;
        ArgumentOutOfRangeException.ThrowIfLessThan(every, TimeSpan.FromMilliseconds(10), nameof(heartbeat));
        return every;
    }

    private static Reply Stream(IEventPump streamer) {
        var reply = new Reply([], HttpStatus.Ok, ContentType.EventStream) { Streamer = streamer };
        reply.HeaderMap[HeaderNames.CacheControl] = "no-store";
        reply.HeaderMap["X-Accel-Buffering"] = "no";
        return reply;
    }

    public static Reply Action<T>(T value) where T : IViewData {
        Debug.Assert(value is not null);
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
            value.Write(writer);
        return new Reply(buffer.WrittenSpan.ToArray(), HttpStatus.Ok, ContentType.Json);
    }

    public static Reply Binary(byte[] data) {
        ArgumentNullException.ThrowIfNull(data);
        return new Reply(data, HttpStatus.Ok, ContentType.OctetStream);
    }

    public static Reply File(string path) {
        var resolved = Locate(path);
        return new Reply(resolved, HttpStatus.Ok, MimeOf(resolved));
    }

    public static Reply FileDownload(string path, string? downloadName = null) {
        var resolved = Locate(path);
        var name = downloadName is { Length: > 0 } ? downloadName : Path.GetFileName(resolved);
        return new Reply(resolved, HttpStatus.Ok, MimeOf(resolved)).Header(HeaderNames.ContentDisposition, Disposition(name));
    }

    public static void FileBase(string path) {
        ArgumentException.ThrowIfNullOrEmpty(path);
        RootPath = Normalize(path);
    }

    public static Reply Redirect(string location, HttpStatus status = HttpStatus.Found) {
        if (!IsLocalRedirect(location))
            throw new ArgumentException("Redirect target must be a local path starting with '/'; use RedirectExternal for absolute URLs.", nameof(location));
        var reply = new Reply([], status, ContentType.Text);
        reply.HeaderMap[HeaderNames.Location] = GuardHeaderValue(location);
        return reply;
    }

    public static Reply RedirectExternal(string location, HttpStatus status = HttpStatus.Found) {
        ArgumentException.ThrowIfNullOrEmpty(location);
        var reply = new Reply([], status, ContentType.Text);
        reply.HeaderMap[HeaderNames.Location] = GuardHeaderValue(location);
        return reply;
    }

    private static bool IsLocalRedirect(string location) {
        if (string.IsNullOrEmpty(location) || location[0] != '/')
            return false;
        return location.Length == 1 || (location[1] != '/' && location[1] != '\\');
    }

    public static Reply NotModified(string etag, string cacheControl) {
        var reply = new Reply([], HttpStatus.NotModified, ContentType.Text);
        reply.HeaderMap[HeaderNames.ETag] = etag;
        reply.HeaderMap[HeaderNames.CacheControl] = cacheControl;
        return reply;
    }

    internal static Reply AssetFile(
        string filePath, ContentType contentType, string etag, string cacheControl, string? encoding, bool vary) {
        var reply = new Reply(filePath, HttpStatus.Ok, contentType);
        reply.HeaderMap[HeaderNames.ETag] = etag;
        reply.HeaderMap[HeaderNames.CacheControl] = cacheControl;
        if (encoding is not null)
            reply.HeaderMap[HeaderNames.ContentEncoding] = encoding;
        if (vary)
            reply.AppendVary();
        return reply;
    }

    public Reply Status(int code) {
        Code = code;
        return this;
    }

    public Reply Status(HttpStatus status) {
        Code = (int)status;
        return this;
    }

    public Reply Cache() {
        if (Pending is { } pending)
            Pending = pending with { Cache = CacheMode.Ttl };
        return this;
    }

    public Reply InfiniteCache() {
        if (Pending is { } pending)
            Pending = pending with { Cache = CacheMode.Infinite };
        return this;
    }

    public Reply Header(string name, string value) {
        GuardHeaderName(name);
        HeaderMap[name] = GuardHeaderValue(value);
        return this;
    }

    private static void GuardHeaderName(string name) {
        ArgumentException.ThrowIfNullOrEmpty(name);
        if (name.Contains('\r') || name.Contains('\n') || name.Contains('\0'))
            throw new ArgumentException("Header name must not contain line breaks or null bytes.", nameof(name));
    }

    private static string GuardHeaderValue(string value) {
        ArgumentNullException.ThrowIfNull(value);
        if (value.Contains('\r') || value.Contains('\n') || value.Contains('\0'))
            throw new ArgumentException("Header value must not contain line breaks or null bytes.", nameof(value));
        return value;
    }

    public Reply Cookie(string name, string value, CookieOptions? options = null) {
        (CookieList ??= []).Add(CookieAuthority.Serialize(name, value, options));
        return this;
    }

    public Reply ClearCookie(string name, CookieOptions? options = null) {
        var cleared = (options ?? new CookieOptions()) with { MaxAge = 0 };
        (CookieList ??= []).Add(CookieAuthority.Serialize(name, string.Empty, cleared));
        return this;
    }

    internal IReadOnlyList<string> CookieHeaders => CookieList ?? [];

    internal int StatusCode => Code;

    internal byte[] Content => Payload;

    internal string? SourcePath => FilePath;

    internal bool IsFile => FilePath is not null;

    internal bool IsStream => Streamer is not null;

    internal Task PrimeAsync(CancellationToken cancellation) =>
        Streamer is null ? Task.CompletedTask : Streamer.PrimeAsync(cancellation);

    internal ValueTask ReleaseAsync() =>
        Streamer is null ? ValueTask.CompletedTask : Streamer.DisposeAsync();

    internal Renderer.CachedView? Cached { get; private set; }

    internal void ApplyEncoding(byte[] encoded, string encoding) {
        Payload = encoded;
        HeaderMap[HeaderNames.ContentEncoding] = encoding;
        AppendVary();
    }

    internal void AppendVary() {
        if (!HeaderMap.TryGetValue(HeaderNames.Vary, out var existing)) {
            HeaderMap[HeaderNames.Vary] = HeaderNames.AcceptEncoding;
            return;
        }
        if (existing.Contains(HeaderNames.AcceptEncoding, StringComparison.OrdinalIgnoreCase))
            return;
        HeaderMap[HeaderNames.Vary] = $"{existing}, {HeaderNames.AcceptEncoding}";
    }

    internal string? HeaderValue(string name) => HeaderMap.GetValueOrDefault(name);

    internal IReadOnlyList<string> SetCookies => CookieList ?? [];

    internal async Task WriteTo(
        IHttpResponseFeature response, IHttpResponseBodyFeature body, bool head, CancellationToken cancellationToken) {
        response.StatusCode = Code;
        foreach (var (name, value) in HeaderMap)
            response.Headers[name] = value;
        if (CookieList is not null)
            response.Headers.SetCookie = CookieList.ToArray();

        var noBody = Code == 304 || Code == 204 || Code < 200;

        if (Streamer is not null) {
            if (noBody || head) {
                await Streamer.DisposeAsync();
                return;
            }

            body.DisableBuffering();
            await body.StartAsync(cancellationToken);
            await Streamer.PumpAsync(body.Writer, cancellationToken);
            await body.Writer.FlushAsync(cancellationToken);
            return;
        }

        if (FilePath is not null) {
            if (!noBody)
                response.Headers.ContentLength = new FileInfo(FilePath).Length;
            if (!noBody && !head)
                await body.SendFileAsync(FilePath, 0, null, cancellationToken);
            return;
        }

        if (!noBody)
            response.Headers.ContentLength = Payload.Length;
        if (!noBody && !head)
            await body.Writer.WriteAsync(Payload, cancellationToken);
    }

    private static string Locate(string path) {
        var resolved = Path.GetFullPath(path, RootPath);
        if (!Within(resolved, RootPath) || !System.IO.File.Exists(resolved))
            throw new NotFoundException();
        return resolved;
    }

    private static string Normalize(string path) =>
        Path.TrimEndingDirectorySeparator(Path.GetFullPath(path));

    private static bool Within(string target, string root) =>
        target == root || target.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal);

    internal static ContentType MimeOf(string path) =>
        MimeTypes.GetValueOrDefault(Path.GetExtension(path).ToLowerInvariant(), ContentType.OctetStream);

    private static string Disposition(string name) {
        var fallback = name.Replace("\"", string.Empty).Replace("\r", string.Empty).Replace("\n", string.Empty);
        return $"attachment; filename=\"{fallback}\"; filename*=UTF-8''{Uri.EscapeDataString(name)}";
    }

    private enum CacheMode : byte {
        None,
        Ttl,
        Infinite,
    }

    private readonly record struct PendingRender(string View, string? ViewData, CacheMode Cache);
}
