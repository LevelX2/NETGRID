using System.Security.AccessControl;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Win32;
using Netgrid.Windows;

namespace Netgrid.SetupHost;

// MSI verifies the original configuration through commit. The interactive
// worker owns this separate, explicit change before First Run or launcher start.
internal static class NetworkProfileChange
{
    private static readonly UTF8Encoding Utf8 = new(false, true);

    internal static void RequireAddress(SetupSettings settings)
    {
        if (settings.LanAddress is { } address && !NetworkSelection.PrivateIpv4Addresses().Contains(address))
            throw new SetupException("lan_address_missing");
    }

    public static void Apply(SetupSettings settings)
    {
        var root = settings.ProgramRoot;
        var lease = Guid.NewGuid().ToString("N");
        using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
        InstallationLaunchFence.Execute(root, () =>
        {
            // A launcher may have started since MSI released its own lease. Do
            // not stop a new session or switch the network underneath it.
            if (ProductProcesses.Remain(root)) throw new SetupException("network_in_use");
            InstallationLease.Begin(machine, root, lease);
        });
        try
        {
            var registration = ExistingSetupRegistration.Read();
            if (!SamePath(registration.ProgramRoot, root) || !SamePath(registration.DataRoot, settings.DataRoot))
                throw new SetupException("configuration_changed");
            RequireAddress(settings);
            if (!PortPlanner.AreAvailable(settings.Profile, settings.WebPort, settings.ServerPort))
                throw new SetupException("network_in_use");
            Commit(settings, FirewallConfigurator.Apply);
        }
        finally
        {
            if (!InstallationLease.ReleaseOwned(machine, root, lease))
                throw new InvalidOperationException("installation_gate_network_owner_missing");
        }
    }

    private static bool SamePath(string? actual, string expected) => actual is not null &&
        ExistingSetupRegistration.Root(actual).Equals(ExistingSetupRegistration.Root(expected), StringComparison.OrdinalIgnoreCase);

    internal static void Commit(SetupSettings settings, Action<InstallationNetwork, string> configureFirewall)
    {
        settings.Validate();
        var previous = settings.NetworkChangeFrom ?? throw new SetupException("setup_arguments_invalid");
        var config = Path.Combine(settings.DataRoot, "config");
        var pins = UpdateDataFiles.PinAncestors(config);
        try
        {
            var envPath = Path.Combine(config, "runtime.env");
            var statePath = Path.Combine(config, "install-state.json");
            var oldNetwork = new InstallationNetwork(previous.Profile, previous.LanAddress, previous.WebPort, previous.ServerPort);
            var target = new InstallationNetwork(settings.Profile, settings.LanAddress, settings.WebPort, settings.ServerPort);
            var lines = Read(envPath).Split('\n');
            if (ExistingSetupConfiguration.Parse(lines, settings.DataRoot) != previous)
                throw new SetupException("configuration_changed");
            var environment = ChangeBindings(lines, oldNetwork, target);
            var originalState = Read(statePath);
            var state = JsonNode.Parse(originalState)?.AsObject();
            if (state is null || state["deploymentProfile"]?.GetValue<string>() != previous.Profile ||
                !SamePath(state["dataRoot"]?.GetValue<string>(), settings.DataRoot) ||
                !SamePath(state["programRoot"]?.GetValue<string>(), settings.ProgramRoot) ||
                state["webPort"]?.GetValue<int>() != previous.WebPort || state["serverPort"]?.GetValue<int>() != previous.ServerPort)
                throw new SetupException("configuration_changed");
            state["deploymentProfile"] = target.DeploymentProfile;
            var newState = state.ToJsonString(new JsonSerializerOptions { WriteIndented = true }) + Environment.NewLine;

            // Publish runtime.env last. A failed rule, state or environment
            // write must leave the launcher on its original profile.
            var wroteState = false;
            try
            {
                configureFirewall(target, settings.ProgramRoot);
                Replace(statePath, newState);
                wroteState = true;
                Replace(envPath, environment);
            }
            catch
            {
                try
                {
                    try { if (wroteState) Replace(statePath, originalState); }
                    finally { configureFirewall(oldNetwork, settings.ProgramRoot); }
                }
                catch (Exception recovery)
                {
                    throw new InvalidOperationException("network_restore_failed", recovery);
                }
                throw;
            }
        }
        finally { foreach (var pin in pins) pin.Dispose(); }
    }

    private static string ChangeBindings(string[] lines, InstallationNetwork previous, InstallationNetwork target)
    {
        var original = previous.Assignments();
        var pending = target.Assignments();
        for (var index = 0; index < lines.Length; index++)
        {
            var line = lines[index];
            var separator = line.IndexOf('=');
            if (separator <= 0) continue;
            var key = line[..separator].Trim();
            if (!original.TryGetValue(key, out var expected)) continue;
            if (!pending.Remove(key, out var value) || line[(separator + 1)..].Trim().Trim('"') != expected)
                throw new SetupException("existing_configuration_invalid");
            if (expected != value) lines[index] = $"{key}={value}" + (line.EndsWith('\r') ? "\r" : "");
        }
        if (pending.Count != 0) throw new SetupException("existing_configuration_invalid");
        return string.Join('\n', lines);
    }

    private static string Read(string path)
    {
        using var file = UpdateDataFiles.ReadLocked(path);
        var bytes = new byte[checked((int)file.Length)];
        file.ReadExactly(bytes);
        return Utf8.GetString(bytes);
    }

    private static void Replace(string path, string content)
    {
        var dacl = new FileInfo(path).GetAccessControl().GetSecurityDescriptorSddlForm(AccessControlSections.Access);
        var stage = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        var file = UpdateDataFiles.CreateRestoreStage(stage, dacl);
        try
        {
            using (file)
            {
                file.Write(Utf8.GetBytes(content));
                file.Flush(flushToDisk: true);
            }
            // ReplaceFile carries the destination's security descriptor across
            // the swap. Never ignore an error merging the protected ACL.
            File.Replace(stage, path, destinationBackupFileName: null);
        }
        finally { if (File.Exists(stage)) File.Delete(stage); }
    }
}
