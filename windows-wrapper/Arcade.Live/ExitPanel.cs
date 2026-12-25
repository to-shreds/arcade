using Arcade.Windows.Core;

namespace Arcade.Windows;

// A child control in the same window cannot end up behind its owner.
internal sealed class ExitPanel : Panel
{
    internal readonly TextBox Input = new() {
        UseSystemPasswordChar = true, MaxLength = 128, AccessibleName = "Parent password",
        Dock = DockStyle.Top, Font = new Font("Segoe UI", 15f)
    };
    internal readonly Button Submit = PasswordDialogs.MakeButton("Exit Arcade");
    internal readonly Button Back = PasswordDialogs.MakeButton("Cancel");
    internal readonly Label Message = new() {
        Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = Color.LightSalmon
    };
    readonly System.Windows.Forms.Timer timer = new() { Interval = 100 };
    readonly PasswordRetry retry = new();

    internal ExitPanel(ParentPassword password, Action cancel, Action verified)
    {
        Dock = DockStyle.Fill;
        Visible = false;
        var card = new TableLayoutPanel {
            AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink,
            ColumnCount = 1, RowCount = 5, Anchor = AnchorStyles.None,
            Padding = new Padding(24), BackColor = Color.FromArgb(31, 39, 65)
        };
        card.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 360));
        for (int i=0; i<5; i++) card.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        card.Controls.Add(new Label { Text="Exit Arcade", Font=new Font("Segoe UI",18f,FontStyle.Bold), AutoSize=true });
        card.Controls.Add(new Label { Text="Enter the parent password.", AutoSize=true, Margin=new Padding(3,12,3,6) });
        card.Controls.Add(Input);
        Message.MinimumSize = new Size(0,48);
        card.Controls.Add(Message);
        var buttons = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Fill, WrapContents = false };
        buttons.Controls.AddRange([Submit, Back]);
        card.Controls.Add(buttons);
        var center = new TableLayoutPanel { Dock=DockStyle.Fill, ColumnCount=1, RowCount=1, AutoScroll=true };
        center.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
        center.RowStyles.Add(new RowStyle(SizeType.Percent,100));
        center.Controls.Add(card);
        Controls.Add(center);
        Back.Click += (_,_) => cancel();
        Submit.Click += (_,_) =>
        {
            if (!Visible || !retry.Ready) return;
            bool ok = password.Verify(Input.Text);
            Input.Clear();
            if (ok) { retry.RecordSuccess(); verified(); return; }
            retry.RecordFailure();
            Message.Text = "Incorrect password. Try again shortly.";
            Submit.Enabled = false;
            timer.Start();
            Input.Focus();
        };
        timer.Tick += (_,_) =>
        {
            if (!retry.Ready) return;
            timer.Stop();
            Message.Text = "";
            Submit.Enabled = true;
        };
    }
    internal void Open()
    {
        Input.Clear();
        Submit.Enabled = retry.Ready;
        BringToFront();
        Show();
        Input.Focus();
    }
    protected override void Dispose(bool disposing)
    {
        if (disposing) timer.Dispose();
        base.Dispose(disposing);
    }
}
