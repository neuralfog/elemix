using System.Diagnostics;
using System.Text.Json;

namespace Hydris.Http;

public sealed class SharedView {
    private IViewData? Value;

    public void Set<T>(T value) where T : IViewData {
        Debug.Assert(value is not null);
        Value = value;
    }

    internal void Write(Utf8JsonWriter writer) {
        if (Value is null)
            return;
        writer.WritePropertyName("shared");
        Value.Write(writer);
    }
}
