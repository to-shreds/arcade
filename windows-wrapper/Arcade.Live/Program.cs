using Arcade.Windows.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Arcade.Windows;
internal sealed class Live : Form
{
    const string StartUrl = "https://arcade.toshreds.com/arcade/";
    readonly WebView2 web = new() { Dock = DockStyle.Fill };
    readonly Label status = new() { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter, Text = "Opening Arcade…" };
    readonly ExitPanel prompt;
    readonly Button exit = PasswordDialogs.MakeButton("🔒  Exit");
    readonly ParentPassword password;
    readonly string profile;
    readonly bool smoke;
    bool unlocked;
    Guard? guard;

    [STAThread]
    static int Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        bool smoke = args.SequenceEqual(["--check"]);
        string dir = smoke ? Directory.CreateTempSubdirectory("ArcadeCheck").FullName :
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FamilyArcadeLive");
        try
        {
            Directory.CreateDirectory(dir);
            using var session = File.Open(Path.Combine(dir,"active.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
            var path = Path.Combine(dir,"parent-settings.json");
            var settings = ParentSettings.Load(path);
            if (settings == null)
            {
                ParentPassword chosen;
                if (smoke) chosen = ParentPassword.Create("example-only");
                else
                {
                    using var dialog = PasswordDialogs.NewPassword("Arcade • Set your exit password");
                    if (dialog.ShowDialog() != DialogResult.OK) return 0;
                    chosen = dialog.Password!;
                }
                new ParentSettings(1, chosen, []).Save(path);
                settings = ParentSettings.Load(path)!;
            }
            using var window = new Live(settings.Password,Path.Combine(dir,"Browser"),smoke);
            Application.Run(window);
            return Environment.ExitCode;
        }
        catch (Exception e)
        {
            if (smoke) throw;
            MessageBox.Show("Arcade could not start. Close any other copy and retry.\n" + e.Message,"Arcade Live");
            return 1;
        }
    }

    Live(ParentPassword password, string profile, bool smoke)
    {
        this.password = password;
        this.profile = profile;
        this.smoke = smoke;
        Text = "Arcade Live";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        Bounds = Screen.PrimaryScreen!.Bounds;
        // Normal z-order keeps Task Manager usable after Ctrl+Alt+Delete.
        TopMost = false;
        MinimizeBox = MaximizeBox = false;
        BackColor = Color.FromArgb(9,13,30);
        ForeColor = Color.White;
        Font = new Font("Segoe UI",11);
        var bar = new Panel { Dock = DockStyle.Top, Height = 54, Padding = new Padding(8,6,8,6) };
        var home = PasswordDialogs.MakeButton("🏠  Home");
        home.Dock = DockStyle.Left;
        home.Enabled = false;
        exit.Dock = DockStyle.Right;
        bar.Controls.AddRange([home,exit]);
        Controls.AddRange([web,status,bar]);
        status.BringToFront();
        bar.SendToBack();
        home.Click += (_,_) => web.CoreWebView2.Navigate(StartUrl);
        prompt = new ExitPanel(password, ResumeGame, () => { unlocked = true; Close(); });
        Controls.Add(prompt);
        void ResumeGame()
        {
            AcceptButton = CancelButton = null;
            prompt.Input.Clear();
            prompt.Hide();
            bar.Show();
            web.Enabled = true;
            web.Show();
            web.Focus();
        }
        exit.Click += (_,_) =>
        {
            // Hide the native browser surface before showing any password UI.
            web.Enabled = false;
            web.Hide();
            bar.Hide();
            prompt.Open();
            AcceptButton = prompt.Submit;
            CancelButton = prompt.Back;
        };
        Activated += (_,_) => { if (prompt.Visible) prompt.Input.Focus(); };
        FormClosing += (_, e) => { if (!unlocked && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
        FormClosed += (_,_) => guard?.Dispose();
        Shown += async (_,_) =>
        {
            try
            {
                guard = new Guard(Handle);
                await OpenBrowser();
                if (IsDisposed) return;
                home.Enabled = true;
                if (smoke) await Check();
                else web.CoreWebView2.Navigate(StartUrl);
            }
            catch (Exception e)
            {
                if (IsDisposed) return;
                if (smoke) { File.WriteAllText("check-error.txt",e.ToString()); Environment.ExitCode = 1; }
                else MessageBox.Show(this,"Arcade could not start safely.\n" + e.Message,"Arcade Live");
                unlocked = true;
                Close();
            }
        };
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x112 && ((int)m.WParam & 0xfff0) is 0xf020 or 0xf030 or 0xf100 or 0xf120) return;
        base.WndProc(ref m);
        if (m.Msg == 0x7e && IsHandleCreated) Bounds = Screen.PrimaryScreen!.Bounds;
    }

    static bool Allowed(string uri) => Uri.TryCreate(uri, UriKind.Absolute, out var u) &&
        u.Scheme == "https" && u.IsDefaultPort && u.Host == "arcade.toshreds.com" &&
        u.UserInfo.Length == 0 && u.AbsolutePath.StartsWith("/arcade/", StringComparison.Ordinal);

    async Task OpenBrowser()
    {
        var env = await CoreWebView2Environment.CreateAsync(userDataFolder:profile,
            options:new CoreWebView2EnvironmentOptions { AllowSingleSignOnUsingOSPrimaryAccount=false });
        await web.EnsureCoreWebView2Async(env);
        web.AllowExternalDrop = false;
        var core = web.CoreWebView2;
        var s = core.Settings;
        s.AreBrowserAcceleratorKeysEnabled = s.AreDefaultContextMenusEnabled = s.AreDevToolsEnabled = false;
        s.AreHostObjectsAllowed = s.IsGeneralAutofillEnabled = s.IsPasswordAutosaveEnabled = false;
        s.IsBuiltInErrorPageEnabled = s.IsStatusBarEnabled = s.IsSwipeNavigationEnabled = s.IsWebMessageEnabled = false;
        core.NavigationStarting += (_,a) => a.Cancel = !Allowed(a.Uri);
        core.FrameNavigationStarting += (_,a) => a.Cancel = a.Uri != "about:blank" && !Allowed(a.Uri);
        core.NewWindowRequested += (_,a) => a.Handled = true;
        core.LaunchingExternalUriScheme += (_,a) => a.Cancel = true;
        core.DownloadStarting += (_,a) => { a.Cancel = true; a.Handled = true; };
        core.BasicAuthenticationRequested += (_,a) => a.Cancel = true;
        core.ClientCertificateRequested += (_,a) => a.Handled = true;
        core.ServerCertificateErrorDetected += (_,a) => a.Action = CoreWebView2ServerCertificateErrorAction.Cancel;
        core.PermissionRequested += (_,a) => { a.State = CoreWebView2PermissionState.Deny; a.Handled = true; };
        core.NavigationCompleted += (_,a) =>
        {
            if (a.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
            status.Visible = !a.IsSuccess || a.HttpStatusCode >= 400;
            if (status.Visible) status.Text = "Arcade could not connect. Check Wi-Fi and press Home to retry.";
        };
        core.ProcessFailed += (_,_) => { status.Text = "The browser stopped. Exit and reopen Arcade."; status.Visible = true; };
        await core.AddScriptToExecuteOnDocumentCreatedAsync("""
            (() => {
              for (const name of ['showOpenFilePicker','showDirectoryPicker','showSaveFilePicker','print','open'])
                Object.defineProperty(window,name,{value:undefined,configurable:false});
              for (const type of ['click','keydown','drop']) window.addEventListener(type,e=>{
                if(e.composedPath().some(el=>el instanceof HTMLInputElement && el.type==='file')){
                  e.preventDefault(); e.stopImmediatePropagation();
                }
              },true);
              const original = HTMLInputElement.prototype.showPicker;
              if(original) HTMLInputElement.prototype.showPicker=function(){
                if(this.type!=='file')return original.call(this);
              };
            })();
            """);
    }

    async Task Check()
    {
        void Assert(bool pass,string name) { if (!pass) throw new Exception(name); File.AppendAllText("checked.txt",name+"\n"); }
        Assert(password.Verify("example-only") && !password.Verify("wrong-password"),"password round trip");
        Assert(Allowed(StartUrl+"dots/?room=123456") && new[]{"file:///C:/","https://arcade.toshreds.com.example/arcade/","https://other.test/","http://arcade.toshreds.com/arcade/","https://arcade.toshreds.com/arcade/../admin"}.All(x=>!Allowed(x)),"navigation");
        foreach(var key in new[]{Keys.LWin, Keys.RWin, Keys.F11, Keys.F12}) Assert(Guard.Block(key,false,false,false),key.ToString());
        Assert(Guard.Block(Keys.Tab,true,false,false) && Guard.Block(Keys.F4,true,false,false) && Guard.Block(Keys.Escape,false,true,true) && Guard.Block(Keys.Escape,false,true,false),"system shortcuts");
        Assert(!Guard.Block(Keys.Space,false,false,false) && !Guard.Block(Keys.Escape,false,false,false) && !Guard.Block(Keys.Delete,true,true,false),"game keys and emergency");
        Close();
        Assert(!IsDisposed,"ordinary close cancelled");
        var core = web.CoreWebView2;
        var done = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        core.NavigationCompleted += (_,a) => done.TrySetResult(a.IsSuccess && a.HttpStatusCode == 200);
        core.Navigate(StartUrl);
        Assert(await done.Task.WaitAsync(TimeSpan.FromSeconds(45)),"live home");
        Assert(await core.ExecuteScriptAsync("typeof showOpenFilePicker==='undefined' && !!document.querySelector('#grid')") == "true","live Arcade DOM and picker guard");
        Assert(!TopMost, "normal window order for system recovery");
        web.Focus();
        exit.PerformClick();
        await Task.Delay(350);
        void VisiblePrompt()
        {
            var point = PointToClient(prompt.Input.PointToScreen(new Point(5,5)));
            Assert(prompt.Visible && !web.Visible && !web.Enabled && GetChildAtPoint(point,GetChildAtPointSkip.Invisible)==prompt
                && prompt.Input.Visible && prompt.Input.Width > 100 && prompt.Input.Height > 10
                && ClientRectangle.Contains(point) && prompt.Input.UseSystemPasswordChar, "visible password field above hidden game");
            Assert(prompt.Input.Focused, "password field has focus");
        }
        VisiblePrompt();
        prompt.Input.Text = "wrong-password";
        prompt.Submit.PerformClick();
        Assert(!unlocked && !prompt.Submit.Enabled && prompt.Input.Text.Length==0, "incorrect password rejected and cleared");
        VisiblePrompt();
        ProcessDialogKey(Keys.Escape);
        Assert(!prompt.Visible && web.Visible && web.Enabled && !unlocked,"Escape resumes game");
        exit.PerformClick();
        Assert(!prompt.Submit.Enabled, "retry delay survives cancel");
        prompt.Input.Text = "partial";
        prompt.Back.PerformClick();
        Assert(prompt.Input.Text.Length==0 && !prompt.Visible && web.Visible, "Cancel clears input and resumes");
        exit.PerformClick();
        await Task.Delay(1350);
        VisiblePrompt();
        prompt.Input.Text = "example-only";
        ProcessDialogKey(Keys.Enter);
        Assert(unlocked && !Visible, "password exit passed");
    }
}
