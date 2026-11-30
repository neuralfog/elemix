namespace Hydris.Dev;

internal static class ProjectRoot {
    internal static string? Find(string output) {
        var configured = Environment.GetEnvironmentVariable("HYDRIS_DEV_ROOT");
        if (!string.IsNullOrEmpty(configured))
            return Path.GetFullPath(configured);

        for (var dir = new DirectoryInfo(output); dir is not null; dir = dir.Parent) {
            if (dir.EnumerateFiles("*.csproj").Any())
                return dir.FullName;
        }
        return null;
    }
}
