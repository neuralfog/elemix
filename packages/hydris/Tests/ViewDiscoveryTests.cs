using Hydris.Build;
using Xunit;

namespace Hydris.Tests;

public sealed class ViewDiscoveryTests {
    private static IReadOnlyList<View> Scan(params (string Path, string Content)[] files) {
        var temp = Directory.CreateTempSubdirectory("hydris-view-discovery");
        try {
            foreach (var (path, content) in files) {
                Directory.CreateDirectory(Path.Combine(temp.FullName, Path.GetDirectoryName(path) ?? string.Empty));
                File.WriteAllText(Path.Combine(temp.FullName, path), content);
            }

            return [.. ViewDiscovery.ScanDefaultDocuments(temp.FullName, temp.FullName)
                .Select(view => view with { Source = Path.GetRelativePath(temp.FullName, view.Source) })];
        } finally {
            temp.Delete(true);
        }
    }

    [Fact]
    public void FindsTheDefaultDocumentAndResolvesItsSource() {
        var documents = Scan(
            ("Program.cs", "var app = new Hydris.App();\napp.DefaultDocument(\"Views/Document\");\n"),
            ("Views/Document.ts", "export class AppDocument {}"));

        var document = Assert.Single(documents);
        Assert.Equal("Views/Document", document.Key);
        Assert.Equal(Path.Combine("Views", "Document.ts"), document.Source);
        Assert.Null(document.Export);
        Assert.True(document.Exists);
    }

    [Fact]
    public void ReadsTheExportAfterTheAtSign() {
        var document = Assert.Single(Scan(
            ("Program.cs", "app.DefaultDocument(\"Views/Layouts@SiteDocument\");"),
            ("Views/Layouts.ts", "export class SiteDocument {}")));

        Assert.Equal(Path.Combine("Views", "Layouts.ts"), document.Source);
        Assert.Equal("SiteDocument", document.Export);
    }

    [Fact]
    public void AcceptsWhitespaceAndChainedCalls() {
        var document = Assert.Single(Scan(
            ("Program.cs", "new Hydris.App()\n    .Compression()\n    . DefaultDocument ( \"Views/Document\" );")));

        Assert.Equal("Views/Document", document.Key);
    }

    [Fact]
    public void ReportsAMissingSource() {
        var document = Assert.Single(Scan(("Program.cs", "app.DefaultDocument(\"Views/Missing\");")));

        Assert.False(document.Exists);
    }

    [Fact]
    public void FindsNothingWhenNoDefaultDocumentIsSet() {
        Assert.Empty(Scan(("Program.cs", "var app = new Hydris.App();\napp.Compression();\n")));
    }

    [Fact]
    public void ListsEveryDistinctDocumentSoTheBuildCanRejectDuplicates() {
        var documents = Scan(
            ("Program.cs", "app.DefaultDocument(\"Views/One\");"),
            ("Other.cs", "app.DefaultDocument(\"Views/Two\");\napp.DefaultDocument(\"Views/One\");"));

        Assert.Equal(["Views/One", "Views/Two"], documents.Select(d => d.Key));
    }

    [Fact]
    public void SkipsBuildOutputFolders() {
        Assert.Empty(Scan(
            ("bin/Debug/Program.cs", "app.DefaultDocument(\"Views/Document\");"),
            ("obj/Generated.cs", "app.DefaultDocument(\"Views/Document\");")));
    }

    [Fact]
    public void SkipsNestedProjects() {
        var documents = Scan(
            ("Program.cs", "app.DefaultDocument(\"Views/AppDocument\");"),
            ("Views/AppDocument.ts", "export class AppDocument {}"),
            ("tools/Kit/Kit.csproj", "<Project />"),
            ("tools/Kit/Program.cs", "app.DefaultDocument(\"Views/KitDocument\");"),
            ("Server/Handlers/Home.cs", "class Home {}"));

        Assert.Equal("Views/AppDocument", Assert.Single(documents).Key);
    }

    [Fact]
    public void ScansANestedProjectWhenItIsTheRoot() {
        var temp = Directory.CreateTempSubdirectory("hydris-view-discovery");
        try {
            var kit = Path.Combine(temp.FullName, "Kit");
            Directory.CreateDirectory(kit);
            File.WriteAllText(Path.Combine(kit, "Kit.csproj"), "<Project />");
            File.WriteAllText(Path.Combine(kit, "Program.cs"), "app.DefaultDocument(\"Views/KitDocument\");");

            Assert.Equal("Views/KitDocument", Assert.Single(ViewDiscovery.ScanDefaultDocuments(kit, temp.FullName)).Key);
        } finally {
            temp.Delete(true);
        }
    }
}
