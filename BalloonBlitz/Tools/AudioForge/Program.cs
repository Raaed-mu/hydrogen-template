using System;
using System.IO;

/// <summary>Synthesises every original sound effect and the music loops as 16-bit mono WAV files.</summary>
public static class Program
{
    private const int Rate = 32000;
    private const double Tau = Math.PI * 2;
    private static readonly Random Rng = new Random(77);

    private static double Noise() => Rng.NextDouble() * 2 - 1;
    private static double Sine(double p) => Math.Sin(p * Tau);
    private static double Tri(double p) { p -= Math.Floor(p); return 4 * Math.Abs(p - 0.5) - 1; }
    private static double Saw(double p) => 2 * (p - Math.Floor(p)) - 1;
    private static double Decay(double t, double k) => Math.Exp(-t * k);

    private static double[] Make(double seconds, Func<double, double> f)
    {
        var b = new double[(int)(seconds * Rate)];
        for (int i = 0; i < b.Length; i++) b[i] = f(i / (double)Rate);
        return b;
    }

    private static double[] Sweep(double seconds, Func<double, double> hz, Func<double, double> wave, Func<double, double> amp)
    {
        double p = 0;
        return Make(seconds, t => { p += hz(t) / Rate; return wave(p) * amp(t); });
    }

    private static double[] LowPass(double[] b, Func<double, double> cutoff)
    {
        double y = 0;
        for (int i = 0; i < b.Length; i++) { double a = 1 - Math.Exp(-Tau * cutoff(i / (double)Rate) / Rate); y += a * (b[i] - y); b[i] = y; }
        return b;
    }

    private static double[] Mix(params double[][] parts)
    {
        int n = 0;
        foreach (var p in parts) n = Math.Max(n, p.Length);
        var b = new double[n];
        foreach (var p in parts) for (int i = 0; i < p.Length; i++) b[i] += p[i];
        return b;
    }

    private static void AddAt(double[] target, double[] clip, double at, double gain, bool wrap = false)
    {
        int o = (int)(at * Rate);
        for (int i = 0; i < clip.Length; i++)
        {
            int k = o + i;
            if (k >= target.Length) { if (!wrap) return; k %= target.Length; }
            target[k] += clip[i] * gain;
        }
    }

    private static void Save(string path, double[] b, double peak = 0.85, bool fade = true)
    {
        double max = 1e-6;
        foreach (double v in b) max = Math.Max(max, Math.Abs(v));
        if (fade) for (int i = 0; i < 200 && i < b.Length; i++) b[b.Length - 1 - i] *= i / 200.0;
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        using var w = new BinaryWriter(File.Create(path));
        w.Write("RIFF".ToCharArray()); w.Write(36 + b.Length * 2); w.Write("WAVEfmt ".ToCharArray()); w.Write(16); w.Write((short)1); w.Write((short)1);
        w.Write(Rate); w.Write(Rate * 2); w.Write((short)2); w.Write((short)16); w.Write("data".ToCharArray()); w.Write(b.Length * 2);
        foreach (double v in b) w.Write((short)(Math.Clamp(v / max * peak, -1, 1) * 32767));
    }

    private static double[] Pluck(double hz, double seconds, double bright) =>
        Make(seconds, t => (Sine(hz * t) + bright * Sine(hz * 3 * t) * Decay(t, 14) + 0.4 * bright * Sine(hz * 5.4 * t) * Decay(t, 26)) * Decay(t, 6.5) * Math.Min(1, t * 400));

    private static double Hz(int midi) => 440 * Math.Pow(2, (midi - 69) / 12.0);

    private static double[] Song(double bpm, int[][] chords, int[] melody, bool drums)
    {
        double beat = 60 / bpm;
        var song = new double[(int)(chords.Length * 4 * beat * Rate)];
        for (int bar = 0; bar < chords.Length; bar++)
        {
            double at = bar * 4 * beat;
            int[] c = chords[bar];
            foreach (double b in new[] { 0, 1.5, 2, 3.5 }) AddAt(song, Mix(Sweep(0.32, t => Hz(c[0] - 24), Tri, t => Decay(t, 7)), Sweep(0.32, t => Hz(c[0] - 12), Sine, t => 0.4 * Decay(t, 9))), at + b * beat, 0.62, true);
            foreach (double b in new[] { 0.5, 1, 1.5, 2.5, 3, 3.5 })
                for (int n = 0; n < c.Length; n++) AddAt(song, Pluck(Hz(c[n]), 0.4, 0.5), at + b * beat + n * 0.012, 0.17, true);
            if (drums)
            {
                for (int b = 0; b < 4; b++) AddAt(song, Sweep(0.22, t => 48 + 110 * Decay(t, 34), Sine, t => Decay(t, 15)), at + b * beat, 0.8, true);
                foreach (int b in new[] { 1, 3 }) AddAt(song, LowPass(Make(0.16, t => Noise() * Decay(t, 26)), t => 5200), at + b * beat, 0.6, true);
                for (int b = 0; b < 8; b++) AddAt(song, Make(0.045, t => Noise() * Decay(t, 90)), at + (b * 0.5 + (b % 2 == 1 ? 0.06 : 0)) * beat, b % 2 == 1 ? 0.17 : 0.09, true);
            }
        }
        for (int i = 0; i < melody.Length; i++)
        {
            if (melody[i] == 0) continue;
            double at = (i * 0.5 + (i % 2 == 1 ? 0.06 : 0)) * beat;
            AddAt(song, Pluck(Hz(melody[i]), 0.7, 0.75), at, 0.42, true);
            AddAt(song, Pluck(Hz(melody[i] + 12), 0.4, 0.3), at + 0.75 * beat, 0.07, true);
        }
        return song;
    }

    private static double[] Voice(double seconds, Func<double, double> hz, double formant, double wobble)
    {
        double p = 0, y1 = 0, y2 = 0;
        return Make(seconds, t =>
        {
            p += hz(t) * (1 + wobble * Math.Sin(t * 50)) / Rate;
            double f = formant * (1 + 0.35 * Math.Sin(t * 13)), r = 0.965, c = 2 * r * Math.Cos(Tau * f / Rate);
            double y = 0.1 * (Saw(p) + 0.1 * Noise()) + c * y1 - r * r * y2;
            y2 = y1; y1 = y;
            return y * Math.Min(1, t * 40) * Math.Min(1, (seconds - t) * 12);
        });
    }

    public static void Main(string[] args)
    {
        string sfx = Path.Combine(args[0], "Sfx"), music = Path.Combine(args[0], "Music");
        void S(string name, double[] b, double peak = 0.85) => Save(Path.Combine(sfx, name + ".wav"), b, peak);

        double[] engine = Make(1, t => { double v = 0; for (int h = 1; h <= 9; h++) v += Sine(60 * h * t + 0.13 * h * h) / Math.Pow(h, 0.85) * (h % 2 == 0 ? 1 : 0.7); return v * (0.8 + 0.2 * Sine(30 * t)); });
        Save(Path.Combine(sfx, "EngineLoop.wav"), engine, 0.7, false);
        double[] skid = LowPass(Make(1, t => Noise()), t => 2600);
        for (int i = 0; i < skid.Length; i++) { double t = i / (double)Rate; skid[i] = skid[i] * (0.6 + 0.4 * Sine(7 * t)) + 0.12 * Sine(900 * t + 0.4 * Sine(11 * t)); }
        for (int i = 0; i < 1600; i++) { double k = i / 1600.0; skid[skid.Length - 1600 + i] = skid[skid.Length - 1600 + i] * (1 - k) + skid[i] * k; }
        Save(Path.Combine(sfx, "SkidLoop.wav"), skid, 0.6, false);

        for (int i = 0; i < 3; i++)
        {
            double k = 1 + i * 0.16;
            S("BalloonPop" + (i + 1), Mix(Make(0.22, t => Noise() * Decay(t, 60)), Sweep(0.18, t => 1500 * k * Decay(t, 22) + 160, Sine, t => 0.9 * Decay(t, 24)), Make(0.02, t => Noise() * 1.4 * Decay(t, 160))));
        }
        S("BalloonGet", Mix(Sweep(0.3, t => 420 + 1500 * t, Sine, t => Math.Min(1, t * 60) * Decay(t, 7)), Sweep(0.3, t => 840 + 3000 * t, Sine, t => 0.3 * Decay(t, 9))));
        S("Crash", Mix(LowPass(Make(0.5, t => Noise() * Decay(t, 11)), t => 3500 * Decay(t, 6) + 300), Sweep(0.4, t => 170 * Decay(t, 9) + 45, Tri, t => 0.9 * Decay(t, 10)), Make(0.3, t => 0.2 * (Sine(1170 * t) + Sine(1730 * t)) * Decay(t, 20))));
        S("RamHit", Mix(LowPass(Make(0.45, t => Noise() * Decay(t, 14)), t => 4200 * Decay(t, 8) + 250), Sweep(0.45, t => 300 * Decay(t, 7) + 70, Tri, t => 1.1 * Decay(t, 8))));
        S("Nitro", LowPass(Make(1.2, t => (Noise() + 0.5 * Saw(90 * t + 60 * t * t)) * Math.Min(1, t * 14) * Decay(t, 2.4)), t => 700 + 5200 * Math.Min(1, t * 3) * Decay(t, 1.3)));
        S("Swing", LowPass(Make(0.28, t => Noise() * Math.Sin(Math.PI * Math.Min(1, t / 0.28))), t => 900 + 3800 * Math.Sin(Math.PI * t / 0.28)), 0.6);
        S("HammerHit", Mix(Sweep(0.4, t => 520 * Decay(t, 5) + 130 + 70 * Math.Sin(t * 75), Sine, t => Decay(t, 9)), Make(0.06, t => 0.8 * Noise() * Decay(t, 60)), Sweep(0.25, t => 1900 * Decay(t, 9), Sine, t => 0.35 * Decay(t, 16))));
        S("Clank", Make(0.35, t => (Sine(830 * t) + Sine(1247 * t) + 0.7 * Sine(2131 * t)) * Decay(t, 15)), 0.5);
        S("Eject", Mix(Sweep(0.7, t => 240 + 1300 * Math.Pow(t / 0.7, 0.7) + 60 * Math.Sin(t * 95), Tri, t => 0.8 * Math.Min(1, t * 50) * (1 - t / 0.7)), LowPass(Make(0.3, t => Noise() * Decay(t, 12)), t => 2200)));
        S("Land", Mix(Sweep(0.25, t => 160 * Decay(t, 14) + 50, Sine, t => Decay(t, 14)), LowPass(Make(0.22, t => 0.7 * Noise() * Decay(t, 22)), t => 1300)));
        var fanfare = new double[(int)(1.1 * Rate)];
        int[] up = { 67, 72, 76, 79, 84 };
        for (int i = 0; i < up.Length; i++) AddAt(fanfare, Mix(Pluck(Hz(up[i]), 0.6, 1), Sweep(0.5, t => Hz(up[i]), Saw, t => 0.13 * Decay(t, 6))), i * 0.085, 0.8);
        S("Hijack", fanfare);
        var win = new double[(int)(3 * Rate)];
        (int n, double at, double len)[] tune = { (67, 0, .2), (67, .17, .2), (67, .34, .2), (72, .51, .5), (69, .9, .3), (72, 1.15, .3), (76, 1.4, 1.4), (79, 1.4, 1.4), (84, 1.4, 1.4) };
        foreach (var (n, at, len) in tune) AddAt(win, Mix(Sweep(len + 0.25, t => Hz(n) * (1 + 0.004 * Math.Sin(t * 34)), Saw, t => 0.25 * Math.Min(1, t * 60) * Decay(t, 2.2 / len)), Pluck(Hz(n), 0.7, 0.9)), at, 0.6);
        S("Victory", LowPass(win, t => 5200));
        var lose = new double[(int)(1.6 * Rate)];
        int[] down = { 67, 66, 65, 60 };
        for (int i = 0; i < 4; i++) { int n = down[i]; AddAt(lose, Sweep(i == 3 ? 0.9 : 0.3, t => Hz(n) * (1 + (i == 3 ? 0.02 : 0) * Math.Sin(t * 30)), Tri, t => Math.Min(1, t * 50) * Decay(t, i == 3 ? 3 : 5)), i * 0.23, 0.7); }
        S("Defeat", lose);
        S("CountBeep", Sweep(0.28, t => 660, t => 0.7 * Sine(t) + 0.3 * Tri(t), t => Math.Min(1, t * 200) * Decay(t, 9)));
        S("CountGo", Mix(Sweep(0.75, t => 1320, t => 0.7 * Sine(t) + 0.3 * Tri(t), t => Math.Min(1, t * 200) * Decay(t, 5)), Sweep(0.75, t => 990, Sine, t => 0.5 * Decay(t, 5))));
        S("UiClick", Sweep(0.09, t => 900 + 3200 * t, Sine, t => Decay(t, 38)), 0.6);
        S("UiBack", Sweep(0.11, t => 900 - 3600 * t, Sine, t => Decay(t, 32)), 0.6);
        S("Coin", Mix(Sweep(0.45, t => t < 0.07 ? 988 : 1319, t => 0.6 * Tri(t) + 0.4 * Sine(t), t => Decay(t, 7))), 0.6);
        S("Lap", Mix(Pluck(Hz(79), 0.5, 1), Make(0.6, t => t < 0.12 ? 0 : Sine(Hz(84) * t) * Decay(t - 0.12, 7))));
        S("VoiceYelp", Voice(0.75, t => 330 + 420 * Math.Sin(Math.PI * Math.Min(1, t / 0.75)), 950, 0.05));
        S("VoiceCheer", Voice(0.55, t => 300 + 330 * t / 0.55, 1150, 0.02));
        S("VoiceOof", Voice(0.24, t => 300 - 480 * t, 620, 0.02));
        S("VoiceHup", Voice(0.17, t => 280 + 700 * t, 860, 0.01));

        int[] C = { 60, 64, 67 }, G = { 59, 62, 67 }, Am = { 57, 60, 64 }, F = { 57, 60, 65 }, Dm = { 62, 65, 69 };
        int[] m1 = { 76, 0, 79, 76, 0, 74, 72, 0, 74, 0, 74, 76, 0, 71, 0, 0, 72, 0, 76, 72, 0, 69, 67, 0, 69, 72, 0, 74, 72, 0, 0, 0,
                     76, 0, 79, 81, 0, 79, 76, 0, 74, 0, 79, 74, 0, 71, 0, 0, 77, 0, 77, 76, 0, 74, 72, 0, 74, 0, 71, 74, 0, 79, 0, 0 };
        int[] m2 = { 81, 0, 0, 77, 0, 72, 0, 0, 79, 0, 0, 76, 0, 72, 0, 0, 77, 0, 74, 0, 77, 79, 0, 0, 79, 78, 79, 0, 74, 0, 71, 0,
                     81, 0, 84, 81, 0, 77, 0, 0, 79, 0, 84, 79, 0, 76, 0, 0, 74, 76, 77, 0, 79, 0, 81, 0, 83, 0, 79, 0, 83, 0, 86, 0 };
        var race = new int[m1.Length + m2.Length];
        m1.CopyTo(race, 0);
        m2.CopyTo(race, m1.Length);
        Save(Path.Combine(music, "RaceLoop.wav"), Song(152, new[] { C, G, Am, F, C, G, F, G, F, C, Dm, G, F, C, Dm, G }, race, true), 0.8, false);
        var slow = new int[64];
        for (int i = 0; i < 64; i += 2) slow[i] = m1[i];
        Save(Path.Combine(music, "MenuLoop.wav"), Song(108, new[] { C, G, Am, F, C, G, F, G }, slow, false), 0.75, false);
    }
}
