using System.Buffers;
using System.Buffers.Text;
using System.Text.Json;

namespace Hydris.Http;

internal sealed class Flash {
    internal const string CookieName = "hydris_flash";
    internal const string DefaultBag = "default";
    private const int MaxValueLength = 1000;
    private const int MaxEncodedLength = 3800;
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    private bool KeepInput;
    private HashSet<string>? Except;

    public Dictionary<string, Dictionary<string, string>> Errors { get; } = new(StringComparer.Ordinal);
    public Dictionary<string, string> Old { get; } = new(StringComparer.Ordinal);

    public void AddError(string bag, string field, string message) {
        if (!Errors.TryGetValue(bag, out var fields))
            Errors[bag] = fields = new Dictionary<string, string>(StringComparer.Ordinal);
        fields.TryAdd(field, message);
    }

    public void AddOld(string field, string? value) {
        if (string.IsNullOrEmpty(value))
            return;
        Old[field] = value.Length > MaxValueLength ? value[..MaxValueLength] : value;
    }

    public void Input(IEnumerable<string> except) {
        KeepInput = true;
        Except ??= new HashSet<string>(StringComparer.Ordinal);
        foreach (var field in except)
            Except.Add(field);
    }

    public void Collect(Request request) {
        if (!KeepInput || request.Form is not { } form)
            return;
        foreach (var (field, value) in form) {
            if (Old.ContainsKey(field) || IsSecret(field) || (Except?.Contains(field) ?? false))
                continue;
            AddOld(field, value);
        }
    }

    private static bool IsSecret(string field) =>
        field == Csrf.FieldName || field.Contains("password", StringComparison.OrdinalIgnoreCase);

    public string Encode() {
        var encoded = Base64Url.EncodeToString(Json(true));
        return encoded.Length <= MaxEncodedLength ? encoded : Base64Url.EncodeToString(Json(false));
    }

    private byte[] Json(bool withOld) {
        var buffer = new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer)) {
            writer.WriteStartObject();
            Write(writer, withOld);
            writer.WriteEndObject();
        }
        return buffer.WrittenSpan.ToArray();
    }

    public void Write(Utf8JsonWriter writer, bool withOld = true) {
        writer.WriteStartObject("errors");
        foreach (var (bag, fields) in Errors) {
            writer.WriteStartObject(bag);
            foreach (var (field, message) in fields)
                writer.WriteString(field, message);
            writer.WriteEndObject();
        }
        writer.WriteEndObject();
        writer.WriteStartObject("old");
        if (withOld) {
            foreach (var (field, value) in Old)
                writer.WriteString(field, value);
        }
        writer.WriteEndObject();
    }

    public static Flash? Decode(string raw) {
        try {
            var reader = new Utf8JsonReader(Base64Url.DecodeFromChars(raw));
            if (!reader.Read() || reader.TokenType != JsonTokenType.StartObject)
                return null;
            var flash = new Flash();
            while (reader.Read() && reader.TokenType == JsonTokenType.PropertyName) {
                var name = reader.GetString();
                reader.Read();
                switch (name) {
                    case "errors":
                        Expect(ref reader);
                        while (reader.Read() && reader.TokenType == JsonTokenType.PropertyName) {
                            var bag = reader.GetString()!;
                            reader.Read();
                            Expect(ref reader);
                            while (reader.Read() && reader.TokenType == JsonTokenType.PropertyName) {
                                var field = reader.GetString()!;
                                reader.Read();
                                flash.AddError(bag, field, reader.GetString() ?? string.Empty);
                            }
                        }
                        break;
                    case "old":
                        Expect(ref reader);
                        while (reader.Read() && reader.TokenType == JsonTokenType.PropertyName) {
                            var field = reader.GetString()!;
                            reader.Read();
                            flash.AddOld(field, reader.GetString());
                        }
                        break;
                    default:
                        reader.Skip();
                        break;
                }
            }
            return flash;
        } catch (Exception error) when (error is JsonException or FormatException or InvalidOperationException) {
            return null;
        }
    }

    private static void Expect(ref Utf8JsonReader reader) {
        if (reader.TokenType != JsonTokenType.StartObject)
            throw new JsonException();
    }

    public static CookieOptions Options(Request request) => new() {
        Path = "/",
        HttpOnly = true,
        Secure = request.Protocol == "https",
        SameSite = SameSiteMode.Lax,
        MaxAge = (int)Lifetime.TotalSeconds,
    };
}
