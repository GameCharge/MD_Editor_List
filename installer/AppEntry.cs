using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Forms = System.Windows.Forms;

namespace ListMdInstaller
{
    public static class AppEntry
    {
        private static Window _win;
        private static bool _isInstalling;
        private static string _installedExe;
        private static string _installedDir;
        private static long _requiredBytes = 290L * 1024 * 1024;

        [STAThread]
        public static int Main(string[] args)
        {
            // Headless preview export for QA screenshot inspection
            if (args.Length >= 2 && args[0] == "--render-previews")
            {
                return RenderPreviewScreenshots(args[1]);
            }

            // Optional unattended test/enterprise flag: --silent [targetDir] [--no-assoc] [--no-shortcuts]
            if (args.Length >= 1 && args[0] == "--silent")
            {
                return RunSilentCli(args);
            }

            Application app = new Application();
            _win = LoadWindow();
            WireEvents(_win);
            app.Run(_win);
            return 0;
        }

        private static int RunSilentCli(string[] args)
        {
            try
            {
                InstallOptions opts = new InstallOptions();
                opts.InstallDir = SetupEngine.GetDefaultInstallDir();
                opts.AssociateMarkdown = true;
                opts.DesktopShortcut = true;
                opts.StartMenuShortcut = true;

                for (int i = 1; i < args.Length; i++)
                {
                    if (args[i] == "--no-assoc") opts.AssociateMarkdown = false;
                    else if (args[i] == "--no-shortcuts")
                    {
                        opts.DesktopShortcut = false;
                        opts.StartMenuShortcut = false;
                    }
                    else if (!args[i].StartsWith("--")) opts.InstallDir = args[i];
                }

                SetupEngine.Execute(opts, delegate { });
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex.Message);
                return 1;
            }
        }

        private static Window LoadWindow()
        {
            Assembly asm = Assembly.GetExecutingAssembly();
            using (Stream s = asm.GetManifestResourceStream("MainWindow.xaml"))
            {
                if (s == null) throw new InvalidOperationException("Missing embedded MainWindow.xaml");
                using (StreamReader sr = new StreamReader(s, System.Text.Encoding.UTF8))
                {
                    Window w = (Window)XamlReader.Parse(sr.ReadToEnd());
                    try
                    {
                        using (Stream iconStream = asm.GetManifestResourceStream("icon.ico"))
                        {
                            if (iconStream != null)
                            {
                                w.Icon = BitmapFrame.Create(iconStream, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
                            }
                        }
                    }
                    catch { }
                    return w;
                }
            }
        }

        private static T El<T>(Window w, string name) where T : class
        {
            return w.FindName(name) as T;
        }

        private static void WireEvents(Window w)
        {
            PayloadMeta meta = SetupEngine.ReadPayloadMeta(Assembly.GetExecutingAssembly().Location);
            if (meta != null) _requiredBytes = meta.UnpackedBytes;

            TextBox pathInput = El<TextBox>(w, "PathInput");
            pathInput.Text = SetupEngine.GetDefaultInstallDir();
            UpdateFreeSpace(w, pathInput.Text);
            pathInput.TextChanged += delegate { UpdateFreeSpace(w, pathInput.Text); };

            if (SetupEngine.IsAppRunning())
            {
                El<Border>(w, "RunningBanner").Visibility = Visibility.Visible;
            }

            // Drag window from left brand panel or top bar
            MouseButtonEventHandler dragHandler = delegate(object s, MouseButtonEventArgs e)
            {
                if (e.ChangedButton == MouseButton.Left)
                {
                    try { w.DragMove(); } catch { }
                }
            };
            El<Border>(w, "LeftDragArea").MouseDown += dragHandler;
            El<Grid>(w, "TopDragArea").MouseDown += dragHandler;

            El<Button>(w, "MinBtn").Click += delegate { w.WindowState = WindowState.Minimized; };
            El<Button>(w, "CloseBtn").Click += delegate
            {
                if (_isInstalling) return;
                w.Close();
            };

            El<Button>(w, "BrowseBtn").Click += delegate
            {
                using (Forms.FolderBrowserDialog dlg = new Forms.FolderBrowserDialog())
                {
                    dlg.Description = "Выберите папку для установки «Листа»";
                    dlg.ShowNewFolderButton = true;
                    if (Directory.Exists(pathInput.Text)) dlg.SelectedPath = pathInput.Text;
                    if (dlg.ShowDialog() == Forms.DialogResult.OK && !string.IsNullOrEmpty(dlg.SelectedPath))
                    {
                        string sel = dlg.SelectedPath;
                        if (!sel.EndsWith("\u041B\u0438\u0441\u0442", StringComparison.OrdinalIgnoreCase) &&
                            Directory.Exists(sel) && Directory.GetFileSystemEntries(sel).Length > 0)
                        {
                            sel = System.IO.Path.Combine(sel, "\u041B\u0438\u0441\u0442");
                        }
                        pathInput.Text = sel;
                    }
                }
            };

            El<Button>(w, "InstallBtn").Click += delegate { StartInstall(w); };
            El<Button>(w, "RetryBtn").Click += delegate { ShowScreen(w, "welcome"); };
            El<Button>(w, "ErrorCloseBtn").Click += delegate { w.Close(); };

            CheckBox chkLaunch = El<CheckBox>(w, "ChkLaunch");
            Button finishBtn = El<Button>(w, "FinishBtn");
            chkLaunch.Checked += delegate { finishBtn.Content = "Запустить Лист"; };
            chkLaunch.Unchecked += delegate { finishBtn.Content = "Готово"; };

            finishBtn.Click += delegate
            {
                if (chkLaunch.IsChecked == true && !string.IsNullOrEmpty(_installedExe) && File.Exists(_installedExe))
                {
                    try
                    {
                        Process.Start(new ProcessStartInfo(_installedExe) { UseShellExecute = true });
                    }
                    catch { }
                }
                w.Close();
            };

            Action openDir = delegate
            {
                if (!string.IsNullOrEmpty(_installedDir) && Directory.Exists(_installedDir))
                {
                    try { Process.Start("explorer.exe", _installedDir); } catch { }
                }
            };
            El<Button>(w, "OpenFolderBtn").Click += delegate { openDir(); };
            El<TextBlock>(w, "DonePathText").MouseLeftButtonUp += delegate { openDir(); };

            El<Button>(w, "OpenSettingsBtn").Click += delegate
            {
                try { Process.Start(new ProcessStartInfo("ms-settings:defaultapps") { UseShellExecute = true }); } catch { }
            };
        }

        private static void UpdateFreeSpace(Window w, string path)
        {
            TextBlock lbl = El<TextBlock>(w, "SpaceLabel");
            long reqMb = Math.Max(50, _requiredBytes / (1024 * 1024));
            long free = SetupEngine.GetFreeBytes(path);
            if (free > 0)
            {
                double freeGb = free / (1024.0 * 1024.0 * 1024.0);
                lbl.Text = string.Format("~{0} МБ, свободно {1:0.0} ГБ", reqMb, freeGb);
                lbl.Foreground = free < _requiredBytes + 64L * 1024 * 1024
                    ? BrushOf("#B42318")
                    : BrushOf("#707E8E");
            }
            else
            {
                lbl.Text = string.Format("~{0} МБ", reqMb);
                lbl.Foreground = BrushOf("#707E8E");
            }
        }

        private static void StartInstall(Window w)
        {
            string target = El<TextBox>(w, "PathInput").Text.Trim();
            if (string.IsNullOrEmpty(target)) return;

            InstallOptions opts = new InstallOptions();
            opts.InstallDir = target;
            opts.AssociateMarkdown = El<CheckBox>(w, "ChkAssoc").IsChecked == true;
            opts.DesktopShortcut = El<CheckBox>(w, "ChkDesktop").IsChecked == true;
            opts.StartMenuShortcut = El<CheckBox>(w, "ChkStartMenu").IsChecked == true;

            _isInstalling = true;
            El<Button>(w, "CloseBtn").IsEnabled = false;
            ShowScreen(w, "progress");
            ApplyProgress(w, 1, 2, "Подготовка установщика…", "Запуск…");

            Thread worker = new Thread(delegate()
            {
                try
                {
                    InstallResult res = SetupEngine.Execute(opts, delegate(int step, int pct, string status, string detail)
                    {
                        w.Dispatcher.BeginInvoke(new Action(delegate()
                        {
                            ApplyProgress(w, step, pct, status, detail);
                        }));
                    });

                    w.Dispatcher.BeginInvoke(new Action(delegate()
                    {
                        _isInstalling = false;
                        El<Button>(w, "CloseBtn").IsEnabled = true;
                        _installedExe = res.ExePath;
                        _installedDir = System.IO.Path.GetDirectoryName(res.ExePath);
                        El<TextBlock>(w, "DonePathText").Text = _installedDir;
                        TextBlock assocLbl = El<TextBlock>(w, "DoneAssocText");
                        if (res.Associated)
                        {
                            assocLbl.Text = res.NeedsWindowsChoice
                                ? "«Лист» добавлен в список приложений для .md"
                                : "Файлы .md привязаны к «Листу» по умолчанию";
                            assocLbl.Foreground = BrushOf(res.NeedsWindowsChoice ? "#8A5608" : "#1B6B4C");
                            El<Border>(w, "UserChoiceBanner").Visibility = res.NeedsWindowsChoice ? Visibility.Visible : Visibility.Collapsed;
                        }
                        else
                        {
                            assocLbl.Text = "Ассоциации .md не изменялись";
                            assocLbl.Foreground = BrushOf("#566373");
                            El<Border>(w, "UserChoiceBanner").Visibility = Visibility.Collapsed;
                        }
                        ShowScreen(w, "done");
                    }));
                }
                catch (Exception ex)
                {
                    w.Dispatcher.BeginInvoke(new Action(delegate()
                    {
                        _isInstalling = false;
                        El<Button>(w, "CloseBtn").IsEnabled = true;
                        El<TextBlock>(w, "ErrorSummaryText").Text = ex.Message;
                        El<TextBox>(w, "ErrorDetailsBox").Text = ex.ToString();
                        ShowScreen(w, "error");
                    }));
                }
            });
            worker.IsBackground = true;
            worker.Start();
        }

        private static void ShowScreen(Window w, string screen)
        {
            DockPanel vw = El<DockPanel>(w, "ViewWelcome");
            DockPanel vp = El<DockPanel>(w, "ViewProgress");
            DockPanel vd = El<DockPanel>(w, "ViewDone");
            DockPanel ve = El<DockPanel>(w, "ViewError");

            vw.Visibility = screen == "welcome" ? Visibility.Visible : Visibility.Collapsed;
            vp.Visibility = screen == "progress" ? Visibility.Visible : Visibility.Collapsed;
            vd.Visibility = screen == "done" ? Visibility.Visible : Visibility.Collapsed;
            ve.Visibility = screen == "error" ? Visibility.Visible : Visibility.Collapsed;

            El<Ellipse>(w, "Dot1").Fill = BrushOf(screen == "welcome" ? "#1B4965" : "#9BB7C9");
            El<Ellipse>(w, "Dot2").Fill = BrushOf(screen == "progress" ? "#1B4965" : (screen == "done" ? "#9BB7C9" : "#D7DFE7"));
            El<Ellipse>(w, "Dot3").Fill = BrushOf(screen == "done" ? "#1B6B4C" : (screen == "error" ? "#A12622" : "#D7DFE7"));

            UIElement active = screen == "welcome" ? (UIElement)vw
                : screen == "progress" ? (UIElement)vp
                : screen == "done" ? (UIElement)vd
                : (UIElement)ve;

            DoubleAnimation fade = new DoubleAnimation(0.0, 1.0, TimeSpan.FromMilliseconds(160));
            active.BeginAnimation(UIElement.OpacityProperty, fade);
        }

        private static void ApplyProgress(Window w, int activeStep, int percent, string status, string detail)
        {
            percent = Math.Max(0, Math.Min(100, percent));
            El<TextBlock>(w, "ProgressStatusText").Text = status;
            El<TextBlock>(w, "ProgressSubText").Text = detail;
            El<TextBlock>(w, "ProgressPctText").Text = percent + "%";

            Border track = El<Border>(w, "ProgressTrack");
            Border fill = El<Border>(w, "ProgressFill");
            double trackW = track.ActualWidth > 10 ? track.ActualWidth : 404.0;
            fill.Width = trackW * (percent / 100.0);

            for (int i = 1; i <= 4; i++)
            {
                Border dot = El<Border>(w, "StepDot" + i);
                TextBlock icon = El<TextBlock>(w, "StepIcon" + i);
                TextBlock lbl = El<TextBlock>(w, "StepLbl" + i);

                if (i < activeStep || (i == 4 && percent == 100))
                {
                    dot.Background = BrushOf("#1B6B4C");
                    icon.Text = "\u2713";
                    icon.Foreground = BrushOf("#FFFFFF");
                    lbl.Foreground = BrushOf("#18202A");
                    lbl.FontWeight = FontWeights.Normal;
                }
                else if (i == activeStep)
                {
                    dot.Background = BrushOf("#1B4965");
                    icon.Text = i.ToString();
                    icon.Foreground = BrushOf("#FFFFFF");
                    lbl.Foreground = BrushOf("#18202A");
                    lbl.FontWeight = FontWeights.SemiBold;
                }
                else
                {
                    dot.Background = BrushOf("#E2E8EE");
                    icon.Text = i.ToString();
                    icon.Foreground = BrushOf("#607080");
                    lbl.Foreground = BrushOf("#7A8796");
                    lbl.FontWeight = FontWeights.Normal;
                }
            }
        }

        private static SolidColorBrush BrushOf(string hex)
        {
            return (SolidColorBrush)new BrushConverter().ConvertFromString(hex);
        }

        private static int RenderPreviewScreenshots(string outDir)
        {
            Directory.CreateDirectory(outDir);
            Window w = LoadWindow();
            El<TextBox>(w, "PathInput").Text = @"C:\Users\gamed\AppData\Local\Programs\Лист";
            El<TextBlock>(w, "SpaceLabel").Text = "~278 МБ, свободно 142.5 ГБ";

            FrameworkElement root = (FrameworkElement)w.Content;
            ResourceDictionary resDict = w.Resources;
            INameScope scope = NameScope.GetNameScope(w);
            w.Content = null;

            Action<string> snap = delegate(string fileName)
            {
                Grid canvas = new Grid();
                canvas.Width = 860;
                canvas.Height = 584;
                canvas.Background = BrushOf("#DCE3EA");
                canvas.Resources = resDict;
                if (scope != null) NameScope.SetNameScope(canvas, scope);
                root.Width = 820;
                root.Height = 544;
                root.HorizontalAlignment = HorizontalAlignment.Center;
                root.VerticalAlignment = VerticalAlignment.Center;
                canvas.Children.Add(root);

                canvas.Measure(new Size(860, 584));
                canvas.Arrange(new Rect(0, 0, 860, 584));
                canvas.UpdateLayout();

                RenderTargetBitmap rtb = new RenderTargetBitmap(1720, 1168, 192, 192, PixelFormats.Pbgra32);
                rtb.Render(canvas);
                PngBitmapEncoder enc = new PngBitmapEncoder();
                enc.Frames.Add(BitmapFrame.Create(rtb));
                using (FileStream fs = new FileStream(System.IO.Path.Combine(outDir, fileName), FileMode.Create))
                {
                    enc.Save(fs);
                }
                canvas.Children.Clear();
            };

            // 1. Welcome
            SetStaticScreen(scope, "welcome");
            snap("installer_welcome.png");

            // 2. Progress (62%)
            SetStaticScreen(scope, "progress");
            ((TextBlock)scope.FindName("ProgressStatusText")).Text = "Копирование файлов…";
            ((TextBlock)scope.FindName("ProgressSubText")).Text = "Скопировано 218 МБ из ~351 МБ";
            ((TextBlock)scope.FindName("ProgressPctText")).Text = "62%";
            ((Border)scope.FindName("ProgressFill")).Width = 422.0 * 0.62;
            ApplyStaticSteps(scope, 2, 62);
            snap("installer_progress.png");

            // 3. Done
            SetStaticScreen(scope, "done");
            ((TextBlock)scope.FindName("DonePathText")).Text = @"C:\Users\gamed\AppData\Local\Programs\Лист";
            ((TextBlock)scope.FindName("DoneAssocText")).Text = "Файлы .md привязаны к «Листу» по умолчанию";
            snap("installer_done.png");

            return 0;
        }

        private static void SetStaticScreen(INameScope scope, string screen)
        {
            ((DockPanel)scope.FindName("ViewWelcome")).Visibility = screen == "welcome" ? Visibility.Visible : Visibility.Collapsed;
            ((DockPanel)scope.FindName("ViewProgress")).Visibility = screen == "progress" ? Visibility.Visible : Visibility.Collapsed;
            ((DockPanel)scope.FindName("ViewDone")).Visibility = screen == "done" ? Visibility.Visible : Visibility.Collapsed;
            ((DockPanel)scope.FindName("ViewError")).Visibility = screen == "error" ? Visibility.Visible : Visibility.Collapsed;
            ((Ellipse)scope.FindName("Dot1")).Fill = BrushOf(screen == "welcome" ? "#1B4965" : "#9BB7C9");
            ((Ellipse)scope.FindName("Dot2")).Fill = BrushOf(screen == "progress" ? "#1B4965" : (screen == "done" ? "#9BB7C9" : "#D7DFE7"));
            ((Ellipse)scope.FindName("Dot3")).Fill = BrushOf(screen == "done" ? "#1B6B4C" : "#D7DFE7");
        }

        private static void ApplyStaticSteps(INameScope scope, int activeStep, int percent)
        {
            for (int i = 1; i <= 4; i++)
            {
                Border dot = (Border)scope.FindName("StepDot" + i);
                TextBlock icon = (TextBlock)scope.FindName("StepIcon" + i);
                TextBlock lbl = (TextBlock)scope.FindName("StepLbl" + i);
                if (i < activeStep || (i == 4 && percent == 100))
                {
                    dot.Background = BrushOf("#1B6B4C");
                    icon.Text = "\u2713";
                    icon.Foreground = BrushOf("#FFFFFF");
                    lbl.Foreground = BrushOf("#18202A");
                }
                else if (i == activeStep)
                {
                    dot.Background = BrushOf("#1B4965");
                    icon.Text = i.ToString();
                    icon.Foreground = BrushOf("#FFFFFF");
                    lbl.Foreground = BrushOf("#18202A");
                    lbl.FontWeight = FontWeights.SemiBold;
                }
                else
                {
                    dot.Background = BrushOf("#E2E8EE");
                    icon.Text = i.ToString();
                    icon.Foreground = BrushOf("#607080");
                    lbl.Foreground = BrushOf("#7A8796");
                }
            }
        }
    }
}
