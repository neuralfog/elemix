using System.Text.Json;
using Hydris.Http;
using Hydris.Routing;
using Microsoft.AspNetCore.Http;

namespace Hydris.Tests;

public sealed class SharedViewTests {
    private sealed class SharedUser(string name) : IViewData {
        public void Write(Utf8JsonWriter writer) {
            writer.WriteStartObject();
            writer.WriteString("name", name);
            writer.WriteEndObject();
        }
    }

    private static Request Get() =>
        new(Method.Get, "/", new Dictionary<string, string>(), new HeaderDictionary());

    [Fact]
    public void ContextCarriesWhatWasShared() {
        var shared = new SharedView();
        shared.Set(new SharedUser("Ada"));
        Assert.Contains("\"shared\":{\"name\":\"Ada\"}", RequestContext.Build(Get(), "masked", shared: shared));
    }

    [Fact]
    public void ContextLeavesSharedOutWhenNothingWasShared() =>
        Assert.DoesNotContain("\"shared\"", RequestContext.Build(Get(), "masked", shared: new SharedView()));

    [Fact]
    public void TheLastValueSharedWins() {
        var shared = new SharedView();
        shared.Set(new SharedUser("Ada"));
        shared.Set(new SharedUser("Grace"));
        Assert.Contains("\"shared\":{\"name\":\"Grace\"}", RequestContext.Build(Get(), "masked", shared: shared));
    }
}
