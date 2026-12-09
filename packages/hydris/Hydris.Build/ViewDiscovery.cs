using System.Text.RegularExpressions;

namespace Hydris.Build;

public readonly record struct View(string Key, string Source, string? Export, bool Exists);

internal static partial class ViewDiscovery {
    [GeneratedRegex(@"Reply\s*\.\s*View\s*\(\s*""([^""]+)""")]
    private static partial Regex ViewCall();

    [GeneratedRegex(@"\.\s*DefaultDocument\s*\(\s*""([^""]+)""")]
    private static partial Regex DefaultDocumentCall();

    private static readonly string[] SkipSegments = ["obj", "bin", "node_modules", ".git"];

    public static IReadOnlyList<View> Scan(string root, string viewsRoot) {
        ArgumentException.ThrowIfNullOrEmpty(root);
        ArgumentException.ThrowIfNullOrEmpty(viewsRoot);
        var keys = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var file in Sources(root)) {
            foreach (Match match in ViewCall().Matches(File.ReadAllText(file)))
                keys.Add(match.Groups[1].Value);
        }

        return [.. keys.Select(key => Resolve(key, viewsRoot))];
    }

    public static IReadOnlyList<View> ScanDefaultDocuments(string root, string viewsRoot) {
        ArgumentException.ThrowIfNullOrEmpty(root);
        ArgumentException.ThrowIfNullOrEmpty(viewsRoot);
        var keys = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var file in Sources(root)) {
            foreach (Match match in DefaultDocumentCall().Matches(File.ReadAllText(file)))
                keys.Add(match.Groups[1].Value);
        }

        return [.. keys.Select(key => Resolve(key, viewsRoot))];
    }

    private static View Resolve(string key, string viewsRoot) {
        var at = key.IndexOf('@', StringComparison.Ordinal);
        var filePart = at < 0 ? key : key[..at];
        var export = at < 0 ? null : key[(at + 1)..];
        var source = Path.Combine(viewsRoot, filePart.Replace('/', Path.DirectorySeparatorChar) + ".ts");
        return new View(key, source, export, File.Exists(source));
    }

    private static IEnumerable<string> Sources(string root) {
        foreach (var file in Directory.EnumerateFiles(root, "*.cs"))
            yield return file;
        foreach (var dir in Directory.EnumerateDirectories(root)) {
            if (SkipSegments.Contains(Path.GetFileName(dir)) || IsProject(dir))
                continue;
            foreach (var file in Sources(dir))
                yield return file;
        }
    }

    private static bool IsProject(string dir) =>
        Directory.EnumerateFiles(dir, "*.csproj").Any();
}
