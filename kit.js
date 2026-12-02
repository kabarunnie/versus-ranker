/* 1:1 투표 순위 만들기 — AI 순위표(Arena)가 쓰는 Bradley-Terry 방식을 간단히 따라 한 체험판(신뢰구간·style control 없음). 둘 중 하나만 고르면 순위가 나와요.
   점수: Bradley-Terry(한꺼번에 계산) + Elo(한 판씩 갱신). 모든 계산은 내 브라우저 안에서만. Arena와 관계없는 개인 제작물(MIT).
   근거: arena.ai/faq 「Bradley-Terry rating system … similar to the Elo rating system」(2026-12-02 확인). */
(function (root) {
  'use strict';
  const PRESETS = {
    gift: { name: '크리스마스 선물', items: ['무선 이어폰', '보조배터리', '핸드크림 세트', '전동 칫솔', '향초', '보온 텀블러', '블루투스 스피커', '목도리'] },
    lunch: { name: '점심 메뉴', items: ['김치찌개', '돈가스', '쌀국수', '제육볶음', '샐러드', '짜장면', '초밥', '떡볶이'] },
    party: { name: '연말 모임 장소', items: ['고깃집', '홈파티', '방탈출 카페', '노래방', '한식 주점', '보드게임 카페'] },
    ai: { name: '올해 써 본 AI', items: ['ChatGPT', 'Gemini', 'Claude', 'Perplexity', 'Copilot', '클로바X'] },
  };
  function parseItems(text) {
    const seen = new Set(), out = [];
    for (let l of String(text || '').split(/\r?\n/)) { l = l.trim().slice(0, 24); if (l && !seen.has(l)) { seen.add(l); out.push(l); } }
    return out.slice(0, 12);
  }
  function rng(seed) { let x = (seed >>> 0) || 1; return () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296; }
  // 대결표: 모든 짝을 한 번씩(최대 66판) 섞어서. 좌우도 섞음. maxRounds를 넘으면 앞에서 자름(항목별 판 수가 고르게)
  function schedule(n, seed, maxRounds) {
    const r = rng(seed || 7), pairs = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push(r() < 0.5 ? [i, j] : [j, i]);
    for (let i = pairs.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [pairs[i], pairs[k]] = [pairs[k], pairs[i]]; }
    if (!maxRounds || pairs.length <= maxRounds) return pairs;
    const cnt = new Array(n).fill(0), out = [], rest = pairs.slice();
    while (out.length < maxRounds && rest.length) {
      rest.sort((a, b) => (cnt[a[0]] + cnt[a[1]]) - (cnt[b[0]] + cnt[b[1]]));
      const p = rest.shift(); out.push(p); cnt[p[0]]++; cnt[p[1]]++;
    }
    return out;
  }
  const expected = (ra, rb) => 1 / (1 + Math.pow(10, (rb - ra) / 400));
  // votes: [{a, b, w}] w=1 a승, 0 b승, 0.5 비김
  function elo(n, votes, K, base) {
    K = K || 32; base = base || 1000; const r = new Array(n).fill(base);
    for (const v of votes) { const e = expected(r[v.a], r[v.b]); const d = K * (v.w - e); r[v.a] += d; r[v.b] -= d; }
    return r;
  }
  // Bradley-Terry: MM 알고리즘(Hunter 2004). 판이 적어도 터지지 않게 모든 짝에 0.1승씩 깔아 둠(약한 사전값)
  function bradleyTerry(n, votes, iters) {
    iters = iters || 400; const W = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) W[i][j] = 0.1;
    for (const v of votes) { W[v.a][v.b] += v.w; W[v.b][v.a] += 1 - v.w; }
    let p = new Array(n).fill(1);
    for (let t = 0; t < iters; t++) {
      const np = p.map((_, i) => {
        let wi = 0, den = 0;
        for (let j = 0; j < n; j++) if (j !== i) { wi += W[i][j]; den += (W[i][j] + W[j][i]) / (p[i] + p[j]); }
        return wi / den;
      });
      const g = Math.exp(np.reduce((s, x) => s + Math.log(x), 0) / n); p = np.map(x => x / g);
    }
    return p.map(x => 1000 + 400 * Math.log10(x));    // 체스 점수처럼 보이게 바꿈(평균 1000)
  }
  function record(n, votes) {
    const w = new Array(n).fill(0), l = new Array(n).fill(0), t = new Array(n).fill(0);
    for (const v of votes) { if (v.w === 0.5) { t[v.a]++; t[v.b]++; } else if (v.w === 1) { w[v.a]++; l[v.b]++; } else { w[v.b]++; l[v.a]++; } }
    return { w, l, t };
  }
  function rank(items, votes) {
    const n = items.length, bt = bradleyTerry(n, votes), el = elo(n, votes), rec = record(n, votes);
    return items.map((name, i) => ({ name, bt: Math.round(bt[i]), elo: Math.round(el[i]), w: rec.w[i], l: rec.l[i], t: rec.t[i] }))
      .sort((a, b) => b.bt - a.bt || b.w - a.w || (a.name < b.name ? -1 : 1))
      .map((x, k) => Object.assign(x, { rank: k + 1 }));
  }

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function toCardSVG(title, rows, opt) {
    opt = opt || {};
    const C = { bg: '#F6ECE1', paper: '#FFFBF6', ink: '#1A1917', mut: '#6A6158', coral: '#C9644C', ct: '#A94832', line: '#D6C4B0', rule: '#E8DACB', tint: '#FBEAE2', ochre: '#B68A3E' };
    const F = "Pretendard, 'Noto Sans KR', 'Noto Sans CJK KR', 'Apple SD Gothic Neo', sans-serif";
    const T = (x, y, t, sz, w, fill, anchor) => `<text x="${x}" y="${y}" font-family="${F}" font-size="${sz}" font-weight="${w}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(t)}</text>`;
    const show = rows.slice(0, 8), o = [];
    o.push(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">`);
    o.push(`<rect width="1080" height="1350" fill="${C.bg}"/><rect x="72" y="72" width="936" height="1206" rx="32" fill="${C.paper}" stroke="${C.line}" stroke-width="3"/>`);
    o.push(T(124, 160, '1:1 투표로 매긴 나의 순위', 38, 700, C.mut));
    o.push(T(124, 262, String(title || '나의 순위').slice(0, 14), 80, 800, C.ink));
    o.push(`<rect x="124" y="292" width="${Math.min(760, 68 * [...String(title || '나의 순위').slice(0, 14)].length)}" height="8" fill="${C.coral}"/>`);
    o.push(T(124, 368, `${opt.votes || 0}번 골라서 나온 결과 · 점수는 평균 1000`, 32, 600, C.ct));
    const max = Math.max(...show.map(r => r.bt), 1001), min = Math.min(...show.map(r => r.bt), 999);
    show.forEach((r, i) => {
      const y = 470 + i * 96, top = i === 0;
      if (top) o.push(`<rect x="112" y="${y - 60}" width="856" height="84" rx="16" fill="${C.tint}" stroke="${C.coral}" stroke-width="2"/>`);
      o.push(T(148, y, String(r.rank), 40, 800, top ? C.ct : C.mut));
      o.push(T(212, y, String(r.name).slice(0, 14), 40, top ? 800 : 600, C.ink));
      const bw = 8 + Math.round(200 * (r.bt - min) / Math.max(1, max - min));
      o.push(`<rect x="560" y="${y - 24}" width="${bw}" height="16" rx="8" fill="${top ? C.coral : C.ochre}" opacity="${top ? 1 : 0.55}"/>`);
      o.push(T(944, y, String(r.bt), 34, 700, C.ink, 'end'));
    });
    o.push(T(124, 1226, opt.sample ? '예시 투표로 만든 카드 · AI머니 체험판' : '내 투표로 만든 카드 · AI머니 체험판', 26, 500, C.mut));
    o.push(`</svg>`);
    return o.join('');
  }
  // 예시: 숨은 「진짜 선호도」로 시드 고정 가상 투표
  function sampleVotes(items, seed) {
    const r = rng(seed || 3), n = items.length, truth = items.map((_, i) => 1000 + 60 * (n - i) + Math.round(40 * r()));
    return schedule(n, seed || 3).map(([a, b]) => { const e = expected(truth[a], truth[b]); const x = r(); return { a, b, w: x < 0.08 ? 0.5 : (x < e ? 1 : 0) }; });
  }
  const K = { PRESETS, parseItems, schedule, expected, elo, bradleyTerry, record, rank, toCardSVG, sampleVotes };
  if (typeof module !== 'undefined' && module.exports) module.exports = K; else root.K = K;
})(typeof window !== 'undefined' ? window : globalThis);
