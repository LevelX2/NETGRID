using System.Diagnostics;
using Microsoft.Win32;
using Netgrid.Windows;

namespace Netgrid.Launcher;

internal static class Program
{
    private const string MutexName = @"Global\LevelX2.NETGRID.Launcher.V1";

    [STAThread]
    private static int Main(string[] args) => RunAsync(args).GetAwaiter().GetResult();

    // C# synthesizes an unannotated entry point for an async Main. Keep the
    // real Windows entry point synchronous so native SaveFileDialog/OLE calls
    // run on STA. The interactive branch below reaches Application.Run without
    // awaiting; only the separate headless branches yield before returning.
    private static async Task<int> RunAsync(string[] args)
    {
        if (args.Length == 2 && args[0] == "--audit-localization")
        {
            await File.WriteAllTextAsync(Path.GetFullPath(args[1]), System.Text.Json.JsonSerializer.Serialize(UiText.Audit));
            return 0;
        }
        var options = LauncherOptions.Parse(args);
        if (options.DiagnosticOutput is not null)
        {
            try
            {
                await using var runtime = LauncherRuntime.Load(options);
                DiagnosticsExporter.Export(runtime, options.DiagnosticOutput);
                return 0;
            }
            catch
            {
                return 2;
            }
        }
        if (options.UpdateCheckApi is not null)
        {
            try
            {
                using var http = UpdateDiscovery.CreateHttpClient();
                var result = await UpdateDiscovery.CheckAsync(http, new Uri(options.UpdateCheckApi), options.CurrentVersionOverride!, options.AllowPrereleaseOverride);
                await File.WriteAllTextAsync(options.UpdateCheckOutput!, System.Text.Json.JsonSerializer.Serialize(result));
                return 0;
            }
            catch (Exception exception)
            {
                await File.WriteAllTextAsync(options.UpdateCheckOutput!, System.Text.Json.JsonSerializer.Serialize(new { ok = false, error = exception.Message }));
                return 2;
            }
        }
        if (options.HeadlessSmoke)
        {
            try
            {
                await using var runtime = LauncherRuntime.Load(options);
                await runtime.StartAsync();
                await runtime.VerifyRecoveryPolicyAsync();
                await runtime.StopAsync();
                return 0;
            }
            catch
            {
                return 2;
            }
        }
        if (options.HeadlessVerify)
            return await HeadlessVerification.RunAsync(options);

        try
        {
            if (InstallationGate.IsCurrentProcessBlocked(options.ResolveProgramRoot()))
            {
                MessageBox.Show(UiText.Get("launcher.installation.busy"), "NETGRID", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 2;
            }
        }
        catch (Exception)
        {
            MessageBox.Show(UiText.Get("launcher.installation.guard_failed"), "NETGRID", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 2;
        }

        using var mutex = new Mutex(initiallyOwned: true, MutexName, out var ownsMutex);
        if (!ownsMutex)
        {
            if (options.OpenMaintenance) OpenMaintenance(options.ResolveProgramRoot(), options.ResolveMaintenanceUrl());
            else OpenUrl(options.ResolveWebUrl());
            return 0;
        }

        ApplicationConfiguration.Initialize();
        using var context = new TrayApplicationContext(options);
        Application.Run(context);
        mutex.ReleaseMutex();
        return context.ExitCode;
    }

    internal static void OpenMaintenance(string programRoot, string url)
    {
        try
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var address) || !address.IsLoopback || address.Scheme is not ("http" or "https"))
                throw new InvalidOperationException("maintenance_loopback_required");
            using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
            using var key = machine.OpenSubKey(@"SOFTWARE\LevelX2\NETGRID", writable: false);
            var registered = key?.GetValue("InstallDirectory") as string;
            if (string.IsNullOrWhiteSpace(registered) || !Path.IsPathFullyQualified(registered) ||
                !string.Equals(Path.TrimEndingDirectorySeparator(Path.GetFullPath(programRoot)), Path.TrimEndingDirectorySeparator(Path.GetFullPath(registered)), StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("first_run_registration_mismatch");
            var executable = Path.Combine(programRoot, "NETGRID.FirstRun.exe");
            if (!File.Exists(executable)) throw new FileNotFoundException();
            Process Start(string argument) => InstallationLaunchFence.Execute(programRoot, () =>
            {
                if (InstallationGate.IsCurrentProcessBlocked(programRoot)) throw new InvalidOperationException("installation_busy");
                var start = new ProcessStartInfo(executable) { UseShellExecute = false, CreateNoWindow = true };
                start.ArgumentList.Add(argument);
                return Process.Start(start) ?? throw new InvalidOperationException("first_run_start_failed");
            });
            using var status = Start("--check-registered-status");
            if (!status.WaitForExit(20_000))
            {
                status.Kill(entireProcessTree: true);
                throw new InvalidOperationException("first_run_status_timeout");
            }
            if (status.ExitCode == 0) OpenUrl(url);
            else if (status.ExitCode == 1)
            {
                using var firstRun = Start("--post-install");
            }
            else throw new InvalidOperationException("first_run_status_failed");
        }
        catch
        {
            MessageBox.Show(UiText.Get("launcher.maintenance.setup_error"), "NETGRID", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    internal static void OpenUrl(string url)
    {
        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
    }
}
