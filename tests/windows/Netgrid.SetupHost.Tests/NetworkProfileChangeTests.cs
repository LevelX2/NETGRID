extern alias setup;
using System.Reflection;
using System.Security.AccessControl;
using System.Text;
using System.Text.Json;
using setup::Netgrid.SetupHost;
using setup::Netgrid.Windows;

// COM's rule collection removes by name. Keep a foreign rule in the same
// collection so accidental removal or an overly broad reset is observable.
public sealed class TestFirewallRules : List<dynamic>
{
    public void Remove(string name) => RemoveAll(rule => rule.Name == name);
}

internal static class NetworkProfileChangeTests
{
    // Use real forms, worker serialization and files. Only the OS firewall is
    // replaced so these tests cannot change the network settings of the host.
    public static void Run(string program, string data, Action<bool, string> assert)
    {
        const string address = "192.168.44.8";
        var env = Path.Combine(data, "config", "runtime.env");
        var state = Path.Combine(data, "config", "install-state.json");
        var local = string.Join("\r\n", new[]
        {
            "# Keep this comment and the unknown setting verbatim.", "EXTRA_SETTING=Größe  ",
            $"NETGRID_DATA_ROOT=\"{data}\"", "PORT=32141", "NETGRID_SERVER_PORT=32142",
            "NETGRID_INITIAL_CLEANUP_RETENTION_DAYS=90", "NETGRID_ACCOUNT_ACCESS_MODE=protected",
            "NETGRID_DEPLOYMENT_PROFILE=local", "NETGRID_SERVER_HOST=127.0.0.1", "HOSTNAME=127.0.0.1",
            "NETGRID_WEB_BASE_URL=http://127.0.0.1:32141", "NETGRID_SERVER_BASE_URL=http://127.0.0.1:32142",
            "NEXT_PUBLIC_NETGRID_SERVER_URL=http://127.0.0.1:32142", "NETGRID_ALLOWED_ORIGINS=http://127.0.0.1:32141",
            "NETGRID_LAUNCHER_WEB_URL=http://127.0.0.1:32141", "NETGRID_LAUNCHER_SERVER_URL=http://127.0.0.1:32142",
            "NETGRID_MAINTENANCE_BASE_URL=http://127.0.0.1:32141", "NETGRID_MAINTENANCE_ALLOWED_ORIGINS=http://127.0.0.1:32141",
            "NETGRID_RATE_LIMIT_PROFILE=local", "NETGRID_TOKEN_SALT=private-fixture-value", ""
        });
        var originalState = JsonSerializer.Serialize(new
        {
            dataRoot = data, programRoot = program, deploymentProfile = "local",
            webPort = 32141, serverPort = 32142, retentionDays = "90", accountAccessMode = "protected"
        });
        File.WriteAllText(env, local);
        File.WriteAllText(state, originalState);
        var installed = new ExistingSetupRegistration(program, data, true);
        var retained = new ExistingSetupRegistration(null, data, true);
        foreach (var language in UiText.Languages)
        {
            UiText.Use(language);
            var before = new InstallationFrame(5, Code: 2);
            var after = before with { Flags = 1 };
            var missing = UiText.Get("setup.failure.lan_address_missing");
            assert(InstallationFrame.Decode(before.Encode()).NetworkFailure().Message == missing,
                "before_msi_error_allows_correction");
            var installedError = InstallationFrame.Decode(after.Encode()).NetworkFailure();
            assert(installedError.Code == "network_change_failed" && installedError.Message.Contains(missing) &&
                installedError.Message != missing, "after_msi_reports_installation_and_change_separately");
        }
        const BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
        T Field<T>(SetupForm form, string name) => (T)typeof(SetupForm).GetField(name, flags)!.GetValue(form)!;
        RadioButton Option(SetupForm form, string name) => Field<RadioButton>(form, name);
        SetupSettings Read(SetupForm form) => (SetupSettings)typeof(SetupForm).GetMethod("ReadSettings", flags)!.Invoke(form, null)!;
        bool Refresh(SetupForm form) => (bool)typeof(SetupForm).GetMethod("RefreshForInstallation", flags)!.Invoke(form, null)!;
        void Reject(Action action, string reason)
        {
            try { action(); }
            catch (SetupException error) { assert(error.Code == reason, reason); return; }
            throw new Exception("invalid_change_accepted:" + reason);
        }

        SetupSettings Choose(ExistingSetupRegistration registration, string option)
        {
            using var form = new SetupForm(registration, [address]);
            assert(!Option(form, "_lan").Enabled && Read(form).NetworkChangeFrom is null, "reuse_is_default");
            Option(form, "_custom").Checked = true;
            if (!registration.Installed) Field<TextBox>(form, "_programRoot").Text = program;
            assert(Option(form, option).Enabled && !Option(form, option).Checked, "opposite_profile_available");
            assert(Read(form).NetworkChangeFrom is null, "custom_without_change_preserves_profile");
            Option(form, option).Checked = true;
            assert(Refresh(form) && Option(form, option).Checked, "install_refresh_preserves_explicit_change");
            var selected = Read(form);
            assert(selected.NetworkChangeFrom is not null && selected.WebPort == 32141 && selected.ServerPort == 32142 &&
                selected.AccountAccessMode == "protected" && selected.RetentionDays == "90", "change_preserves_other_settings");
            Option(form, "_recommended").Checked = true;
            assert(!Option(form, option).Checked && !Option(form, option).Enabled && Read(form).NetworkChangeFrom is null,
                "return_to_existing_discards_pending_switch");
            var request = new InstallationRequest(Guid.NewGuid().ToString("N"), Environment.ProcessId, 1, UiText.Language, selected);
            var encoded = request.Encode();
            assert(!Encoding.UTF8.GetString(Convert.FromBase64String(encoded)).Contains("private-fixture-value"), "no_secret_in_worker_request");
            var decoded = InstallationRequest.Decode(encoded);
            assert(decoded == request, "profile_change_reaches_worker");
            assert(Installer.Properties(decoded.Settings).Contains($"NETGRID_DEPLOYMENT_PROFILE=\"{selected.NetworkChangeFrom!.Profile}\""),
                "msi_uses_original_profile_for_verification");
            return decoded.Settings;
        }

        using (var offline = new SetupForm(retained, []))
        {
            Option(offline, "_custom").Checked = true;
            Option(offline, "_lan").Checked = true;
            Reject(Read(offline).Validate, "lan_address_missing");
            assert(Field<Label>(offline, "_status").Text == UiText.Get("setup.failure.lan_address_missing"), "lan_missing_explained");
        }
        using (var changed = new SetupForm(installed, [address]))
        {
            Option(changed, "_custom").Checked = true;
            Option(changed, "_lan").Checked = true;
            File.WriteAllText(env, local.Replace("=90", "=180"));
            assert(!Refresh(changed) && Option(changed, "_local").Checked, "changed_source_requires_review");
            File.WriteAllText(env, local);
        }

        var enable = Choose(retained, "_lan");
        assert(enable.Profile == "private_lan" && enable.LanAddress == address, "detected_private_address_used");
        Reject((enable with { WebPort = 32143 }).Validate, "setup_arguments_invalid");
        Reject((enable with { LanAddress = "8.8.8.8" }).Validate, "lan_address_missing");
        var firewall = new List<string>();
        dynamic unrelated = new System.Dynamic.ExpandoObject();
        unrelated.Name = "Unrelated";
        var rules = new TestFirewallRules { unrelated };
        var node = Path.Combine(program, "runtime", "node", "node.exe");
        Directory.CreateDirectory(Path.GetDirectoryName(node)!);
        File.WriteAllText(node, "inert fixture");
        var failSecondRule = false;
        void Apply(InstallationNetwork network, string folder)
        {
            assert(network.WebPort == 32141 && network.ServerPort == 32142 && folder == program, "firewall_uses_installed_ports_and_program");
            firewall.Add(network.DeploymentProfile);
            FirewallConfigurator.ApplyRules(network, folder, rules, () =>
            {
                if (failSecondRule && rules.Count == 2) throw new IOException("synthetic_rule_failure");
                return new System.Dynamic.ExpandoObject();
            });
        }
        string Acl() => new FileInfo(env).GetAccessControl().GetSecurityDescriptorSddlForm(AccessControlSections.Access);
        var file = new FileInfo(env);
        var acl = file.GetAccessControl();
        acl.SetAccessRuleProtection(true, true);
        file.SetAccessControl(acl);
        var access = Acl();
        NetworkProfileChange.Commit(enable, Apply);
        assert(rules.Count == 3 && rules[0].Name == "Unrelated" && rules[1].LocalPorts == "32141" && rules[2].LocalPorts == "32142" &&
            rules.Skip(1).All(rule => rule.Enabled && rule.Profiles == 2 && rule.Direction == 1 && rule.Action == 1 &&
                rule.Protocol == 6 && rule.ApplicationName == node), "only_private_inbound_tcp_on_bundled_node");
        var lan = File.ReadAllLines(env);
        assert(firewall.SequenceEqual(["private_lan"]) && lan.Contains("NETGRID_DEPLOYMENT_PROFILE=private_lan") &&
            lan.Contains("NETGRID_SERVER_HOST=0.0.0.0") && lan.Contains("HOSTNAME=0.0.0.0"), "lan_bindings_and_firewall");
        assert(lan.Contains($"NETGRID_WEB_BASE_URL=http://{address}:32141") &&
            lan.Contains($"NETGRID_SERVER_BASE_URL=http://{address}:32142") &&
            lan.Contains($"NEXT_PUBLIC_NETGRID_SERVER_URL=http://{address}:32142") &&
            lan.Contains($"NETGRID_ALLOWED_ORIGINS=http://{address}:32141,http://127.0.0.1:32141") &&
            lan.Contains("NETGRID_RATE_LIMIT_PROFILE=private_internet"), "lan_urls_origins_and_limits");
        assert(lan.Contains("NETGRID_MAINTENANCE_BASE_URL=http://127.0.0.1:32141") &&
            lan.Contains("NETGRID_MAINTENANCE_ALLOWED_ORIGINS=http://127.0.0.1:32141") &&
            lan.Contains("NETGRID_LAUNCHER_WEB_URL=http://127.0.0.1:32141") &&
            lan.Contains("NETGRID_LAUNCHER_SERVER_URL=http://127.0.0.1:32142"), "maintenance_and_launcher_local");
        assert(lan.Contains("NETGRID_TOKEN_SALT=private-fixture-value") && lan.Contains("EXTRA_SETTING=Größe  ") &&
            lan.Contains("NETGRID_ACCOUNT_ACCESS_MODE=protected") && lan.Contains("NETGRID_INITIAL_CLEANUP_RETENTION_DAYS=90"),
            "private_and_unrelated_values_preserved");
        string Profile() => JsonSerializer.Deserialize<JsonElement>(File.ReadAllText(state)).GetProperty("deploymentProfile").GetString()!;
        assert(Profile() == "private_lan", "install_state_lan");
        Reject(() => NetworkProfileChange.Commit(enable, Apply), "configuration_changed");
        var disable = Choose(installed, "_local");
        assert(disable.Profile == "local" && disable.LanAddress is null, "switch_back_drops_lan_address");
        NetworkProfileChange.Commit(disable, Apply);
        assert(rules.Count == 1 && rules[0].Name == "Unrelated", "local_removes_only_netgrid_rules");
        assert(firewall.SequenceEqual(["private_lan", "local"]) && Profile() == "local" &&
            File.ReadAllBytes(env).SequenceEqual(Encoding.UTF8.GetBytes(local)), "local_restores_original_bytes_and_firewall");
        assert(Acl() == access, "protected_environment_acl_preserved");

        File.WriteAllText(state, originalState);
        firewall.Clear();
        failSecondRule = true;
        try
        {
            NetworkProfileChange.Commit(enable, Apply);
            throw new Exception("firewall_failure_ignored");
        }
        catch (IOException error) when (error.Message == "synthetic_rule_failure") { }
        failSecondRule = false;
        assert(rules.Count == 1 && rules[0].Name == "Unrelated" && firewall.SequenceEqual(["private_lan", "local"]) && File.ReadAllText(env) == local &&
            File.ReadAllText(state) == originalState, "firewall_failure_reversed");
        firewall.Clear();
        using (var locked = File.Open(env, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            try { NetworkProfileChange.Commit(enable, Apply); throw new Exception("environment_lock_ignored"); }
            catch (IOException) { }
        }
        assert(firewall.SequenceEqual(["private_lan", "local"]) && File.ReadAllText(env) == local &&
            File.ReadAllText(state) == originalState, "environment_write_failure_restores_state_and_rules");
        firewall.Clear();
        File.WriteAllText(env, local + "HOSTNAME=0.0.0.0\r\n");
        Reject(() => NetworkProfileChange.Commit(enable, Apply), "existing_configuration_invalid");
        assert(firewall.Count == 0 && File.ReadAllText(state) == originalState, "ambiguous_bindings_rejected_before_switch");
    }
}
