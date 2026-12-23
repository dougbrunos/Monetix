// Motor de desenho. Lê quadros já projetados (listas de formas) pela entrada e devolve pixels RGB pela saída, na ordem.
// Uso: motor LARGURA ALTURA NUCLEOS < quadros > pixels
// Quadro: uint32 n, depois n floats -> luzX luzY vinheta grao semente camadas | camada: desfoque formas | forma: 27 floats + pontos
#include <algorithm>
#include <cmath>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <map>
#include <mutex>
#include <thread>
#include <vector>
using std::max; using std::min; using std::vector;

struct Tela {
  int w = 0, h = 0; vector<float> p;                    // RGBA com alfa pré-multiplicado
  int x0 = 0, y0 = 0, x1 = 0, y1 = 0;                   // área tocada
  void abre(int W, int H) { if (W != w || H != h) { w = W; h = H; p.assign((size_t)W * H * 4, 0.f); x0 = y0 = 0; x1 = W; y1 = H; } limpa(); }
  void limpa() { for (int y = y0; y < y1; y++) std::fill(&p[(size_t)(y * w + x0) * 4], &p[(size_t)(y * w + x0) * 4] + (size_t)max(0, x1 - x0) * 4, 0.f); x0 = w; y0 = h; x1 = y1 = 0; }
  void toca(int a, int b, int c, int d) { x0 = min(x0, a); y0 = min(y0, b); x1 = max(x1, c); y1 = max(y1, d); }
  inline void poe(int x, int y, const float* c, float a) { float* q = &p[(size_t)(y * w + x) * 4]; float i = 1 - a; q[0] = q[0] * i + c[0] * a; q[1] = q[1] * i + c[1] * a; q[2] = q[2] * i + c[2] * a; q[3] = q[3] * i + a; }
};

struct Pintor {
  vector<float> M, L, xs, P; Tela meia; vector<float> tmp;
  // cobertura do polígono, 4 linhas por pixel e x exato
  void preenche(const float* p, int n, int bx, int by, int bw, int bh) {
    M.assign((size_t)bw * bh, 0.f);
    for (int s = 0; s < bh * 4; s++) {
      float y = by + (s + .5f) / 4; xs.clear();
      for (int i = 0, j = n - 1; i < n; j = i++) {
        float ya = p[2 * j + 1], yb = p[2 * i + 1];
        if ((ya <= y) != (yb <= y)) xs.push_back(p[2 * j] + (y - ya) / (yb - ya) * (p[2 * i] - p[2 * j]));
      }
      std::sort(xs.begin(), xs.end());
      float* m = &M[(size_t)(s / 4) * bw];
      for (size_t k = 0; k + 1 < xs.size(); k += 2) {
        float a = max(xs[k] - bx, 0.f), b = min(xs[k + 1] - bx, (float)bw);
        if (b <= a) continue;
        int ia = (int)a, ib = min((int)b, bw - 1);
        if (ia >= bw) continue;
        if (ia == ib) m[ia] += (b - a) * .25f;
        else { m[ia] += (ia + 1 - a) * .25f; for (int x = ia + 1; x < ib; x++) m[x] += .25f; m[ib] += (b - ib) * .25f; }
      }
    }
  }
  void capsula(float ax, float ay, float bx, float by, float r, int ox, int oy, int bw, int bh) {
    int x0 = max(0, (int)std::floor(min(ax, bx) - r - 1) - ox), x1 = min(bw, (int)std::ceil(max(ax, bx) + r + 2) - ox);
    int y0 = max(0, (int)std::floor(min(ay, by) - r - 1) - oy), y1 = min(bh, (int)std::ceil(max(ay, by) + r + 2) - oy);
    float dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, iq = q > 1e-9f ? 1 / q : 0;
    for (int y = y0; y < y1; y++) {
      float py = y + oy + .5f - ay; float* l = &L[(size_t)y * bw];
      for (int x = x0; x < x1; x++) {
        float px = x + ox + .5f - ax, t = min(1.f, max(0.f, (px * dx + py * dy) * iq)), ex = px - t * dx, ey = py - t * dy, d2 = ex * ex + ey * ey;
        if (d2 > (r + .5f) * (r + .5f)) continue;
        float c = min(1.f, r + .5f - std::sqrt(d2)); if (r < .5f) c *= min(1.f, 2 * r + .1f);
        if (c > l[x]) l[x] = c;
      }
    }
  }
  void forma(Tela& T, const float* o, float esc, float lx, float ly) {
    float a = o[1];
    if (o[0] == 2) {                                    // mancha macia: sombra, brilho
      float cx = o[7] * esc, cy = o[8] * esc, rx = max(.5f, o[9] * esc), ry = max(.5f, o[10] * esc);
      int x0 = max(0, (int)(cx - rx)), x1 = min(T.w, (int)(cx + rx) + 1), y0 = max(0, (int)(cy - ry)), y1 = min(T.h, (int)(cy + ry) + 1);
      if (x0 >= x1 || y0 >= y1) return;
      T.toca(x0, y0, x1, y1);
      for (int y = y0; y < y1; y++) for (int x = x0; x < x1; x++) { float u = (x + .5f - cx) / rx, v = (y + .5f - cy) / ry, d = 1 - (u * u + v * v); if (d > 0) T.poe(x, y, o + 3, a * d * d); }
      return;
    }
    int n = (int)o[26]; if (n < 2) return;
    P.resize(2 * n); float minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (int i = 0; i < n; i++) { float x = o[27 + 2 * i] * esc, y = o[28 + 2 * i] * esc; P[2 * i] = x; P[2 * i + 1] = y; minx = min(minx, x); maxx = max(maxx, x); miny = min(miny, y); maxy = max(maxy, y); }
    float w = o[25] * esc, k = o[20] * esc; bool aberta = o[0] == 1, temF = o[2] > 0 && !aberta, temC = o[21] > 0 && w > .05f; int g = (int)std::ceil(k) + 1;
    int bx = max(-g, (int)std::floor(minx - w - 1)), by = max(-g, (int)std::floor(miny - w - 1)), X1 = min(T.w + g, (int)std::ceil(maxx + w + 2)), Y1 = min(T.h + g, (int)std::ceil(maxy + w + 2)), bw = X1 - bx, bh = Y1 - by;
    if (bw <= 0 || bh <= 0 || X1 <= 0 || Y1 <= 0 || bx >= T.w || by >= T.h) return;
    int x0 = max(0, bx), x1 = min(T.w, X1), y0 = max(0, by), y1 = min(T.h, Y1); T.toca(x0, y0, x1, y1);
    if (temF) {
      preenche(P.data(), n, bx, by, bw, bh);
      bool grad = o[6] > 0, som = o[12] > 0 && k > .3f, bri = o[16] > 0 && k > .3f; float g1 = o[10] * esc, g2 = o[11] * esc, ig = g2 != g1 ? 1 / (g2 - g1) : 0;
      int sx = (int)std::lround(lx * k), sy = (int)std::lround(ly * k), hx = (int)std::lround(lx * k * .42f), hy = (int)std::lround(ly * k * .42f);
      auto em = [&](int x, int y) { return x < 0 || y < 0 || x >= bw || y >= bh ? 0.f : min(1.f, M[(size_t)y * bw + x]); };
      for (int y = y0; y < y1; y++) {
        float c0[3] = { o[3], o[4], o[5] };
        if (grad) { float t = min(1.f, max(0.f, (y - g1) * ig)); for (int i = 0; i < 3; i++) c0[i] += (o[7 + i] - c0[i]) * t; }
        const float* m = &M[(size_t)(y - by) * bw - bx];
        for (int x = x0; x < x1; x++) {
          float v = m[x]; if (v < .004f) continue; v = min(1.f, v);
          float c[3] = { c0[0], c0[1], c0[2] };
          if (bri) { float t = 1 - em(x - bx + hx, y - by + hy); if (t > 0) for (int i = 0; i < 3; i++) c[i] += (o[17 + i] - c[i]) * t; }
          if (som) { float t = 1 - em(x - bx - sx, y - by - sy); if (t > 0) for (int i = 0; i < 3; i++) c[i] += (o[13 + i] - c[i]) * t; }
          T.poe(x, y, c, v * a);
        }
      }
    }
    if (temC) {                                         // traço: grosso no lado da sombra, fino no lado da luz
      L.assign((size_t)bw * bh, 0.f); float area = 0;
      if (!aberta) for (int i = 0, j = n - 1; i < n; j = i++) area += P[2 * j] * P[2 * i + 1] - P[2 * i] * P[2 * j + 1];
      for (int i = aberta ? 1 : 0, j = aberta ? 0 : n - 1; i < n; j = i++) {
        float ax = P[2 * j], ay = P[2 * j + 1], cx = P[2 * i], cy = P[2 * i + 1], r = w / 2;
        if (!aberta) { float nx = cy - ay, ny = ax - cx, l = std::sqrt(nx * nx + ny * ny); if (l > 1e-6f) { float d = (nx * lx + ny * ly) / l * (area > 0 ? 1 : -1); r *= .82f - .30f * d; } }
        capsula(ax, ay, cx, cy, r, bx, by, bw, bh);
      }
      for (int y = y0; y < y1; y++) { const float* l = &L[(size_t)(y - by) * bw - bx]; for (int x = x0; x < x1; x++) if (l[x] > .004f) T.poe(x, y, o + 22, l[x] * a); }
    }
  }
  // desfoque de lente: três médias móveis, na metade do tamanho
  void borra(Tela& T, int r) {
    if (T.x1 <= T.x0 || T.y1 <= T.y0 || r < 1) return;
    int x0 = max(0, T.x0 - 3 * r), x1 = min(T.w, T.x1 + 3 * r), y0 = max(0, T.y0 - 3 * r), y1 = min(T.h, T.y1 + 3 * r); T.toca(x0, y0, x1, y1);
    float d = 1.f / (2 * r + 1);
    for (int vez = 0; vez < 3; vez++) for (int eixo = 0; eixo < 2; eixo++) {
      int n = eixo ? y1 - y0 : x1 - x0, m = eixo ? x1 - x0 : y1 - y0; tmp.resize((size_t)n * 4); size_t pa = eixo ? (size_t)T.w * 4 : 4;
      for (int i = 0; i < m; i++) {
        float* b = &T.p[(size_t)(eixo ? y0 * T.w + x0 + i : (y0 + i) * T.w + x0) * 4]; float s[4] = { 0, 0, 0, 0 };
        for (int j = 0; j < n; j++) for (int c = 0; c < 4; c++) tmp[j * 4 + c] = b[j * pa + c];
        // a borda repete, para a lente não escurecer nas beiradas da tela
        auto v = [&](int j, int c) { return tmp[(size_t)min(n - 1, max(0, j)) * 4 + c]; };
        for (int j = -r; j <= r; j++) for (int c = 0; c < 4; c++) s[c] += v(j, c);
        for (int j = 0; j < n; j++) for (int c = 0; c < 4; c++) { b[j * pa + c] = s[c] * d; s[c] += v(j + r + 1, c) - v(j - r, c); }
      }
    }
  }
  void quadro(const vector<float>& q, Tela& T, vector<uint8_t>& sai) {
    const float *o = q.data(), *fim = o + q.size(); float lx = o[0], ly = o[1], vin = o[2], grao = o[3]; uint32_t sem = (uint32_t)o[4]; int nc = (int)o[5]; o += 6;
    int W = T.w, H = T.h; T.x0 = T.y0 = 0; T.x1 = W; T.y1 = H; T.limpa();
    for (int c = 0; c < nc && o < fim; c++) {
      float bl = *o++; int n = (int)*o++; bool des = bl > .8f; if (des) meia.abre((W + 1) / 2, (H + 1) / 2);
      for (int i = 0; i < n; i++) { forma(des ? meia : T, o, des ? .5f : 1.f, lx, ly); o += 27 + 2 * (int)o[26]; }
      if (!des || meia.x1 <= meia.x0) continue;
      borra(meia, max(1, (int)std::lround(bl * .25f)));
      int mw = meia.w, mh = meia.h;
      for (int y = max(0, 2 * meia.y0 - 1); y < min(H, 2 * meia.y1 + 1); y++) for (int x = max(0, 2 * meia.x0 - 1); x < min(W, 2 * meia.x1 + 1); x++) {
        float u = (x - .5f) / 2, v = (y - .5f) / 2; int xa = max(0, (int)std::floor(u)), ya = max(0, (int)std::floor(v)), xb = min(mw - 1, xa + 1), yb = min(mh - 1, ya + 1); xa = min(xa, mw - 1); ya = min(ya, mh - 1);
        float fx = min(1.f, max(0.f, u - xa)), fy = min(1.f, max(0.f, v - ya)), r[4];
        const float *A = &meia.p[(size_t)(ya * mw + xa) * 4], *B = &meia.p[(size_t)(ya * mw + xb) * 4], *C = &meia.p[(size_t)(yb * mw + xa) * 4], *D = &meia.p[(size_t)(yb * mw + xb) * 4];
        for (int i = 0; i < 4; i++) r[i] = (A[i] * (1 - fx) + B[i] * fx) * (1 - fy) + (C[i] * (1 - fx) + D[i] * fx) * fy;
        if (r[3] < .002f) continue;
        float* t = &T.p[(size_t)(y * W + x) * 4]; for (int i = 0; i < 4; i++) t[i] = t[i] * (1 - r[3]) + r[i];
      }
    }
    sai.resize((size_t)W * H * 3);
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float u = (x + .5f) / W * 2 - 1, v = (y + .5f) / H * 2 - 1, d = u * u + v * v, m = 1 - vin * d * d * .085f;
      uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + sem * 2246822519u; h = (h ^ (h >> 13)) * 1274126177u; float g = ((h >> 16 & 255) / 255.f - .5f) * grao;
      const float* t = &T.p[(size_t)(y * W + x) * 4]; uint8_t* s = &sai[(size_t)(y * W + x) * 3];
      for (int i = 0; i < 3; i++) s[i] = (uint8_t)min(255.f, max(0.f, (t[i] * m + g) * 255.f + .5f));
    }
  }
};

int main(int argc, char** argv) {
  if (argc < 4) { fprintf(stderr, "uso: motor LARGURA ALTURA NUCLEOS\n"); return 2; }
  int W = atoi(argv[1]), H = atoi(argv[2]), N = max(1, atoi(argv[3])); if (W < 2 || H < 2 || W > 8192 || H > 8192) return 2;
  std::mutex mx; std::condition_variable cv; std::map<int, vector<float>> fila; std::map<int, vector<uint8_t>> prontos; int total = 0, proximo = 0; bool acabou = false;
  vector<std::thread> T;
  for (int i = 0; i < N; i++) T.emplace_back([&] {
    Pintor P; Tela tela; tela.abre(W, H);
    for (;;) {
      vector<float> q; int k;
      { std::unique_lock<std::mutex> l(mx); cv.wait(l, [&] { return !fila.empty() || acabou; }); if (fila.empty()) return; k = fila.begin()->first; q = std::move(fila.begin()->second); fila.erase(fila.begin()); }
      vector<uint8_t> s; P.quadro(q, tela, s);
      { std::lock_guard<std::mutex> l(mx); prontos[k] = std::move(s); } cv.notify_all();
    }
  });
  std::thread escreve([&] {
    for (;;) {
      vector<uint8_t> s;
      { std::unique_lock<std::mutex> l(mx); cv.wait(l, [&] { return prontos.count(proximo) || (acabou && proximo >= total); }); if (!prontos.count(proximo)) return; s = std::move(prontos[proximo]); prontos.erase(proximo++); }
      cv.notify_all(); if (fwrite(s.data(), 1, s.size(), stdout) != s.size()) exit(3);
    }
  });
  uint32_t n;
  while (fread(&n, 4, 1, stdin) == 1) {
    if (n < 6 || n > 60000000) { fprintf(stderr, "quadro invalido\n"); exit(4); }
    vector<float> q(n); if (fread(q.data(), 4, n, stdin) != n) break;
    { std::unique_lock<std::mutex> l(mx); cv.wait(l, [&] { return total - proximo < 2 * N; }); fila[total++] = std::move(q); } cv.notify_all();
  }
  { std::lock_guard<std::mutex> l(mx); acabou = true; } cv.notify_all();
  for (auto& t : T) t.join();
  escreve.join(); fflush(stdout); return 0;
}
