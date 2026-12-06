using System.Text.Json;
using Hydris.Build;
using Hydris.Build.Pipeline;
using Xunit;

namespace Hydris.Tests;

public sealed class BuildStepTests : IDisposable {
    private readonly DirectoryInfo Root = Directory.CreateTempSubdirectory("hydris-build-steps");

    public void Dispose() => Root.Delete(true);

    private BuildContext Context() {
        var context = new BuildContext(new BuildOptions(Root.FullName, Root.FullName, Optimise: false, Minify: false, Jobs: 2));
        Directory.CreateDirectory(context.Temp);
        return context;
    }

    private string Fake(string name, string reply, int exit = 0) {
        var replyFile = Path.Combine(Root.FullName, $"{name}.reply");
        var jobFile = Path.Combine(Root.FullName, $"{name}.job");
        File.WriteAllText(replyFile, reply);
        if (OperatingSystem.IsWindows()) {
            var command = Path.Combine(Root.FullName, $"{name}.cmd");
            File.WriteAllText(command, $"@echo off\r\nfindstr \"^\" > \"{jobFile}\"\r\ntype \"{replyFile}\"\r\nexit /b {exit}\r\n");
            return command;
        }

        var script = Path.Combine(Root.FullName, name);
        File.WriteAllText(script, $"#!/bin/sh\ncat > \"{jobFile}\"\ncat \"{replyFile}\"\nexit {exit}\n");
        File.SetUnixFileMode(script, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        return script;
    }

    private JsonElement Job(string name) =>
        JsonDocument.Parse(File.ReadAllText(Path.Combine(Root.FullName, $"{name}.job"))).RootElement;

    private static View View(string key, string source, string? export = null) => new(key, source, export, true);

    [Fact]
    public async Task EntriesAreWrittenToTheTempFolderAndHandedToTheBundles() {
        var context = Context();
        context.Compiler = Fake("compiler", """[{"key":"Views/Home","ssr":"ssr entry","client":"client entry"}]""");
        context.Views = [View("Views/Home", "/app/Views/Home.ts", "Home")];
        context.Document = View("Views/Document", "/app/Views/Document.ts");
        context.Reset = "/app/Views/Scss/reset.scss";

        await new EntriesStep().RunAsync(context, CancellationToken.None);

        var job = Job("compiler");
        Assert.Equal("Views/Home", job.GetProperty("views")[0].GetProperty("key").GetString());
        Assert.Equal("Home", job.GetProperty("views")[0].GetProperty("export").GetString());
        Assert.Equal("/app/Views/Document.ts", job.GetProperty("document").GetProperty("source").GetString());
        Assert.Equal("/app/Views/Scss/reset.scss", job.GetProperty("reset").GetString());

        var entry = Assert.Single(context.Entries);
        Assert.Equal("Views_Home.client", entry.Name);
        Assert.Equal("ssr entry", File.ReadAllText(entry.SsrPath));
        Assert.Equal("client entry", File.ReadAllText(entry.ClientPath));
        Assert.Equal("ssr entry", context.Ssr[entry.SsrPath].Code);
        Assert.Equal("client entry", context.Hydrate[entry.ClientPath].Code);
    }

    [Fact]
    public async Task AFailedEntriesCallFailsTheStep() {
        var context = Context();
        context.Compiler = Fake("compiler", string.Empty, exit: 1);
        context.Views = [View("Views/Home", "/app/Views/Home.ts")];

        var error = await Assert.ThrowsAsync<BuildFailedException>(() => new EntriesStep().RunAsync(context, CancellationToken.None).AsTask());
        Assert.Equal("generating view entries failed", error.Message);
    }

    [Fact]
    public async Task CompileSendsBothModesAndKeepsTheirModules() {
        var context = Context();
        Directory.CreateDirectory(Path.Combine(Root.FullName, "Views"));
        var home = Path.Combine(Root.FullName, "Views", "Home.ts");
        File.WriteAllText(home, "export class Home {}");
        File.WriteAllText(Path.Combine(Root.FullName, "Views", "Home.d.ts"), "export {}");
        var reply = $$"""[{"path":{{JsonSerializer.Serialize(home)}},"code":"compiled","compiled":true,"meta":[],"inlined":0}]""";
        context.Compiler = Fake("compiler", reply);

        await new CompileStep().RunAsync(context, CancellationToken.None);

        Assert.Equal("compiled", context.Ssr[home].Code);
        Assert.Equal("compiled", context.Hydrate[home].Code);
        var files = Job("compiler").GetProperty("files");
        Assert.Equal(home, Assert.Single(files.EnumerateArray()).GetProperty("path").GetString());
    }

    [Fact]
    public async Task SsrBundlesAreWrittenPerView() {
        var context = Context();
        context.Bun = Fake("bun", $$"""[{"success":true,"logs":[],"loaded":[{{JsonSerializer.Serialize(Path.GetFullPath("/tmp/home.entry.ts"))}}],"outputs":[{"path":null,"kind":"entry-point","text":"var view;"}]}]""");
        context.Compiler = "/opt/elemix-compiler";
        context.Entries = [new PreparedEntry("Views/Home", "Views_Home.client", "/tmp/home.entry.ts", "/tmp/home.client.ts")];
        context.Ssr["/tmp/home.entry.ts"] = new CompiledModule("/tmp/home.entry.ts", "entry", false, [], 0);

        await new SsrBundleStep().RunAsync(context, CancellationToken.None);

        var output = Path.Combine(Root.FullName, "ssr", "Views", "Home.js");
        Assert.Equal("var view;", File.ReadAllText(output));
        Assert.Equal([output], context.SsrBundles);
        Assert.True(context.Bundled.ContainsKey(Path.GetFullPath("/tmp/home.entry.ts")));
        var job = Job("bun");
        Assert.Equal("ssr", job.GetProperty("mode").GetString());
        Assert.Equal("/opt/elemix-compiler", job.GetProperty("compiler").GetString());
        Assert.Equal("entry", job.GetProperty("modules").GetProperty("/tmp/home.entry.ts").GetString());
        var build = job.GetProperty("builds")[0];
        Assert.Equal("iife", build.GetProperty("format").GetString());
        Assert.True(build.GetProperty("minifySyntax").GetBoolean());
        Assert.True(File.Exists(Path.Combine(context.Temp, "bundle.ts")));
    }

    [Fact]
    public async Task AFailedSsrBundleReportsTheViewAndBunLogs() {
        var context = Context();
        context.Bun = Fake("bun", """[{"success":false,"logs":["Could not resolve ./Missing"],"outputs":[]}]""");
        context.Entries = [new PreparedEntry("Views/Home", "Views_Home.client", "/tmp/home.entry.ts", "/tmp/home.client.ts")];

        await new SsrBundleStep().RunAsync(context, CancellationToken.None);

        Assert.Equal(["ssr Views/Home failed\nCould not resolve ./Missing"], context.Errors);
        Assert.Empty(context.SsrBundles);
    }

    [Fact]
    public async Task ClientBundlesWriteTheManifest() {
        var context = Context();
        var clientDir = Path.Combine(Root.FullName, "public", "_elemix");
        var reply = $$"""
            [{"success":true,"logs":[],"outputs":[
                {"path":{{JsonSerializer.Serialize(Path.Combine(clientDir, "Views_Home.client-a1b2.js"))}},"kind":"entry-point"},
                {"path":{{JsonSerializer.Serialize(Path.Combine(clientDir, "chunk-c3d4.js"))}},"kind":"chunk"}
            ]}]
            """;
        context.Bun = Fake("bun", reply);
        context.Entries = [new PreparedEntry("Views/Home", "Views_Home.client", "/tmp/home.entry.ts", "/tmp/home.client.ts")];

        await new ClientBundleStep().RunAsync(context, CancellationToken.None);

        var manifest = JsonDocument.Parse(File.ReadAllText(Path.Combine(clientDir, "manifest.json"))).RootElement;
        Assert.Equal("Views_Home.client-a1b2.js", manifest.GetProperty("Views/Home").GetString());
        Assert.Equal(2, context.HydrationBundles);
        var build = Job("bun").GetProperty("builds")[0];
        Assert.Equal("esm", build.GetProperty("format").GetString());
        Assert.True(build.GetProperty("splitting").GetBoolean());
        Assert.True(build.GetProperty("hashed").GetBoolean());
        Assert.Equal(clientDir, build.GetProperty("outdir").GetString());
    }

    [Fact]
    public async Task AFailedClientBuildFailsTheStep() {
        var context = Context();
        context.Bun = Fake("bun", """[{"success":false,"logs":["boom"],"outputs":[]}]""");
        context.Entries = [new PreparedEntry("Views/Home", "Views_Home.client", "/tmp/home.entry.ts", "/tmp/home.client.ts")];

        var error = await Assert.ThrowsAsync<BuildFailedException>(() => new ClientBundleStep().RunAsync(context, CancellationToken.None).AsTask());
        Assert.Equal("client build failed\nboom", error.Message);
    }

    [Fact]
    public async Task AMissingToolIsAClearError() {
        var context = Context();
        context.Compiler = Path.Combine(Root.FullName, "no-such-compiler");
        context.Views = [View("Views/Home", "/app/Views/Home.ts")];

        var error = await Assert.ThrowsAsync<BuildFailedException>(() => new EntriesStep().RunAsync(context, CancellationToken.None).AsTask());
        Assert.StartsWith("failed to start", error.Message);
    }
}
