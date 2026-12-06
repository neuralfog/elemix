using System.ComponentModel;
using System.Diagnostics;

namespace Hydris.Build.Pipeline;

internal readonly record struct ProcessResult(int ExitCode, string Output);

internal static class ProcessCall {
    public static async Task<ProcessResult> RunAsync(
        string file,
        IReadOnlyList<string> arguments,
        string input,
        string workingDirectory,
        CancellationToken cancellationToken,
        bool echoErrors = true) {
        var info = new ProcessStartInfo(file) {
            UseShellExecute = false,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            WorkingDirectory = workingDirectory,
        };
        foreach (var argument in arguments)
            info.ArgumentList.Add(argument);

        Process process;
        try {
            process = Process.Start(info) ?? throw new BuildFailedException($"failed to start {file}");
        } catch (Win32Exception) {
            throw new BuildFailedException($"failed to start {file} (is it installed and on PATH?)");
        }

        using (process) {
            process.ErrorDataReceived += (_, e) => {
                if (echoErrors && e.Data is not null)
                    Console.Error.WriteLine(e.Data);
            };
            process.BeginErrorReadLine();

            var output = process.StandardOutput.ReadToEndAsync(cancellationToken);
            try {
                await process.StandardInput.WriteAsync(input.AsMemory(), cancellationToken);
                process.StandardInput.Close();
            } catch (IOException) when (process.HasExited || process.WaitForExit(1000)) {
                return new ProcessResult(process.ExitCode, await output);
            }

            try {
                var text = await output;
                await process.WaitForExitAsync(cancellationToken);
                return new ProcessResult(process.ExitCode, text);
            } catch (OperationCanceledException) {
                if (!process.HasExited)
                    process.Kill(entireProcessTree: true);
                throw;
            }
        }
    }
}
