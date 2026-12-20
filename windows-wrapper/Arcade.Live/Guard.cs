using System.Runtime.InteropServices;
namespace Arcade.Windows;

// Only suppress reserved keys while our window or its modal dialog owns focus.
// No typed input is retained. Never interfere with the secure desktop.
internal sealed class Guard : IDisposable
{
    private delegate nint Callback(int code, nint message, nint data);
    [DllImport("user32.dll")] static extern nint SetWindowsHookExW(int id, Callback proc, nint module, uint thread);
    [DllImport("kernel32.dll")] static extern nint GetModuleHandleW(nint name);
    [DllImport("user32.dll")] static extern nint CallNextHookEx(nint h, int code, nint message, nint data);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(nint h);
    [DllImport("user32.dll")] static extern nint GetForegroundWindow();
    [DllImport("user32.dll")] static extern nint GetAncestor(nint window, uint flags);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    readonly Callback callback;
    readonly nint owner;
    nint hook;
    internal Guard(nint window)
    {
        owner = window;
        callback = Filter;
        hook = SetWindowsHookExW(13, callback, GetModuleHandleW(0), 0);
        if (hook == 0) throw new InvalidOperationException("Windows shortcut protection could not start.");
    }
    internal static bool Block(Keys k, bool alt, bool ctrl, bool shift) =>
        k is Keys.LWin or Keys.RWin or Keys.F11 or Keys.F12 or Keys.Apps ||
        (alt && k is Keys.Tab or Keys.Escape or Keys.F4 or Keys.Space or Keys.PrintScreen) ||
        (ctrl && k is Keys.Escape or Keys.O or Keys.S or Keys.P or Keys.N or Keys.T or Keys.W or Keys.L or Keys.F4) ||
        (ctrl && shift && k is Keys.I or Keys.J or Keys.C or Keys.B) ||
        (alt && shift && k is Keys.NumLock);
    nint Filter(int code, nint message, nint data)
    {
        if (code >= 0 && GetAncestor(GetForegroundWindow(), 3) == owner &&
            Block((Keys)Marshal.ReadInt32(data), (Marshal.ReadInt32(data, 8) & 32) != 0 || GetAsyncKeyState(18)<0,
                GetAsyncKeyState(17)<0, GetAsyncKeyState(16)<0)) return 1;
        return CallNextHookEx(0, code, message, data);
    }
    public void Dispose()
    {
        if (hook != 0) UnhookWindowsHookEx(hook);
        hook = 0;
        GC.KeepAlive(callback);
    }
}
