// Small SVG chart builders for the mockups. The app itself will use Recharts (spec.md 3.2).
// Mark specs follow the dataviz guidance: columns <= 24px with 4px rounded ends, 2px lines,
// 8px end dots with a 2px surface ring, solid hairline grid, text in text inks only.
window.Charts = (() => {
  const MUTED = '#4A6B75', GRID = '#E3EAEC', INK = '#073B4C';
  const MONO = "'JetBrains Mono', ui-monospace, monospace";
  const SANS = "'Instrument Sans', system-ui, sans-serif";

  const colPath = (x, y, w, h, r) => {
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  };

  function grid(L, R, T, ph, width, max, ticks, fmt) {
    return ticks.map((t) => {
      const y = T + ph - (t / max) * ph;
      return `<line x1="${L}" x2="${width - R}" y1="${y}" y2="${y}" stroke="${GRID}" stroke-width="1"/>` +
        `<text x="${L - 10}" y="${y + 4}" text-anchor="end" font-family="${MONO}" font-size="11" fill="${MUTED}">${fmt(t)}</text>`;
    }).join('');
  }

  function bars({ width, height, labels, values, color, max, ticks, fmtTick, fmtValue, fmtFull, labelIdx = [], barMax = 24, title, surface = '#FFFFFF' }) {
    const L = 52, R = 8, T = 24, B = 28;
    const pw = width - L - R, ph = height - T - B;
    const slot = pw / values.length, bw = Math.min(barMax, slot * 0.56);
    let s = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">`;
    s += grid(L, R, T, ph, width, max, ticks, fmtTick);
    values.forEach((v, i) => {
      const h = (v / max) * ph, x = L + i * slot + (slot - bw) / 2, y = T + ph - h;
      s += `<path d="${colPath(x, y, bw, h, 4)}" fill="${color}"><title>${labels[i]} 2026: ${fmtFull(v)}</title></path>`;
      if (labelIdx.includes(i))
        s += `<text x="${x + bw / 2}" y="${y - 8}" text-anchor="middle" font-family="${MONO}" font-size="11" font-weight="600" fill="${INK}">${fmtValue(v)}</text>`;
      s += `<text x="${x + bw / 2}" y="${height - 8}" text-anchor="middle" font-family="${SANS}" font-size="12" fill="${MUTED}">${labels[i]}</text>`;
    });
    return s + '</svg>';
  }

  function lines({ width, height, labels, series, max, ticks, title, surface = '#FFFFFF' }) {
    const L = 40, R = 16, T = 14, B = 28;
    const pw = width - L - R, ph = height - T - B, n = labels.length;
    const X = (i) => L + (i / (n - 1)) * pw, Y = (v) => T + ph - (v / max) * ph;
    let s = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">`;
    s += grid(L, R, T, ph, width, max, ticks, (t) => t);
    labels.forEach((m, i) => {
      s += `<text x="${X(i)}" y="${height - 8}" text-anchor="middle" font-family="${SANS}" font-size="12" fill="${MUTED}">${m}</text>`;
    });
    series.forEach((se) => {
      if (se.area) {
        const a = `M${X(0)},${Y(0)} ` + se.values.map((v, i) => `L${X(i)},${Y(v)}`).join(' ') + ` L${X(n - 1)},${Y(0)} Z`;
        s += `<path d="${a}" fill="${se.color}" fill-opacity="0.10"/>`;
      }
      const d = se.values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(' ');
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      se.values.forEach((v, i) => {
        s += `<circle cx="${X(i)}" cy="${Y(v)}" r="10" fill="transparent"><title>${labels[i]} 2026: ${v} ${se.name.toLowerCase()}</title></circle>`;
      });
      const last = se.values.length - 1;
      s += `<circle cx="${X(last)}" cy="${Y(se.values[last])}" r="4" fill="${se.color}" stroke="${surface}" stroke-width="2"/>`;
    });
    return s + '</svg>';
  }

  function spark({ width, height, values, color = '#9DB2B8', accent = '#06D6A0' }) {
    const max = Math.max(...values), min = Math.min(...values), n = values.length;
    const X = (i) => 4 + (i / (n - 1)) * (width - 8), Y = (v) => 4 + (1 - (v - min) / (max - min || 1)) * (height - 8);
    const d = values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(' ');
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<circle cx="${X(n - 1)}" cy="${Y(values[n - 1])}" r="4" fill="${accent}" stroke="#FFFFFF" stroke-width="2"/></svg>`;
  }

  return { bars, lines, spark };
})();
