using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace ListMdInstaller
{
    public sealed class InstallOptions
    {
        public string InstallDir;
        public bool AssociateMarkdown;
        public bool DesktopShortcut;
        public bool StartMenuShortcut;
    }

    public sealed class InstallResult
    {
        public string ExePath;
        public bool NeedsWindowsChoice;
        public bool Associated;
    }

    public sealed class PayloadMeta
    {
        public long Offset;
        public long Length;
        public long UnpackedBytes;
        public byte[] Sha256;
    }

    public delegate void ProgressCallback(int stepIndex, int percent, string status, string detail);

    public static class SetupEngine
    {
        private static readonly byte[] Magic = Encoding.ASCII.GetBytes("LISTMD1!");
        private const int TrailerSize = 8 + 8 + 32 + 8; // payloadLen + unpackedLen + sha256 + magic
        private const string ProgId = "ListMD.Document";
        private static readonly string[] Extensions = { ".md", ".markdown", ".mdown", ".mkd", ".mdx" };

        [DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
        private static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);

        public static string GetDefaultInstallDir()
        {
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            return Path.Combine(local, "Programs", "\u041B\u0438\u0441\u0442");
        }

        public static bool IsAppRunning()
        {
            try
            {
                return Process.GetProcessesByName("\u041B\u0438\u0441\u0442").Length > 0;
            }
            catch
            {
                return false;
            }
        }

        public static PayloadMeta ReadPayloadMeta(string exePath)
        {
            using (FileStream fs = new FileStream(exePath, FileMode.Open, FileAccess.Read, FileShare.Read))
            {
                if (fs.Length < TrailerSize) return null;
                fs.Seek(-TrailerSize, SeekOrigin.End);
                byte[] buf = new byte[TrailerSize];
                int read = fs.Read(buf, 0, TrailerSize);
                if (read != TrailerSize) return null;

                for (int i = 0; i < 8; i++)
                {
                    if (buf[48 + i] != Magic[i]) return null;
                }

                long payloadLen = BitConverter.ToInt64(buf, 0);
                long unpackedLen = BitConverter.ToInt64(buf, 8);
                if (payloadLen <= 0 || payloadLen + TrailerSize > fs.Length) return null;

                byte[] hash = new byte[32];
                Buffer.BlockCopy(buf, 16, hash, 0, 32);

                PayloadMeta meta = new PayloadMeta();
                meta.Offset = fs.Length - TrailerSize - payloadLen;
                meta.Length = payloadLen;
                meta.UnpackedBytes = unpackedLen > 0 ? unpackedLen : 290L * 1024 * 1024;
                meta.Sha256 = hash;
                return meta;
            }
        }

        public static long GetFreeBytes(string path)
        {
            try
            {
                string root = Path.GetPathRoot(Path.GetFullPath(path));
                if (string.IsNullOrEmpty(root)) return -1;
                DriveInfo drive = new DriveInfo(root);
                return drive.IsReady ? drive.AvailableFreeSpace : -1;
            }
            catch
            {
                return -1;
            }
        }

        public static InstallResult Execute(InstallOptions opts, ProgressCallback report)
        {
            string targetDir = Path.GetFullPath(opts.InstallDir.Trim().TrimEnd('\\', '/'));
            string selfPath = Assembly.GetExecutingAssembly().Location;
            string tempSetup = Path.Combine(Path.GetTempPath(), "listmd-setup-" + Guid.NewGuid().ToString("N") + ".exe");

            // Snapshot previous HKCU .md defaults so unchecking the box preserves prior settings
            Dictionary<string, string> prevAssoc = SnapshotAssociations();

            try
            {
                // Step 1: Close running app & extract verified payload
                report(1, 3, "Подготовка установщика…", "Проверка запущенных процессов");
                CloseRunningApp();

                PayloadMeta meta = ReadPayloadMeta(selfPath);
                if (meta == null)
                {
                    throw new InvalidOperationException("Внутренний архив установки не найден. Пересоберите установщик командой npm run installer.");
                }

                ExtractAndVerify(selfPath, meta, tempSetup, delegate(double frac)
                {
                    int pct = 4 + (int)(frac * 18.0);
                    report(1, pct, "Подготовка установщика…", string.Format("Распаковка и проверка SHA-256 ({0}%)", (int)(frac * 100)));
                });

                // Step 2: Run embedded NSIS silently into chosen directory
                report(2, 24, "Копирование файлов…", targetDir);
                Directory.CreateDirectory(targetDir);

                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = tempSetup;
                // NSIS requires /D= to be last and unquoted even when path has spaces
                psi.Arguments = "/S /D=" + targetDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;

                using (Process proc = Process.Start(psi))
                {
                    if (proc == null)
                    {
                        throw new InvalidOperationException("Не удалось запустить распаковщик NSIS.");
                    }

                    int tick = 0;
                    while (!proc.WaitForExit(180))
                    {
                        tick++;
                        long curBytes = EstimateDirSize(targetDir);
                        double ratio = Math.Min(0.96, (double)curBytes / (double)meta.UnpackedBytes);
                        int pct = 24 + (int)(ratio * 58.0);
                        if (pct < 24 + Math.Min(12, tick / 3))
                        {
                            pct = 24 + Math.Min(12, tick / 3);
                        }
                        string detail = curBytes > 1024 * 1024
                            ? string.Format("Скопировано {0} МБ из ~{1} МБ", curBytes / (1024 * 1024), meta.UnpackedBytes / (1024 * 1024))
                            : "Инициализация распаковки…";
                        report(2, Math.Min(82, pct), "Копирование файлов…", detail);
                    }

                    if (proc.ExitCode != 0)
                    {
                        throw new InvalidOperationException("Внутренний установщик завершился с кодом " + proc.ExitCode + ".");
                    }
                }

                string exePath = ResolveInstalledExe(targetDir);
                if (string.IsNullOrEmpty(exePath))
                {
                    throw new FileNotFoundException("После распаковки не найден исполняемый файл «Лист.exe» в " + targetDir);
                }

                // Step 3: Reconcile shortcuts according to checkboxes
                report(3, 86, "Настройка ярлыков…", "Рабочий стол и меню «Пуск»");
                SyncShortcuts(exePath, opts.DesktopShortcut, opts.StartMenuShortcut);
                Thread.Sleep(180);

                // Step 4: Reconcile .md file associations
                report(4, 93, "Настройка ассоциаций…", ".md, .markdown, .mdx");
                bool needsChoice = false;
                if (opts.AssociateMarkdown)
                {
                    needsChoice = RegisterAssociations(exePath);
                }
                else
                {
                    RestoreAssociations(prevAssoc);
                }

                SHChangeNotify(0x08000000, 0x0000, IntPtr.Zero, IntPtr.Zero);
                report(4, 100, "Установка завершена", exePath);

                InstallResult result = new InstallResult();
                result.ExePath = exePath;
                result.Associated = opts.AssociateMarkdown;
                result.NeedsWindowsChoice = needsChoice;
                return result;
            }
            finally
            {
                try
                {
                    if (File.Exists(tempSetup)) File.Delete(tempSetup);
                }
                catch
                {
                    // ignore locked temp file
                }
            }
        }

        private static void CloseRunningApp()
        {
            Process[] procs = Process.GetProcessesByName("\u041B\u0438\u0441\u0442");
            foreach (Process p in procs)
            {
                try
                {
                    p.CloseMainWindow();
                    if (!p.WaitForExit(2500)) p.Kill();
                }
                catch
                {
                    // ignore process access race
                }
            }
        }

        private static void ExtractAndVerify(string selfPath, PayloadMeta meta, string destPath, Action<double> onProgress)
        {
            byte[] buffer = new byte[128 * 1024];
            long remaining = meta.Length;
            long copied = 0;

            using (SHA256 sha = SHA256.Create())
            using (FileStream src = new FileStream(selfPath, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (FileStream dst = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.None))
            {
                src.Seek(meta.Offset, SeekOrigin.Begin);
                int lastStep = -1;
                while (remaining > 0)
                {
                    int toRead = (int)Math.Min(buffer.Length, remaining);
                    int n = src.Read(buffer, 0, toRead);
                    if (n <= 0) throw new EndOfStreamException("Повреждённый пакет установщика.");
                    sha.TransformBlock(buffer, 0, n, buffer, 0);
                    dst.Write(buffer, 0, n);
                    remaining -= n;
                    copied += n;
                    int step = (int)((copied * 25) / meta.Length);
                    if (step != lastStep)
                    {
                        lastStep = step;
                        onProgress((double)copied / (double)meta.Length);
                    }
                }
                sha.TransformFinalBlock(new byte[0], 0, 0);
                byte[] actual = sha.Hash;
                for (int i = 0; i < 32; i++)
                {
                    if (actual[i] != meta.Sha256[i])
                    {
                        throw new InvalidDataException("Контрольная сумма SHA-256 не совпадает. Файл установщика повреждён.");
                    }
                }
            }
        }

        private static string ResolveInstalledExe(string targetDir)
        {
            string direct = Path.Combine(targetDir, "\u041B\u0438\u0441\u0442.exe");
            if (File.Exists(direct)) return direct;
            if (Directory.Exists(targetDir))
            {
                string[] exes = Directory.GetFiles(targetDir, "*.exe", SearchOption.TopDirectoryOnly);
                foreach (string f in exes)
                {
                    string name = Path.GetFileName(f);
                    if (!name.StartsWith("Uninstall", StringComparison.OrdinalIgnoreCase))
                    {
                        return f;
                    }
                }
            }
            return null;
        }

        private static long EstimateDirSize(string dir)
        {
            if (!Directory.Exists(dir)) return 0;
            long total = 0;
            try
            {
                foreach (string file in Directory.GetFiles(dir, "*", SearchOption.AllDirectories))
                {
                    try { total += new FileInfo(file).Length; } catch { }
                }
            }
            catch
            {
                // directory still changing during extract
            }
            return total;
        }

        private static void SyncShortcuts(string exePath, bool wantDesktop, bool wantStartMenu)
        {
            string desktopLnk = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                "\u041B\u0438\u0441\u0442.lnk"
            );
            string startDir = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            string startLnk = Path.Combine(startDir, "\u041B\u0438\u0441\u0442.lnk");

            if (wantDesktop)
            {
                CreateShortcut(desktopLnk, exePath, "\u041B\u0438\u0441\u0442 \u2014 \u0440\u0435\u0434\u0430\u043A\u0442\u043E\u0440 Markdown");
            }
            else if (File.Exists(desktopLnk))
            {
                try { File.Delete(desktopLnk); } catch { }
            }

            if (wantStartMenu)
            {
                CreateShortcut(startLnk, exePath, "\u041B\u0438\u0441\u0442 \u2014 \u0440\u0435\u0434\u0430\u043A\u0442\u043E\u0440 Markdown");
            }
            else if (File.Exists(startLnk))
            {
                try { File.Delete(startLnk); } catch { }
            }
        }

        private static void CreateShortcut(string lnkPath, string targetExe, string description)
        {
            try
            {
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                if (shellType == null) return;
                object shell = Activator.CreateInstance(shellType);
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
                Type scType = shortcut.GetType();
                scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { targetExe });
                scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { Path.GetDirectoryName(targetExe) });
                scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { targetExe + ",0" });
                scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description });
                scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
                Marshal.FinalReleaseComObject(shortcut);
                Marshal.FinalReleaseComObject(shell);
            }
            catch
            {
                // NSIS already creates default shortcuts if enabled
            }
        }

        private static Dictionary<string, string> SnapshotAssociations()
        {
            Dictionary<string, string> map = new Dictionary<string, string>();
            foreach (string ext in Extensions)
            {
                using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Classes\" + ext))
                {
                    map[ext] = k != null ? (k.GetValue("") as string) : null;
                }
            }
            return map;
        }

        private static void RestoreAssociations(Dictionary<string, string> prev)
        {
            foreach (KeyValuePair<string, string> kv in prev)
            {
                try
                {
                    using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Classes\" + kv.Key, true))
                    {
                        if (k == null) continue;
                        if (kv.Value == null) k.DeleteValue("", false);
                        else k.SetValue("", kv.Value);
                    }
                }
                catch { }
            }
        }

        private static bool RegisterAssociations(string exePath)
        {
            string openCmd = string.Format("\"{0}\" \"%1\"", exePath);
            string iconRef = string.Format("\"{0}\",0", exePath);

            using (RegistryKey pk = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ProgId))
            {
                pk.SetValue("", "Документ Markdown (Лист)");
                pk.SetValue("FriendlyTypeName", "Документ Markdown");
            }
            using (RegistryKey ik = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ProgId + @"\DefaultIcon"))
            {
                ik.SetValue("", iconRef);
            }
            using (RegistryKey sk = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ProgId + @"\shell\open"))
            {
                sk.SetValue("FriendlyAppName", "Лист");
            }
            using (RegistryKey ck = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ProgId + @"\shell\open\command"))
            {
                ck.SetValue("", openCmd);
            }

            string exeName = Path.GetFileName(exePath);
            using (RegistryKey ak = Registry.CurrentUser.CreateSubKey(@"Software\Classes\Applications\" + exeName))
            {
                ak.SetValue("FriendlyAppName", "Лист");
            }
            using (RegistryKey ack = Registry.CurrentUser.CreateSubKey(@"Software\Classes\Applications\" + exeName + @"\shell\open\command"))
            {
                ack.SetValue("", openCmd);
            }

            using (RegistryKey cap = Registry.CurrentUser.CreateSubKey(@"Software\ListMD\Capabilities"))
            {
                cap.SetValue("ApplicationName", "Лист");
                cap.SetValue("ApplicationDescription", "Редактор и просмотрщик Markdown-документов");
            }
            using (RegistryKey reg = Registry.CurrentUser.CreateSubKey(@"Software\RegisteredApplications"))
            {
                reg.SetValue("ListMD", @"Software\ListMD\Capabilities");
            }

            bool hasOtherChoice = false;
            foreach (string ext in Extensions)
            {
                using (RegistryKey ek = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ext))
                {
                    ek.SetValue("", ProgId);
                }
                using (RegistryKey ow = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + ext + @"\OpenWithProgids"))
                {
                    ow.SetValue(ProgId, "");
                }
                using (RegistryKey st = Registry.CurrentUser.CreateSubKey(@"Software\Classes\Applications\" + exeName + @"\SupportedTypes"))
                {
                    st.SetValue(ext, "");
                }
                using (RegistryKey fa = Registry.CurrentUser.CreateSubKey(@"Software\ListMD\Capabilities\FileAssociations"))
                {
                    fa.SetValue(ext, ProgId);
                }
                using (RegistryKey uc = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\" + ext + @"\UserChoice"))
                {
                    string cur = uc != null ? (uc.GetValue("ProgId") as string) : null;
                    if (!string.IsNullOrEmpty(cur) && !cur.Equals(ProgId, StringComparison.OrdinalIgnoreCase))
                    {
                        hasOtherChoice = true;
                    }
                }
            }

            return hasOtherChoice;
        }
    }
}
