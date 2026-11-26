using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class CatCrop {
  static List<int[]> Bands(bool[] has, int gap) {
    var l = new List<int[]>(); int s = -1, last = -1;
    for (int i = 0; i < has.Length; i++) {
      if (has[i]) { if (s < 0) s = i; last = i; }
      else if (s >= 0 && i - last > gap) { l.Add(new int[] { s, last }); s = -1; }
    }
    if (s >= 0) l.Add(new int[] { s, last });
    return l;
  }
  public static List<int[]> Detect(string path, int gap) {
    var res = new List<int[]>();
    using (var src = new Bitmap(path)) {
      int w = src.Width, h = src.Height;
      var bd = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      int stride = bd.Stride; var buf = new byte[stride * h];
      Marshal.Copy(bd.Scan0, buf, 0, buf.Length); src.UnlockBits(bd);
      bool opaque = buf[3] > 250;
      var mask = new bool[w * h]; var rowHas = new bool[h];
      for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
        int i = y * stride + x * 4; byte b = buf[i], g = buf[i + 1], r = buf[i + 2], a = buf[i + 3];
        bool fg = a > 20 && !(opaque && r > 238 && g > 238 && b > 238);
        if (fg) { mask[y * w + x] = true; rowHas[y] = true; }
      }
      foreach (var rb in Bands(rowHas, gap)) {
        var colHas = new bool[w];
        for (int y = rb[0]; y <= rb[1]; y++) for (int x = 0; x < w; x++) if (mask[y * w + x]) colHas[x] = true;
        foreach (var cb in Bands(colHas, gap)) {
          int miny = int.MaxValue, maxy = -1;
          for (int y = rb[0]; y <= rb[1]; y++) for (int x = cb[0]; x <= cb[1]; x++) if (mask[y * w + x]) { if (y < miny) miny = y; if (y > maxy) maxy = y; }
          if (maxy < 0) continue;
          if ((cb[1] - cb[0]) < 30 || (maxy - miny) < 30) continue;
          res.Add(new int[] { cb[0], miny, cb[1], maxy });
        }
      }
    }
    return res;
  }
  public static List<int[]> DetectGrid(string path, int cols, int rows) {
    var res = new List<int[]>();
    using (var src = new Bitmap(path)) {
      int w = src.Width, h = src.Height;
      var bd = src.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      int stride = bd.Stride; var buf = new byte[stride * h];
      Marshal.Copy(bd.Scan0, buf, 0, buf.Length); src.UnlockBits(bd);
      for (int rr = 0; rr < rows; rr++) for (int cc = 0; cc < cols; cc++) {
        int cx0 = cc * w / cols, cx1 = (cc + 1) * w / cols - 1, cy0 = rr * h / rows, cy1 = (rr + 1) * h / rows - 1;
        int minx = int.MaxValue, miny = int.MaxValue, maxx = -1, maxy = -1;
        for (int y = cy0; y <= cy1; y++) for (int x = cx0; x <= cx1; x++) {
          int i = y * stride + x * 4; int mn = Math.Min(buf[i], Math.Min(buf[i + 1], buf[i + 2]));
          if (buf[i + 3] > 20 && mn < 205) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
        }
        if (maxx < 0) res.Add(new int[] { cx0, cy0, cx1, cy1 }); else res.Add(new int[] { minx, miny, maxx, maxy });
      }
    }
    return res;
  }  public static void Save(string path, int[] r, string outp, int pad) {
    using (var src = new Bitmap(path)) {
      int w = src.Width, h = src.Height;
      bool opaque = src.GetPixel(0, 0).A > 250;
      int x0 = Math.Max(0, r[0] - pad), y0 = Math.Max(0, r[1] - pad), x1 = Math.Min(w - 1, r[2] + pad), y1 = Math.Min(h - 1, r[3] + pad);
      var rect = new Rectangle(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
      using (var crop = src.Clone(rect, PixelFormat.Format32bppArgb)) {
        if (opaque) {
          var bd = crop.LockBits(new Rectangle(0, 0, crop.Width, crop.Height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
          var buf = new byte[bd.Stride * crop.Height];
          Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
          for (int y = 0; y < crop.Height; y++) for (int x = 0; x < crop.Width; x++) {
            int i = y * bd.Stride + x * 4;
            if (buf[i] > 215 && buf[i + 1] > 215 && buf[i + 2] > 215) { buf[i] = 0; buf[i + 1] = 0; buf[i + 2] = 0; buf[i + 3] = 0; }
          }
          Marshal.Copy(buf, 0, bd.Scan0, buf.Length); crop.UnlockBits(bd);
        }
        crop.Save(outp, ImageFormat.Png);
      }
    }
  }
}