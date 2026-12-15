using System;
using System.Diagnostics;
using System.IO;

class Launcher {
  static void Main() {
    string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    string appExe = Path.Combine(localApp, "Programs", "Antigravity", "Antigravity.exe");
    string baseDir = AppDomain.CurrentDomain.BaseDirectory;
    string loaderJs = Path.Combine(baseDir, "inject", "loader.js");

    if (File.Exists(appExe)) {
      Process.Start(new ProcessStartInfo {
        FileName = appExe,
        Arguments = "--remote-debugging-port=9333 --remote-debugging-address=127.0.0.1",
        WorkingDirectory = Path.GetDirectoryName(appExe),
        UseShellExecute = false
      });
    }

    if (File.Exists(loaderJs)) {
      Process.Start(new ProcessStartInfo {
        FileName = "node",
        Arguments = "\"" + loaderJs + "\" --port 9333",
        WorkingDirectory = baseDir,
        CreateNoWindow = true,
        WindowStyle = ProcessWindowStyle.Hidden,
        UseShellExecute = false
      });
    }
  }
}
