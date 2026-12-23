using System.Diagnostics;
using System.Security.Principal;
using System.Text.Json;
using Microsoft.Win32;
using Netgrid.Windows;

namespace Netgrid.FirstRun;

internal static class Program
{
    [STAThread]
    public static int Main(string[] args)
    {
        if (args.Length == 2 && args[0] == "--audit-localization")
        {
            File.WriteAllText(Path.GetFullPath(args[1]), JsonSerializer.Serialize(UiText.Audit));
            return 0;
        }
        if (args.SequenceEqual(new[] { "--check-registered-status" }))
        {
            try { return FirstRunRuntime.Load().IsMaintenanceInitialized() ? 0 : 1; }
            catch { return 2; }
        }
        var automatic = args.SequenceEqual(new[] { "--post-install" });
        if (args.Length > 0 && !automatic) return RunHeadless(args);
        ApplicationConfiguration.Initialize();
        if (automatic)
        {
            using var identity = WindowsIdentity.GetCurrent();
            // Never open a password form from an elevated automatic launch.
            if (!IsAutomaticLaunchAllowed(Environment.UserInteractive, identity.IsSystem, new WindowsPrincipal(identity).IsInRole(WindowsBuiltInRole.Administrator)))
            {
                if (Environment.UserInteractive)
                    MessageBox.Show(UiText.Get("first.launch.non_elevated"), UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return 2;
            }
        }
        using var form = new FirstRunForm();
        form.Shown += async (_, _) => await form.InitializeAsync();
        Application.Run(form);
        return form.ResultCode;
    }

    internal static bool IsAutomaticLaunchAllowed(bool interactive, bool system, bool elevated) => interactive && !system && !elevated;

    private static int RunHeadless(string[] args)
    {
        try
        {
            if (args.Length != 5 || args[1] != "--program-root" || args[3] != "--environment") return 3;
            var runtime = FirstRunRuntime.Load(Path.GetFullPath(args[2]), Path.GetFullPath(args[4]));
            if (args[0] == "--status") return runtime.IsMaintenanceInitialized() ? 0 : 1;
            if (args[0] != "--bootstrap-stdin") return 3;
            var input = Console.In.ReadToEnd().Replace("\r", string.Empty, StringComparison.Ordinal).Split('\n');
            if (input.Length < 2 || string.IsNullOrEmpty(input[0]) || input[0] != input[1]) return 2;
            runtime.BootstrapMaintenance(input[0], input[1]);
            return 0;
        }
        catch
        {
            return 2;
        }
    }
}

internal sealed class FirstRunForm : Form
{
    private readonly TextBox _password = new() { Width = 390, UseSystemPasswordChar = true };
    private readonly TextBox _confirmation = new() { Width = 390, UseSystemPasswordChar = true };
    private readonly PasswordVisibilityButton _passwordVisibility;
    private readonly PasswordVisibilityButton _confirmationVisibility;
    private readonly Label _laterHelp = Body(UiText.Get("first.later.help", UiText.Get("first.title")));
    private readonly Label _status = new() { AutoSize = true, ForeColor = SystemColors.GrayText, MaximumSize = new Size(520, 0) };
    private readonly Label _accountMode = new() { AutoSize = true, MaximumSize = new Size(520, 0) };
    private readonly Label _heading = new() { AutoSize = true, Font = new Font(SystemFonts.DefaultFont.FontFamily, 17, FontStyle.Bold), MaximumSize = new Size(580, 0), Margin = new Padding(3, 3, 3, 14) };
    private readonly Label _intro = Body(string.Empty);
    private readonly TableLayoutPanel _passwordFields = new() { AutoSize = true, Dock = DockStyle.Top, ColumnCount = 1 };
    private readonly Button _complete = new() { Text = UiText.Get("first.complete"), AutoSize = true, Padding = new Padding(16, 6, 16, 6) };
    private readonly Button _later = new() { Text = UiText.Get("first.later"), AutoSize = true, Padding = new Padding(12, 6, 12, 6) };
    private readonly Button _begin = new() { Text = UiText.Get("first.begin"), AutoSize = true, Padding = new Padding(16, 6, 16, 6) };
    private readonly Button _reset = new() { Text = UiText.Get("first.reset.choose"), AutoSize = true, Padding = new Padding(12, 6, 12, 6) };
    private readonly Button _back = new() { Text = UiText.Get("first.back"), AutoSize = true, Padding = new Padding(12, 6, 12, 6) };
    private readonly FlowLayoutPanel _actions = new() { AutoSize = true, FlowDirection = FlowDirection.RightToLeft, Dock = DockStyle.Top };
    private readonly TableLayoutPanel _root = new() { Dock = DockStyle.Top, ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink };
    private readonly Panel _viewport = new() { Dock = DockStyle.Fill };
    private readonly Func<FirstRunRuntime> _loadRuntime;
    private readonly Func<string, string, MessageBoxButtons, MessageBoxIcon, MessageBoxDefaultButton, DialogResult> _prompt;
    private bool _fitting;
    private FirstRunRuntime? _runtime;
    private bool _alreadyInitialized;
    private bool _enteringPassword;
    private bool _submitting;

    public int ResultCode { get; private set; } = 1;

    public FirstRunForm() : this(FirstRunRuntime.Load, MessageBox.Show) { }

    internal FirstRunForm(
        Func<FirstRunRuntime> loadRuntime,
        Func<string, string, MessageBoxButtons, MessageBoxIcon, MessageBoxDefaultButton, DialogResult> prompt)
    {
        _loadRuntime = loadRuntime;
        _prompt = prompt;
        Text = UiText.Get("first.title");
        Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        Padding = new Padding(28);

        // The form itself must never acquire a scrollbar: its ClientSize is our sizing input.
        AutoScroll = false;
        var root = _root;
        root.Controls.Add(_heading);
        root.Controls.Add(_intro);
        root.Controls.Add(_accountMode);
        _passwordVisibility = new PasswordVisibilityButton(_password, UiText.Get("first.password"));
        _confirmationVisibility = new PasswordVisibilityButton(_confirmation, UiText.Get("first.confirm"));
        _passwordFields.Controls.Add(Field(UiText.Get("first.password"), _password, _passwordVisibility));
        _passwordFields.Controls.Add(Field(UiText.Get("first.confirm"), _confirmation, _confirmationVisibility));
        root.Controls.Add(_passwordFields);
        root.Controls.Add(_status);
        root.Controls.Add(_laterHelp);
        _actions.Controls.Add(_complete);
        _actions.Controls.Add(_back);
        _actions.Controls.Add(_reset);
        _actions.Controls.Add(_begin);
        _actions.Controls.Add(_later);
        root.Controls.Add(_actions);
        _viewport.Controls.Add(root);
        Controls.Add(_viewport);

        Deactivate += (_, _) => HidePasswords();
        FormClosing += (_, e) => { if (_submitting) e.Cancel = true; else ClearPasswords(); };
        FormClosed += (_, _) => ClearPasswords();
        Shown += (_, _) => FitDialog();
        DpiChanged += (_, _) => BeginInvoke(new Action(FitDialog));
        _complete.Click += async (_, _) => await CompleteAsync();
        _later.Click += (_, _) => { ClearPasswords(); Close(); };
        _reset.Click += (_, _) =>
        {
            if (!_reset.Enabled || !_alreadyInitialized || _enteringPassword) return;
            ClearPasswords();
            _enteringPassword = true;
            UpdateStep();
            ToggleInputs(true);
            _password.Focus();
        };
        _begin.Click += (_, _) =>
        {
            if (!_begin.Enabled || _alreadyInitialized) return;
            _enteringPassword = true;
            UpdateStep();
            ToggleInputs(true);
            _password.Focus();
        };
        _back.Click += (_, _) =>
        {
            if (!_back.Enabled) return;
            ClearPasswords();
            _enteringPassword = false;
            UpdateStep();
            ToggleInputs(true);
            if (_alreadyInitialized) _reset.Focus(); else _begin.Focus();
        };
        UpdateStep();
        ToggleInputs(false);
    }

    internal async Task InitializeAsync()
    {
        try
        {
            ToggleInputs(false);
            _status.Text = UiText.Get("first.checking");
            _runtime = _loadRuntime();
            _accountMode.Text = _runtime.AccountMode == "protected"
                ? UiText.Get("first.account.protected")
                : UiText.Get("first.account.simple");
            ConfigurationChecked(await Task.Run(_runtime.IsMaintenanceInitialized));
        }
        catch (Exception error)
        {
            _status.Text = error is FirstRunInstallationException installation
                ? UiText.Get(installation.MessageKey) : UiText.Get("first.runtime.error");
            FitDialog();
            _prompt(_status.Text, UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Error, MessageBoxDefaultButton.Button1);
            _later.Enabled = true;
        }
    }

    internal void ConfigurationChecked(bool initialized)
    {
        _alreadyInitialized = initialized;
        _enteringPassword = false;
        UpdateStep();
        ClearPasswords();
        ToggleInputs(true);
        if (initialized) _complete.Focus();
        else _begin.Focus();
    }

    private void UpdateStep()
    {
        _actions.SuspendLayout();
        var freshChoice = !_alreadyInitialized && !_enteringPassword;
        var existingChoice = _alreadyInitialized && !_enteringPassword;
        _heading.Text = UiText.Get(existingChoice ? "first.existing.header" : _alreadyInitialized ? "first.reset.header" : freshChoice ? "first.choice.header" : "first.header");
        _intro.Text = UiText.Get(existingChoice ? "first.existing.body" : _alreadyInitialized ? "first.reset.body" : freshChoice ? "first.choice.body" : "first.body");
        _intro.Visible = true;
        _passwordFields.Visible = _enteringPassword;
        _laterHelp.Visible = freshChoice;
        _later.Visible = freshChoice;
        _begin.Visible = freshChoice;
        _reset.Visible = existingChoice;
        _back.Visible = _enteringPassword;
        _complete.Visible = !freshChoice;
        _complete.Text = UiText.Get(existingChoice ? "first.existing.use" : _alreadyInitialized ? "first.reset.complete" : "first.complete");
        _status.Text = existingChoice ? UiText.Get("first.exists") : _enteringPassword ? UiText.Get("first.pipe") : string.Empty;
        AcceptButton = freshChoice ? _begin : _complete;
        _actions.Controls.SetChildIndex(freshChoice ? _begin : _complete, 0);
        _actions.ResumeLayout(performLayout: true);
        FitDialog();
    }

    private void FitDialog()
    {
        if (_fitting || IsDisposed) return;
        _fitting = true;
        try
        {
            // Derive width from a stable logical extent and current DPI, never
            // from the previous viewport or its scrollbar-reduced ClientSize.
            var screen = Screen.FromControl(this).WorkingArea;
            var margin = LogicalToDeviceUnits(24);
            var width = Math.Min(LogicalToDeviceUnits(650),
                Math.Max(1, screen.Width - (Width - ClientSize.Width) - margin));
            _viewport.AutoScroll = false;
            ClientSize = new Size(width, ClientSize.Height);
            PerformLayout();
            _root.PerformLayout();
            var contentWidth = Math.Max(1, _viewport.ClientSize.Width);
            foreach (var label in new[] { _heading, _intro, _accountMode, _status, _laterHelp })
                label.MaximumSize = new Size(Math.Max(1, contentWidth - label.Margin.Horizontal), 0);
            _root.PerformLayout();
            var preferredHeight = _root.GetPreferredSize(new Size(contentWidth, 0)).Height + Padding.Vertical;
            var maxHeight = Math.Max(1, screen.Height - (Height - ClientSize.Height) - margin);
            var needsScroll = preferredHeight > maxHeight;
            if (needsScroll)
            {
                // Leave room for the vertical scrollbar in the wrapped labels.
                foreach (var label in new[] { _heading, _intro, _accountMode, _status, _laterHelp })
                    label.MaximumSize = new Size(Math.Max(1, contentWidth - SystemInformation.VerticalScrollBarWidth - label.Margin.Horizontal), 0);
            }
            ClientSize = new Size(width, Math.Min(preferredHeight, maxHeight));
            _viewport.AutoScroll = needsScroll;
            _viewport.AutoScrollPosition = Point.Empty;
            PerformLayout();
        }
        finally { _fitting = false; }
    }

    private void ClearPasswords()
    {
        _password.Clear();
        _confirmation.Clear();
        HidePasswords();
    }

    private async Task CompleteAsync()
    {
        if (_runtime is null || !_complete.Enabled) return;
        if (_alreadyInitialized && !_enteringPassword)
        {
            ClearPasswords();
            ResultCode = 0;
            Close();
            return;
        }
        if (!_enteringPassword) return;
        var password = _password.Text;
        var confirmation = _confirmation.Text;
        if (password.Length is < 12 or > 1024)
        {
            _prompt(UiText.Get("first.password.length"), UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1);
            return;
        }
        if (!string.Equals(password, confirmation, StringComparison.Ordinal))
        {
            _prompt(UiText.Get("first.password.mismatch"), UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button1);
            return;
        }

        var reset = _alreadyInitialized;
        if (reset && _prompt(UiText.Get("first.reset.body"), UiText.Get("first.reset.header"), MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes)
        {
            ClearPasswords();
            _password.Focus();
            return;
        }
        try
        {
            _submitting = true;
            ToggleInputs(false);
            _status.Text = UiText.Get(reset ? "first.reset.setting" : "first.setting");
            FitDialog();
            _password.Clear();
            _confirmation.Clear();
            await Task.Run(() =>
            {
                if (reset)
                {
                    var current = _loadRuntime();
                    if (!_runtime.IsSameInstallation(current)) throw new FirstRunException("Die registrierte Installation hat sich geändert.");
                    current.ResetMaintenance(password, confirmation);
                }
                else _runtime.BootstrapMaintenance(password, confirmation);
            });
            password = string.Empty;
            confirmation = string.Empty;
            ResultCode = 0;
            _status.Text = UiText.Get(reset ? "first.reset.done" : "first.done");
            _prompt(UiText.Get(reset ? "first.reset.done" : "first.done.help"), UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Information, MessageBoxDefaultButton.Button1);
            _submitting = false;
            Close();
        }
        catch (Exception error)
        {
            _submitting = false;
            password = string.Empty;
            confirmation = string.Empty;
            _status.Text = error is FirstRunInstallationException installation
                ? UiText.Get(installation.MessageKey) : UiText.Get(reset ? "first.reset.error" : "first.runtime.error");
            FitDialog();
            _prompt(_status.Text, UiText.Get("first.title"), MessageBoxButtons.OK, MessageBoxIcon.Error, MessageBoxDefaultButton.Button1);
            ToggleInputs(true);
        }
    }

    private void ToggleInputs(bool enabled)
    {
        if (!enabled) HidePasswords();
        _password.Enabled = enabled && _enteringPassword;
        _confirmation.Enabled = enabled && _enteringPassword;
        _passwordVisibility.Enabled = enabled && _enteringPassword;
        _confirmationVisibility.Enabled = enabled && _enteringPassword;
        _complete.Enabled = enabled;
        _later.Enabled = enabled;
        _begin.Enabled = enabled && !_alreadyInitialized;
        _reset.Enabled = enabled && _alreadyInitialized;
        _back.Enabled = enabled;
    }

    private void HidePasswords()
    {
        _passwordVisibility.HidePassword();
        _confirmationVisibility.HidePassword();
    }

    private static Label Body(string text) => new() { Text = text, AutoSize = true, MaximumSize = new Size(520, 0), Margin = new Padding(3, 3, 3, 15) };

    private static Control Field(string label, TextBox textBox, Button visibility)
    {
        var panel = new TableLayoutPanel { AutoSize = true, Dock = DockStyle.Top, ColumnCount = 1, Margin = new Padding(3, 8, 3, 8) };
        panel.Controls.Add(new Label { Text = label, AutoSize = true });
        var row = new TableLayoutPanel { AutoSize = true, Dock = DockStyle.Top, ColumnCount = 2 };
        row.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        row.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        textBox.Dock = DockStyle.Fill;
        row.Controls.Add(textBox, 0, 0);
        row.Controls.Add(visibility, 1, 0);
        panel.Controls.Add(row);
        return panel;
    }
}

internal sealed class FirstRunRuntime
{
    private readonly string _programRoot;
    private readonly string _nodePath;
    private readonly string _cliPath;
    private readonly IReadOnlyDictionary<string, string> _environment;
    private readonly Func<bool> _installationBlocked;

    private FirstRunRuntime(string programRoot, string nodePath, string cliPath, IReadOnlyDictionary<string, string> environment, Func<bool> installationBlocked)
    {
        _programRoot = programRoot;
        _nodePath = nodePath;
        _cliPath = cliPath;
        _environment = environment;
        _installationBlocked = installationBlocked;
    }

    public string AccountMode => _environment.GetValueOrDefault("NETGRID_ACCOUNT_ACCESS_MODE") ?? "simple";

    public static FirstRunRuntime Load()
    {
        var programRoot = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
        EnsureInstallationIdle(() => InstallationGate.IsCurrentProcessBlocked(programRoot));
        using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
        using var key = machine.OpenSubKey(@"SOFTWARE\LevelX2\NETGRID", writable: false);
        var registeredProgramRoot = key?.GetValue("InstallDirectory") as string;
        var dataRoot = key?.GetValue("RuntimeDataRoot") as string;
        if (!SameRegisteredPath(programRoot, registeredProgramRoot))
            throw new FirstRunException("Der installierte NETGRID-Programmordner ist nicht konsistent registriert.");
        if (string.IsNullOrWhiteSpace(dataRoot) || !Path.IsPathFullyQualified(dataRoot))
            throw new FirstRunException("Der installierte NETGRID-Datenordner ist nicht registriert.");
        var runtime = Load(programRoot, Path.Combine(dataRoot, "config", "runtime.env"));
        if (!SameRegisteredPath(dataRoot, runtime._environment.GetValueOrDefault("NETGRID_DATA_ROOT")))
            throw new FirstRunException("Der NETGRID-Datenordner stimmt nicht mit der Runtimekonfiguration überein.");
        return runtime;
    }

    internal static bool SameRegisteredPath(string expected, string? actual) =>
        !string.IsNullOrWhiteSpace(actual) && Path.IsPathFullyQualified(actual) &&
        string.Equals(Path.TrimEndingDirectorySeparator(Path.GetFullPath(expected)), Path.TrimEndingDirectorySeparator(Path.GetFullPath(actual)), StringComparison.OrdinalIgnoreCase);

    public static FirstRunRuntime Load(string programRoot, string environmentPath)
    {
        Func<bool> installationBlocked = () => InstallationGate.IsCurrentProcessBlocked(programRoot);
        EnsureInstallationIdle(installationBlocked);
        var environment = ReadEnvironment(environmentPath);
        var nodePath = Path.Combine(programRoot, "runtime", "node", "node.exe");
        var cliPath = Path.Combine(programRoot, "app", "maintenance-auth.mjs");
        if (!File.Exists(nodePath) || !File.Exists(cliPath))
            throw new FirstRunException("Die installierte Maintenance-Laufzeit ist unvollständig.");
        return new FirstRunRuntime(programRoot, nodePath, cliPath, environment, installationBlocked);
    }

    internal bool IsSameInstallation(FirstRunRuntime other) =>
        SameRegisteredPath(_programRoot, other._programRoot) &&
        SameRegisteredPath(_environment["NETGRID_DATA_ROOT"], other._environment.GetValueOrDefault("NETGRID_DATA_ROOT"));

    public bool IsMaintenanceInitialized()
    {
        var result = RunCli(["status"], null);
        if (result.ExitCode != 0) throw new FirstRunException("Der Maintenance-Status konnte nicht geprüft werden.");
        try
        {
            using var json = JsonDocument.Parse(result.Output);
            return json.RootElement.GetProperty("initialized").GetBoolean();
        }
        catch (JsonException)
        {
            throw new FirstRunException("Die Maintenance-Statusantwort ist ungültig.");
        }
    }

    public void BootstrapMaintenance(string password, string confirmation)
    {
        var result = RunCli(["bootstrap", "--password-stdin"], $"{password}\n{confirmation}\n");
        if (result.ExitCode == 0) return;
        if (result.Error.Contains("maintenance_auth_already_initialized", StringComparison.Ordinal))
            throw new FirstRunException("Maintenance ist bereits eingerichtet. Das vorhandene Passwort wurde nicht verändert.");
        if (result.Error.Contains("maintenance_password_too_short", StringComparison.Ordinal))
            throw new FirstRunException("Das Maintenance-Passwort ist zu kurz.");
        throw new FirstRunException("Der Maintenance-Zugang konnte nicht eingerichtet werden.");
    }

    public void ResetMaintenance(string password, string confirmation)
    {
        if (!string.Equals(password, confirmation, StringComparison.Ordinal) || password.Contains('\n') || password.Contains('\r'))
            throw new FirstRunException("Die Passworteingaben sind ungültig.");
        if (!IsMaintenanceInitialized())
            throw new FirstRunException("Es gibt keinen vorhandenen Maintenance-Zugang zum Zurücksetzen.");
        var result = RunCli(["reset", "--password-stdin"], $"{password}\n{confirmation}\n");
        if (result.ExitCode != 0) throw new FirstRunException("Der Maintenance-Zugang konnte nicht zurückgesetzt werden.");
        try
        {
            using var json = JsonDocument.Parse(result.Output);
            if (json.RootElement.GetProperty("ok").GetBoolean() && json.RootElement.GetProperty("initialized").GetBoolean() && json.RootElement.GetProperty("sessionsRevoked").GetBoolean()) return;
        }
        catch (Exception error) when (error is JsonException or KeyNotFoundException or InvalidOperationException) { }
        throw new FirstRunException("Das Zurücksetzen konnte nicht bestätigt werden.");
    }

    private CliResult RunCli(string[] arguments, string? standardInput)
    {
        // Check immediately before every child start as well as at Load.
        // An already open password form must not launch an old CLI while MSI
        // is replacing/removing files; never close it or submit its inputs.
        EnsureInstallationIdle(_installationBlocked);
        var start = new ProcessStartInfo(_nodePath)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = standardInput is not null,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        start.ArgumentList.Add(_cliPath);
        foreach (var argument in arguments) start.ArgumentList.Add(argument);
        foreach (var key in start.Environment.Keys.Where(key => key.StartsWith("NETGRID_", StringComparison.Ordinal) || key is "NODE_OPTIONS" or "NODE_PATH").ToArray())
            start.Environment.Remove(key);
        foreach (var (name, value) in _environment) start.Environment[name] = value;
        using var process = InstallationLaunchFence.Execute(_programRoot, () =>
        {
            EnsureInstallationIdle(_installationBlocked);
            return Process.Start(start) ?? throw new FirstRunException("Die Maintenance-Laufzeit konnte nicht gestartet werden.");
        });
        if (standardInput is not null)
        {
            process.StandardInput.Write(standardInput);
            process.StandardInput.Close();
        }
        var output = process.StandardOutput.ReadToEnd();
        var error = process.StandardError.ReadToEnd();
        if (!process.WaitForExit(60_000))
        {
            process.Kill(entireProcessTree: true);
            throw new FirstRunException("Die Maintenance-Einrichtung hat das Zeitlimit überschritten.");
        }
        return new CliResult(process.ExitCode, output, error);
    }

    private static void EnsureInstallationIdle(Func<bool> installationBlocked)
    {
        bool blocked;
        try { blocked = installationBlocked(); }
        catch (Exception) { throw new FirstRunInstallationException("first.installation.guard_failed"); }
        if (blocked) throw new FirstRunInstallationException("first.installation.busy");
    }

    private static IReadOnlyDictionary<string, string> ReadEnvironment(string path)
    {
        if (!File.Exists(path)) throw new FirstRunException("Die geschützte Runtimekonfiguration fehlt.");
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var rawLine in File.ReadAllLines(path))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            var separator = line.IndexOf('=');
            if (separator <= 0) throw new FirstRunException("Die Runtimekonfiguration ist ungültig.");
            var name = line[..separator];
            var value = line[(separator + 1)..].Trim().Trim('"');
            if (!values.TryAdd(name, value)) throw new FirstRunException("Die Runtimekonfiguration enthält doppelte Werte.");
        }
        if (!values.ContainsKey("NETGRID_DATA_ROOT") || !values.ContainsKey("NETGRID_TOKEN_SALT"))
            throw new FirstRunException("Die Runtimekonfiguration ist unvollständig.");
        return values;
    }

    private sealed record CliResult(int ExitCode, string Output, string Error);
}

internal sealed class FirstRunException(string message) : Exception(message);
internal sealed class FirstRunInstallationException(string messageKey) : Exception(messageKey)
{
    public string MessageKey { get; } = messageKey;
}
