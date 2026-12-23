using System.Reflection;

// Deliberately separate from the registry-bound production entry point.
// Runs only against a fresh synthetic fixture created by smoke-windows-first-run-reset.ts.
internal static class FirstRunResetIntegrationTests
{
    internal static void Run(Assembly assembly, string node, string cli, string programRoot, string dataRoot)
    {
        programRoot = Path.GetFullPath(programRoot);
        dataRoot = Path.GetFullPath(dataRoot);
        var fixture = Path.GetDirectoryName(programRoot)!;
        if (!Path.GetFileName(fixture).StartsWith("ng-first-run-reset-", StringComparison.Ordinal) ||
            !string.Equals(Path.GetDirectoryName(fixture), Path.TrimEndingDirectorySeparator(Path.GetFullPath(Path.GetTempPath())), StringComparison.OrdinalIgnoreCase) ||
            programRoot != Path.Combine(fixture, "program") || dataRoot != Path.Combine(fixture, "data") ||
            !File.Exists(Path.Combine(fixture, "synthetic-only")))
            throw new InvalidOperationException("reset_integration_requires_fresh_synthetic_fixture");

        Exception? failure = null;
        var thread = new Thread(() =>
        {
            try
            {
                var runtimeType = assembly.GetType("Netgrid.FirstRun.FirstRunRuntime", true)!;
                var formType = assembly.GetType("Netgrid.FirstRun.FirstRunForm", true)!;
                var reads = 0;
                var blockOnRead = int.MaxValue;
                Func<bool> gate = () => ++reads >= blockOnRead;
                var env = new Dictionary<string, string>
                {
                    ["NETGRID_DATA_ROOT"] = dataRoot,
                    ["NETGRID_TOKEN_SALT"] = "reset-integration-synthetic-salt",
                    ["NETGRID_ACCOUNT_ACCESS_MODE"] = "protected",
                    ["NODE_ENV"] = "production",
                };
                var runtime = Activator.CreateInstance(runtimeType, BindingFlags.Instance | BindingFlags.NonPublic,
                    null, [programRoot, Path.GetFullPath(node), Path.GetFullPath(cli), env, gate], null)!;
                var loader = typeof(FirstRunResetIntegrationTests).GetMethod(nameof(Loader), BindingFlags.Static | BindingFlags.NonPublic)!
                    .MakeGenericMethod(runtimeType).Invoke(null, [runtime])!;
                var answer = DialogResult.No;
                var errors = 0;
                var successes = 0;
                Func<string, string, MessageBoxButtons, MessageBoxIcon, MessageBoxDefaultButton, DialogResult> prompt =
                    (_, _, buttons, icon, defaultButton) =>
                    {
                        if (buttons == MessageBoxButtons.YesNo)
                        {
                            Check(defaultButton == MessageBoxDefaultButton.Button2, "confirmation_defaults_to_no");
                            return answer;
                        }
                        if (icon == MessageBoxIcon.Error) errors++;
                        if (icon == MessageBoxIcon.Information) successes++;
                        return DialogResult.OK;
                    };
                var authPath = Path.Combine(dataRoot, "runtime", "maintenance", "auth.json");
                var original = File.ReadAllBytes(authPath);
                const string replacement = "synthetic-reset-password-2026";
                var click = typeof(Button).GetMethod("OnClick", BindingFlags.Instance | BindingFlags.NonPublic)!;
                T Field<T>(Form form, string name) => (T)formType.GetField(name, BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(form)!;
                void Click(Form form, string name) => click.Invoke(Field<Button>(form, name), [EventArgs.Empty]);
                Form Open()
                {
                    var form = (Form)Activator.CreateInstance(formType, BindingFlags.Instance | BindingFlags.NonPublic,
                        null, [loader, prompt], null)!;
                    form.ShowInTaskbar = false;
                    form.StartPosition = FormStartPosition.Manual;
                    form.Location = new Point(-32000, -32000);
                    form.Show();
                    Wait((Task)formType.GetMethod("InitializeAsync", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(form, null)!);
                    Check(Field<bool>(form, "_alreadyInitialized"), "actual_existing_credential_detected");
                    return form;
                }
                void Enter(Form form)
                {
                    Click(form, "_reset");
                    Field<TextBox>(form, "_password").Text = replacement;
                    Field<TextBox>(form, "_confirmation").Text = replacement;
                }
                void Complete(Form form) => Wait((Task)formType.GetMethod("CompleteAsync", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(form, null)!);
                void Unchanged(string step) => Check(original.SequenceEqual(File.ReadAllBytes(authPath)), step);
                using (var form = Open())
                {
                    Enter(form);
                    Click(form, "_back");
                    Unchanged("back_no_mutation");
                    Enter(form);
                    Complete(form);
                    Unchanged("no_confirmation_no_mutation");
                    Check(Field<TextBox>(form, "_password").Text.Length == 0 &&
                        Field<TextBox>(form, "_confirmation").Text.Length == 0, "no_clears_password_inputs");
                    Enter(form);
                    Field<TextBox>(form, "_confirmation").Text = "synthetic-mismatch";
                    Complete(form);
                    Unchanged("mismatched_confirmation_no_mutation");
                    Field<TextBox>(form, "_password").Text = Field<TextBox>(form, "_confirmation").Text = "short";
                    Complete(form);
                    Unchanged("short_password_no_mutation");
                    Enter(form);
                    form.Close();
                    Unchanged("close_no_mutation");
                }
                using (var form = Open())
                {
                    Enter(form);
                    answer = DialogResult.Yes;
                    blockOnRead = reads + 1;
                    Complete(form);
                    Check(errors == 1 && successes == 0, "active_installation_reports_failure");
                    Unchanged("active_installation_no_mutation");
                    EnterAgain(form);
                    // Inside the actual ResetMaintenance path: let the two
                    // status guards pass, then block the reset's own guard.
                    blockOnRead = reads + 3;
                    Complete(form);
                    Check(errors == 2 && successes == 0, "installation_block_reports_failure");
                    Unchanged("installation_started_before_reset_no_mutation");
                    blockOnRead = int.MaxValue;
                    EnterAgain(form);
                    Complete(form);
                    Check(successes == 1 && errors == 2, "confirmed_reset_reports_success");
                    Check(!original.SequenceEqual(File.ReadAllBytes(authPath)), "confirmed_reset_updates_existing_credential");
                }
                Console.WriteLine("FIRST_RUN_RESET_INTEGRATION_OK actualCli=true registryAccess=false syntheticOnly=true");

                void EnterAgain(Form form)
                {
                    // Failure leaves the existing reset step open and reusable.
                    Field<TextBox>(form, "_password").Text = replacement;
                    Field<TextBox>(form, "_confirmation").Text = replacement;
                }
            }
            catch (Exception error) { failure = error; }
        });
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();
        if (failure is not null) throw failure;
    }

    private static Func<T> Loader<T>(object instance) => () => (T)instance;

    private static void Wait(Task task)
    {
        var deadline = DateTime.UtcNow.AddSeconds(70);
        while (!task.IsCompleted)
        {
            if (DateTime.UtcNow > deadline) throw new TimeoutException("first_run_reset_integration_timeout");
            Application.DoEvents();
            Thread.Sleep(10);
        }
        task.GetAwaiter().GetResult();
    }

    private static void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException("first_run_reset_integration_failed:" + name);
    }
}
