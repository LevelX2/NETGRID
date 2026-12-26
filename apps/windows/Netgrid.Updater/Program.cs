using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Win32;
using Netgrid.Windows;

namespace Netgrid.Updater;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length > 0 && args[0] == "--msi-data") return MsiDataEntry.Run(args);
        try
        {
            if (args.Length == 2 && args[0] == "--audit-localization")
            {
                File.WriteAllText(Path.GetFullPath(args[1]), JsonSerializer.Serialize(UiText.Audit));
                return 0;
            }
            if (args.Length == 2 && args[0] == "--audit-contract")
            {
                File.WriteAllText(Path.GetFullPath(args[1]), JsonSerializer.Serialize(new
                {
                    schemaVersion = "netgrid-update-transaction-v1",
                    source = "github-releases-only",
                    requiresExplicitConsent = true,
                    requiresBoundParentAndProceed = true,
                    holdsLeaseThroughBackupAndHealth = true,
                    backupScope = "full-live-data-root",
                    protectedFilesPolicy = "verify-never-overwrite",
                    requiresProtectedRecoveryBinding = true,
                    restartsAsOriginalUnelevatedUser = true,
                    blocksActiveMatches = true,
                    reverifiesSetupAfterLauncherExit = true,
                    stages = new[] { "verified-download", "controlled-stop", "verified-backup", "msi-major-upgrade", "post-install-health", "program-and-data-rollback", "restart" },
                    failureState = "safely-stopped",
                }));
                return 0;
            }
            if (args.Length == 3 && args[0] == "--verify-artifact")
            {
                var actual = UpdateTransaction.HashSetup(Path.GetFullPath(args[1]));
                return actual.Equals(args[2], StringComparison.OrdinalIgnoreCase) ? 0 : 2;
            }
            if (args.Length > 0 && args[0] == "--repair-update")
            {
                ApplicationConfiguration.Initialize();
                return UpdateRecovery.Start(args);
            }
            if (args.Length > 0 && args[0] == "--repair-worker")
            {
                var recovery = RecoveryRequest.Parse(args);
                ApplicationConfiguration.Initialize();
                UpdateRecovery.Run(recovery);
                MessageBox.Show(UiText.Get("updater.repair_success"), "NETGRID", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return 0;
            }
            var options = UpdateRequest.Parse(args);
            ApplicationConfiguration.Initialize();
            return UpdateTransaction.Run(options);
        }
        catch (UpdateHandoffFailure)
        {
            // The original launcher is still the UI owner before handoff.
            // Exit lets it resolve cancellation; never claim it is stopped.
            return 3;
        }
        catch (UpdateRestartFailure)
        {
            MessageBox.Show(UiText.Get("updater.restart_failed"), "NETGRID Update", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 4;
        }
        catch (Exception)
        {
            MessageBox.Show(UiText.Get(args.Length > 0 && args[0].StartsWith("--repair-", StringComparison.Ordinal)
                ? "updater.repair_failed" : "updater.failed"), "NETGRID Update", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 3;
        }
    }
}

internal static class UpdateTransaction
{
    public static int Run(UpdateRequest options)
    {
        using var session = UpdateSession.AcceptAsync(options).GetAwaiter().GetResult();
        if (session is null) return 0; // Quittierter Abbruch, keine Installation.
        var stopped = Stopwatch.StartNew();
        while (ProductProcesses.Remain(options.ProgramRoot))
        {
            if (stopped.Elapsed > TimeSpan.FromSeconds(45)) throw new InvalidOperationException("updater_product_processes_remain");
            Thread.Sleep(100);
        }
        var environment = ReadEnvironment(options.EnvironmentFile);
        var dataRoot = Required(environment, "NETGRID_DATA_ROOT");
        ValidateScope(options, dataRoot);
        var logDirectory = Path.Combine(dataRoot, "runtime", "logs");
        Directory.CreateDirectory(logDirectory);
        var logPath = Path.Combine(logDirectory, $"updater-{DateTime.UtcNow:yyyyMMdd-HHmmss}.log");
        try
        {
            return RunVerifiedTransaction(options, session, environment, dataRoot, logPath);
        }
        catch (Exception exception)
        {
            WriteFailure(logPath, exception, environment);
            throw;
        }
    }

    private static int RunVerifiedTransaction(UpdateRequest options, UpdateSession session, IReadOnlyDictionary<string, string> environment, string dataRoot, string logPath)
    {
        using var previousSetup = OpenRegisteredSetup(options.ProgramRoot, dataRoot);
        var previousHash = previousSetup.Sha256;
        if (!HashSetup(options.SetupPath).Equals(options.SetupSha256, StringComparison.Ordinal)) throw new InvalidOperationException("updater_setup_hash_mismatch");

        WriteLog(logPath, "backup_started");
        RequireProductAbsent(options.ProgramRoot);
        using var backup = UpdateDataSnapshot.Capture(new UpdateDataLayout(dataRoot, environment));
        backup.Verify();
        backup.StorePreviousSetup(previousSetup.Path, previousHash);
        session.BindRecovery(dataRoot, Path.GetFileName(backup.DirectoryPath), backup.ManifestSha256, previousHash);
        WriteLog(logPath, $"backup_verified:{Path.GetFileName(backup.DirectoryPath)}:{backup.ManifestSha256}");
        RequireProductAbsent(options.ProgramRoot);

        var installCode = RunVerified(options.SetupPath, options.SetupSha256, ["--install-update", "--program-root", options.ProgramRoot, "--update-lease", options.Lease]);
        if (installCode != 0)
        {
            WriteLog(logPath, $"install_failed:{installCode}");
            RequireProductAbsent(options.ProgramRoot);
            string preserved;
            using (var recovery = session.OpenRecoverySnapshot(new UpdateDataLayout(dataRoot, environment))) preserved = recovery.Restore();
            WriteLog(logPath, $"failed_install_data_restored:preserved={Path.GetFileName(preserved)}");
            if (RestartIfHealthy(options, session, backup, dataRoot, previousHash, logPath))
            {
                MessageBox.Show(UiText.Get("updater.previous_ready"), "NETGRID Update", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return 2;
            }
            throw new InvalidOperationException($"updater_install_failed:{installCode}");
        }
        if (VerifyInstalled(options, reportUpgradeStartFailure: code => WriteLog(logPath, code)))
        {
            RequireProductAbsent(options.ProgramRoot);
            backup.AssertProtectedFilesUnchanged();
            RequireRegisteredSetup(options.ProgramRoot, dataRoot, options.SetupSha256);
            WriteLog(logPath, "update_verified");
            backup.Dispose();
            session.Complete();
            if (options.Restart) session.RestartLauncher();
            MessageBox.Show(UiText.Get("updater.success"), "NETGRID Update", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }

        WriteLog(logPath, "post_install_health_failed:rollback_started");
        RequireProductAbsent(options.ProgramRoot);
        // The authored downgrade replaces the new product inside one MSI
        // transaction. A separate uninstall would remove the registered
        // install identity before the bound old Setup can validate it.
        var reinstallCode = RunVerified(backup.PreviousSetupPath, previousHash, ["--install-update", "--program-root", options.ProgramRoot, "--update-lease", options.Lease]);
        if (reinstallCode != 0)
            throw new InvalidOperationException($"updater_program_rollback_failed:install={reinstallCode}");
        RequireProductAbsent(options.ProgramRoot);
        string failedSnapshot;
        using (var recovery = session.OpenRecoverySnapshot(new UpdateDataLayout(dataRoot, environment))) failedSnapshot = recovery.Restore();
        WriteLog(logPath, $"rollback_data_restored:preserved={Path.GetFileName(failedSnapshot)}");
        if (!VerifyInstalled(options)) throw new InvalidOperationException("updater_rollback_health_failed");
        RequireProductAbsent(options.ProgramRoot);
        backup.AssertProtectedFilesUnchanged();
        RequireRegisteredSetup(options.ProgramRoot, dataRoot, previousHash);
        WriteLog(logPath, "rollback_verified");
        backup.Dispose();
        session.Complete();
        if (options.Restart) session.RestartLauncher();
        MessageBox.Show(UiText.Get("updater.rollback"), "NETGRID Update", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        return 2;
    }

    private static bool VerifyInstalled(UpdateRequest options, Action<string>? reportUpgradeStartFailure = null) =>
        UpdateVerifier.RunAsync(options.ProgramRoot, options.EnvironmentFile, options.Lease, reportUpgradeStartFailure).GetAwaiter().GetResult();

    private static bool RestartIfHealthy(UpdateRequest options, UpdateSession session, UpdateDataSnapshot backup, string dataRoot, string previousHash, string logPath)
    {
        if (!VerifyInstalled(options)) return false;
        RequireProductAbsent(options.ProgramRoot);
        backup.AssertProtectedFilesUnchanged();
        RequireRegisteredSetup(options.ProgramRoot, dataRoot, previousHash);
        WriteLog(logPath, "previous_install_verified_after_failure");
        backup.Dispose();
        session.Complete();
        if (options.Restart) session.RestartLauncher();
        return true;
    }

    private static void RequireProductAbsent(string programRoot)
    {
        if (ProductProcesses.Remain(programRoot)) throw new InvalidOperationException("updater_product_processes_remain");
    }

    private static int Run(string executable, IReadOnlyList<string> arguments)
    {
        if (!File.Exists(executable)) return 2;
        var start = new ProcessStartInfo(executable) { UseShellExecute = true };
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        using var process = Process.Start(start) ?? throw new InvalidOperationException("updater_process_start_failed");
        process.WaitForExit();
        return process.ExitCode;
    }

    internal static int RunVerified(string executable, string expectedHash, IReadOnlyList<string> arguments)
    {
        using var locked = new FileStream(executable, FileMode.Open, FileAccess.Read, FileShare.Read);
        var actual = Convert.ToHexString(SHA256.HashData(locked)).ToLowerInvariant();
        if (!actual.Equals(expectedHash, StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("updater_setup_hash_changed");
        return Run(executable, arguments);
    }

    internal static IReadOnlyDictionary<string, string> ReadEnvironment(string path)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var raw in File.ReadAllLines(path))
        {
            var line = raw.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            var separator = line.IndexOf('=');
            if (separator <= 0) throw new InvalidOperationException("updater_environment_invalid");
            var name = line[..separator].Trim();
            var value = line[(separator + 1)..].Trim();
            if (value.StartsWith('"') || value.EndsWith('"'))
            {
                if (value.Length < 2 || value[0] != '"' || value[^1] != '"')
                    throw new InvalidOperationException("updater_environment_quotes_invalid");
                value = value[1..^1];
            }
            if (!values.TryAdd(name, value))
                throw new InvalidOperationException($"updater_environment_duplicate:{name}");
        }
        return values;
    }

    private static void ValidateScope(UpdateRequest options, string dataRoot)
    {
        var expectedEnvironment = Path.GetFullPath(Path.Combine(dataRoot, "config", "runtime.env"));
        if (!options.EnvironmentFile.Equals(expectedEnvironment, StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("updater_environment_scope_invalid");
        var staging = Path.GetFullPath(Path.Combine(dataRoot, "runtime", "updates", "staging")) + Path.DirectorySeparatorChar;
        if (!options.SetupPath.StartsWith(staging, StringComparison.OrdinalIgnoreCase) || !File.Exists(options.SetupPath)) throw new InvalidOperationException("updater_setup_scope_invalid");
    }

    private static InstalledSetupCache.Entry OpenRegisteredSetup(string programRoot, string dataRoot)
    {
        using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
        return InstalledSetupCache.OpenRegistered(machine, programRoot, dataRoot);
    }

    internal static void RequireRegisteredSetup(string programRoot, string dataRoot, string expectedHash)
    {
        using var setup = OpenRegisteredSetup(programRoot, dataRoot);
        if (!setup.Sha256.Equals(expectedHash, StringComparison.Ordinal))
            throw new InvalidOperationException("setup_cache_installed_hash_mismatch");
    }

    internal static string HashSetup(string path)
    {
        using var stream = File.OpenRead(path);
        return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    }

    private static string Required(IReadOnlyDictionary<string, string> values, string name) => values.TryGetValue(name, out var value) && !string.IsNullOrWhiteSpace(value) ? Path.GetFullPath(value) : throw new InvalidOperationException($"updater_environment_missing:{name}");
    private static string SafeError(string value) => value.Length <= 300 ? value.Replace('\r', ' ').Replace('\n', ' ') : value[..300].Replace('\r', ' ').Replace('\n', ' ');
    private static string Redact(string value, IReadOnlyDictionary<string, string> environment)
    {
        var redacted = value;
        foreach (var pair in environment.Where(pair => pair.Key.Contains("TOKEN", StringComparison.OrdinalIgnoreCase) || pair.Key.Contains("SECRET", StringComparison.OrdinalIgnoreCase) || pair.Key.Contains("PASSWORD", StringComparison.OrdinalIgnoreCase)))
            if (!string.IsNullOrEmpty(pair.Value)) redacted = redacted.Replace(pair.Value, "<redacted>", StringComparison.Ordinal);
        return redacted;
    }
    private static void WriteLog(string path, string message) => File.AppendAllText(path, $"{DateTimeOffset.Now:O} {message}{Environment.NewLine}");
    internal static void WriteFailure(string path, Exception exception, IReadOnlyDictionary<string, string> environment) =>
        WriteLog(path, $"transaction_failed:{exception.GetType().Name}:{SafeError(Redact(exception.Message, environment))}");
}
