using Hydris.Build;

namespace Hydris.Tests;

public sealed class FeedEmitTests {
    private const string Fixture = """
        namespace Feeds;

        [ViewData]
        public sealed partial record Pulse(int Count, string Label);

        [Handler]
        public sealed class Live {
            [Events("/live/:room")]
            public async IAsyncEnumerable<Pulse> Room(string room, int? since, string? lastEventId, CancellationToken cancellation) {
                yield break;
            }

            [Events("/live/all")]
            public async IAsyncEnumerable<ServerEvent<Pulse>> Everything([EnumeratorCancellation] System.Threading.CancellationToken cancellation) {
                yield break;
            }

            [Post("/live/:room/kick")]
            [Action]
            public async Task<Reply> Kick(string room, global::System.Threading.CancellationToken cancellation) => Reply.Action<Pulse>(new(1, room));

            [Events("/live/bad")]
            public Reply NotAStream() => Reply.Text("x");
        }
        """;

    private static Dictionary<string, string> Emit() {
        var temp = Directory.CreateTempSubdirectory("hydris-feed-emit");
        try {
            File.WriteAllText(Path.Combine(temp.FullName, "Live.cs"), Fixture);
            ContractEmit.Run(temp.FullName, temp.FullName);
            var dir = Path.Combine(temp.FullName, "Views", "actions");
            return Directory.EnumerateFiles(dir, "*.ts").ToDictionary(file => Path.GetFileName(file), File.ReadAllText);
        } finally {
            temp.Delete(true);
        }
    }

    [Fact]
    public void EmitsOneClientPerFeedAndSkipsNonStreams() {
        var files = Emit();

        Assert.Equal(["everything.ts", "index.ts", "kick.ts", "room.ts"], files.Keys.Order(StringComparer.Ordinal));
    }

    [Fact]
    public void FeedClientTypesTheViewDataAndBindsRouteAndQuery() {
        var room = Emit()["room.ts"];

        Assert.Contains("export type Pulse = {\n    count: number;\n    label: string;\n};", room.ReplaceLineEndings("\n"));
        Assert.Contains("export type RoomArgs = { room: string; since?: number };", room);
        Assert.Contains("export type RoomFeed = EventFeed<Pulse>;", room);
        Assert.Contains("export const room = (args: RoomArgs): RoomFeed => {", room);
        Assert.Contains("`/live/${encodeURIComponent(String(args.room))}`", room);
        Assert.Contains("setParam(query, 'since', args.since);", room);
        Assert.Contains("stop = openFeed(feed, target);", room);
        Assert.DoesNotContain("lastEventId", room);
        Assert.DoesNotContain("cancellation", room);
    }

    [Fact]
    public void ServerEventWrapperIsUnwrappedAndParameterlessFeedTakesNoArgs() {
        var all = Emit()["everything.ts"];

        Assert.Contains("export type EverythingFeed = EventFeed<Pulse>;", all);
        Assert.Contains("export const everything = (): EverythingFeed => {", all);
        Assert.Contains("stop = openFeed(feed, '/live/all');", all);
        Assert.DoesNotContain("setParam", all);
    }

    [Fact]
    public void ActionsNeverExposeTheCancellationToken() {
        var kick = Emit()["kick.ts"];

        Assert.Contains("export type KickArgs = { room: string };", kick);
        Assert.DoesNotContain("cancellation", kick);
        Assert.Contains("this.data = (await response.json()) as Pulse;", kick);
    }

    [Fact]
    public void IndexCarriesTheFeedRuntime() {
        var index = Emit()["index.ts"];

        Assert.Contains("export type EventFeed<T> = {", index);
        Assert.Contains("export const openFeed = <T>(feed: EventFeed<T>, url: string): (() => void) => {", index);
        Assert.Contains("if (typeof EventSource === 'undefined') return () => {};", index);
    }
}
