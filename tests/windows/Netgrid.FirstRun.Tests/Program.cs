using System.Reflection;
using System.Text.Json;

ApplicationConfiguration.Initialize();
var assembly = Assembly.Load("NETGRID.FirstRun");
var uiText = assembly.GetType("Netgrid.Windows.UiText", true)!;
using var stream = assembly.GetManifestResourceStream("NETGRID.WindowsUiStrings.json")!;
var catalog = JsonSerializer.Deserialize<Dictionary<string, Dictionary<string, string>>>(stream)!;
var previewRoot = args.Length == 2 && args[0] == "--render-to" ? Path.GetFullPath(args[1]) : null;
if (previewRoot is not null) Directory.CreateDirectory(previewRoot);
var checks = 0;
if (args.Length == 5 && args[0] == "--reset-integration")
{
    FirstRunResetIntegrationTests.Run(assembly, args[1], args[2], args[3], args[4]);
    return;
}
if (args.Length != 0 && previewRoot is null) throw new ArgumentException("unknown_first_run_test_arguments");
checks += InstallationGuardTests.Run(assembly);
var automaticAllowed = assembly.GetType("Netgrid.FirstRun.Program", true)!.GetMethod("IsAutomaticLaunchAllowed", BindingFlags.Static | BindingFlags.NonPublic)!;
foreach (var (interactive, system, elevated, expected) in new[] { (true, false, false, true), (true, true, false, false), (true, false, true, false), (false, false, false, false) })
    Assert((bool)automaticAllowed.Invoke(null, [interactive, system, elevated])! == expected, "automatic_first_run_only_interactive_unelevated_user");
Exception? testFailure = null;
var thread = new Thread(() =>
{
    try
    {
        foreach (var language in new[] { "de", "en", "fr" })
        {
            uiText.GetMethod("Use")!.Invoke(null, [language]);
            using var form = (Form)Activator.CreateInstance(assembly.GetType("Netgrid.FirstRun.FirstRunForm", true)!)!;
            T Field<T>(string name) => (T)form.GetType().GetField(name, BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(form)!;
            var password = Field<TextBox>("_password");
            var confirmation = Field<TextBox>("_confirmation");
            var showPassword = Field<Button>("_passwordVisibility");
            var showConfirmation = Field<Button>("_confirmationVisibility");
            var click = typeof(Button).GetMethod("OnClick", BindingFlags.Instance | BindingFlags.NonPublic)!;
            var configurationChecked = form.GetType().GetMethod("ConfigurationChecked", BindingFlags.Instance | BindingFlags.NonPublic)!;
            var begin = Field<Button>("_begin");
            var back = Field<Button>("_back");
            var reset = Field<Button>("_reset");
            Assert(!begin.Enabled, "choice_waits_for_configuration_check");
            ShowOffscreen(form);
            configurationChecked.Invoke(form, [false]);
            Assert(!Field<bool>("_enteringPassword") && ReferenceEquals(form.AcceptButton, begin), "first_step_asks_before_password_entry");
            Render("choice", [begin, Field<Button>("_later")]);
            click.Invoke(begin, [EventArgs.Empty]);
            Assert(Field<bool>("_enteringPassword") && ReferenceEquals(form.AcceptButton, Field<Button>("_complete")), "only_explicit_choice_opens_password_step");
            Assert(password.UseSystemPasswordChar && confirmation.UseSystemPasswordChar, "both_passwords_masked_by_default");
            // Synthetic component data only: no runtime, credential file or auth CLI.
            password.Text = "component-only-example";
            confirmation.Text = password.Text;
            click.Invoke(showPassword, [EventArgs.Empty]);
            Assert(!password.UseSystemPasswordChar && confirmation.UseSystemPasswordChar, "visibility_is_independent");
            Assert(showPassword.Text == catalog[language]["first.password.hide"], "hide_action_localized");
            Assert(!showPassword.AccessibleName!.Contains(password.Text, StringComparison.Ordinal), "accessible_name_never_contains_password");
            click.Invoke(showConfirmation, [EventArgs.Empty]);
            Assert(!confirmation.UseSystemPasswordChar, "confirmation_can_be_revealed");
            click.Invoke(showPassword, [EventArgs.Empty]);
            Assert(password.UseSystemPasswordChar && password.Text == "component-only-example", "toggle_keeps_input_unchanged");
            Assert(showPassword.Text == catalog[language]["first.password.show"], "show_action_localized");
            typeof(Form).GetMethod("OnDeactivate", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(form, [EventArgs.Empty]);
            Assert(password.UseSystemPasswordChar && confirmation.UseSystemPasswordChar, "leaving_dialog_remasks_both");
            click.Invoke(showPassword, [EventArgs.Empty]);
            form.GetType().GetMethod("ToggleInputs", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(form, [false]);
            Assert(password.UseSystemPasswordChar && !showPassword.Enabled && !showConfirmation.Enabled, "submission_remasks_and_disables_reveal");
            form.GetType().GetMethod("ToggleInputs", BindingFlags.Instance | BindingFlags.NonPublic)!.Invoke(form, [true]);
            Assert(showPassword.Enabled && showConfirmation.Enabled, "retry_enables_visibility_controls");
            var laterHelp = Field<Label>("_laterHelp");
            Assert(laterHelp.Text == string.Format(catalog[language]["first.later.help"], catalog[language]["first.title"]), "later_explains_named_start_menu_entry");
            Assert((int)form.GetType().GetProperty("ResultCode")!.GetValue(form)! == 1, "skip_does_not_report_bootstrap_success");
            password.Clear();
            confirmation.Clear();
            password.Text = confirmation.Text = "discarded-component-example";
            click.Invoke(back, [EventArgs.Empty]);
            Assert(!Field<bool>("_enteringPassword") && password.Text.Length == 0 && confirmation.Text.Length == 0, "back_returns_to_choice_and_clears_inputs");
            Assert(password.UseSystemPasswordChar && confirmation.UseSystemPasswordChar, "back_remasks_both_inputs");
            click.Invoke(begin, [EventArgs.Empty]);
            Field<Label>("_accountMode").Text = catalog[language]["first.account.protected"];
            Render("password", [showPassword, showConfirmation, back, Field<Button>("_complete")]);
            configurationChecked.Invoke(form, [true]);
            Assert(!begin.Enabled && !password.Enabled && reset.Enabled && Field<Button>("_complete").Enabled, "existing_credential_offers_use_or_explicit_reset_not_bootstrap");
            Assert(Field<Button>("_complete").Text == catalog[language]["first.existing.use"], "existing_use_is_localized");
            Assert(Field<Label>("_status").Text == catalog[language]["first.exists"], "existing_credential_explained");
            Render("existing", [Field<Button>("_complete"), reset]);
            click.Invoke(reset, [EventArgs.Empty]);
            Assert(Field<bool>("_enteringPassword") && password.Enabled && confirmation.Enabled && password.UseSystemPasswordChar && confirmation.UseSystemPasswordChar, "reset_only_after_explicit_choice_masks_new_password");
            Assert(Field<Label>("_intro").Text == catalog[language]["first.reset.body"], "reset_impact_is_explicit");
            Assert(Field<Button>("_complete").Text == catalog[language]["first.reset.complete"], "reset_completion_is_distinct");
            password.Text = confirmation.Text = "discarded-reset-component-example";
            Render("reset", [showPassword, showConfirmation, back, Field<Button>("_complete")]);
            click.Invoke(back, [EventArgs.Empty]);
            Assert(!Field<bool>("_enteringPassword") && Field<bool>("_alreadyInitialized") && password.Text.Length == 0 && confirmation.Text.Length == 0, "reset_back_preserves_existing_and_clears_inputs");
            Assert(!password.Enabled && (int)form.GetType().GetProperty("ResultCode")!.GetValue(form)! == 1, "reset_back_does_not_report_success");
            // Reproduce the direct existing-credential launch separately, not
            // by hiding or re-creating this window on each state change.
            using (var direct = (Form)Activator.CreateInstance(form.GetType())!)
            {
                T Direct<T>(string name) => (T)direct.GetType().GetField(name, BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(direct)!;
                ShowOffscreen(direct);
                configurationChecked.Invoke(direct, [true]);
                var firstWidth = direct.ClientSize.Width;
                for (var cycle = 1; cycle <= 4; cycle++)
                {
                    click.Invoke(Direct<Button>("_reset"), [EventArgs.Empty]);
                    CheckGeometry(direct, "direct-reset", [Direct<Button>("_passwordVisibility"), Direct<Button>("_confirmationVisibility"), Direct<Button>("_back"), Direct<Button>("_complete")],
                        [Direct<Label>("_heading"), Direct<Label>("_intro"), Direct<Label>("_status")]);
                    Assert(direct.ClientSize.Width == firstWidth, "reset_width_stable_after_transition");
                    click.Invoke(Direct<Button>("_back"), [EventArgs.Empty]);
                    CheckGeometry(direct, "direct-existing", [Direct<Button>("_reset"), Direct<Button>("_complete")], [Direct<Label>("_heading"), Direct<Label>("_intro"), Direct<Label>("_status")]);
                    Assert(direct.ClientSize.Width == firstWidth, "existing_width_stable_after_transition");
                }
            }
            Console.WriteLine($"FIRST_RUN_GEOMETRY_OK language={language} dpi={form.DeviceDpi} cycles=4");
            var runtimeType = assembly.GetType("Netgrid.FirstRun.FirstRunRuntime", true)!;
            var samePath = runtimeType.GetMethod("SameRegisteredPath", BindingFlags.Static | BindingFlags.NonPublic)!;
            Assert((bool)samePath.Invoke(null, [@"D:\NETGRID-custom", @"d:\NETGRID-custom\"])!, "registered_custom_path_matches_case_and_trailing_separator");
            Assert(!(bool)samePath.Invoke(null, [@"D:\NETGRID-custom", @"D:\wrong"])! && !(bool)samePath.Invoke(null, [@"D:\NETGRID-custom", "relative"])!, "wrong_or_relative_registered_path_rejected");
            using var deferred = (Form)Activator.CreateInstance(form.GetType())!;
            var later = (Button)form.GetType().GetField("_later", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(deferred)!;
            configurationChecked.Invoke(deferred, [false]);
            click.Invoke(later, [EventArgs.Empty]);
            Assert((int)form.GetType().GetProperty("ResultCode")!.GetValue(deferred)! == 1, "defer_closes_without_success_or_password");
            Assert(form.GetType().GetField("_runtime", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(deferred) is null, "defer_component_never_loads_runtime");

            void Render(string step, Button[] buttons)
            {
                Assert(Field<object?>("_runtime") is null, "view_preview_never_loads_installed_runtime");
                CheckGeometry(form, step, buttons, [Field<Label>("_heading"), Field<Label>("_intro"), Field<Label>("_accountMode"), Field<Label>("_status"), Field<Label>("_laterHelp")]);
                Assert(password.Visible == (step == "password" || step == "reset"), "password_fields_only_on_password_step");
                Assert(Field<Button>("_later").Visible == (step == "choice"), "defer_only_before_password_entry");
                Assert(Field<Label>("_laterHelp").Visible == (step == "choice"), "defer_explanation_only_on_choice_step");
                if (step == "password" || step == "reset") Assert(back.Right <= Field<Button>("_complete").Left, "back_precedes_completion_visually");
                if (previewRoot is not null)
                {
                    using var bitmap = new Bitmap(form.Width, form.Height);
                    form.DrawToBitmap(bitmap, new Rectangle(Point.Empty, bitmap.Size));
                    bitmap.Save(Path.Combine(previewRoot, $"first-run-{language}-{step}.png"), System.Drawing.Imaging.ImageFormat.Png);
                }
            }
        }
    }
    catch (Exception exception) { testFailure = exception; }
});
thread.SetApartmentState(ApartmentState.STA);
thread.Start();
thread.Join();
if (testFailure is not null) throw testFailure;
Console.WriteLine($"FIRST_RUN_UI_TESTS_OK checks={checks} languages=de,en,fr runtimeStarted=false");
void Assert(bool condition, string name)
{
    if (!condition) throw new Exception($"first_run_ui_test_failed:{name}");
    checks++;
}

void ShowOffscreen(Form form)
{
    form.ShowInTaskbar = false;
    form.StartPosition = FormStartPosition.Manual;
    form.Location = new Point(-32000, -32000);
    form.Show();
    Application.DoEvents();
}

void CheckGeometry(Form form, string step, Button[] buttons, Label[] labels)
{
    Application.DoEvents();
    form.PerformLayout();
    foreach (var button in buttons)
    {
        Assert(button.Visible, "step_action_is_visible:" + step);
        Assert(form.ClientRectangle.Contains(form.RectangleToClient(button.RectangleToScreen(button.ClientRectangle))), "button_inside_dialog:" + step);
        Assert(button.Width >= button.GetPreferredSize(Size.Empty).Width, "button_text_not_clipped:" + step);
    }
    foreach (var label in labels.Where(label => label.Visible && label.Text.Length > 0))
    {
        Assert(form.ClientRectangle.Contains(form.RectangleToClient(label.RectangleToScreen(label.ClientRectangle))), "label_inside_dialog:" + step);
        Assert(label.Height >= label.GetPreferredSize(new Size(label.Width, 0)).Height, "label_text_not_clipped:" + step);
    }
}
