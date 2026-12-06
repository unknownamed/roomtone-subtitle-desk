const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function characters(text) {
  const visible = text.replace(/<\/?(?:b|i|u|font)(?:\s+[^>]+)?>/gi, '').trim().replace(/\s+/gu, ' ');
  return segmenter ? Array.from(segmenter.segment(visible)).length : Array.from(visible).length;
}

export function timestamp(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000) % 60;
  const s = Math.floor(ms / 1000) % 60;
  return [h, m, s].map(v => String(v).padStart(2, '0')).join(':') + ',' + String(ms % 1000).padStart(3, '0');
}

function parseTime(s) {
  const m = s.match(/^(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})$/);
  if (!m) throw Error('Use SRT times in HH:MM:SS,mmm format.');
  const time = (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000 + +m[4];
  if (!Number.isSafeInteger(time) || time > 360000000) throw Error('Times must be below 100 hours.');
  return time;
}

export function parseSrt(text) {
  const blocks = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n+/);
  if (!text.trim()) throw Error('Add at least one numbered SRT cue.');
  if (blocks.length > 600) throw Error('Open a reel of up to 600 cues at a time.');
  let end = 0;
  return blocks.map((block, i) => {
    const [id, ruler, ...body] = block.split('\n');
    const bounds = (ruler || '').trim().split(/\s*-->\s*/);
    if (!/^\d+$/.test(id.trim()) || bounds.length !== 2 || !body.join('').trim()) throw Error('Check the number, time range and caption in block ' + (i + 1) + '.');
    const a = parseTime(bounds[0]), b = parseTime(bounds[1]);
    if (a < end || b <= a) throw Error('Cue ' + id + ' overlaps an earlier cue or has no duration. Export a single, ordered subtitle track.');
    end = b;
    return { a, b, text: body.join('\n'), count: characters(body.join('\n')) };
  });
}

export function serialize(cues) {
  return cues.map((c, i) => [String(i + 1), timestamp(c.a) + ' --> ' + timestamp(c.b), c.text.replace(/\r?\n/g, '\r\n')].join('\r\n')).join('\r\n\r\n') + '\r\n';
}

export function plan(cues, cuts, speed, pad) {
  const bounds = cues.map((c, i) => {
    let lo = Math.max(0, c.a - pad, i ? cues[i-1].b : 0);
    let hi = Math.min(c.b + pad, i+1 < cues.length ? cues[i+1].a : Infinity);
    for (const t of cuts) {
      if (t <= c.a) lo = Math.max(lo, t);
      if (t >= c.b) hi = Math.min(hi, t);
    }
    const base = c.b - c.a;
    return { lo, hi, base, need: Math.min(2*pad, Math.max(0, Math.ceil(1000*c.count/speed) - base)) };
  });
  const possible = lengths => {
    let head = 0;
    return lengths.every((length, i) => {
      const start = Math.max(head, bounds[i].lo, cues[i].b - length);
      head = start + length;
      return start <= cues[i].a && head <= bounds[i].hi;
    });
  };
  const lengthsFor = share => bounds.map(x => x.base + Math.round(x.need * share / 1000));
  const largest = (low, high, test) => {
    while (low < high) {
      const mid = Math.floor((low + high + 1) / 2);
      if (test(mid)) low = mid;
      else high = mid - 1;
    }
    return low;
  };
  const share = largest(0, 1000, step => possible(lengthsFor(step)));
  const lengths = lengthsFor(share);
  for (let i = 0; i < cues.length; i++) {
    lengths[i] = largest(lengths[i], bounds[i].base + bounds[i].need, length => {
      lengths[i] = length;
      return possible(lengths);
    });
  }
  let nextStart = Infinity;
  const result = Array(cues.length);
  for (let i = cues.length-1; i >= 0; i--) {
    const a = Math.min(cues[i].a, bounds[i].hi - lengths[i], nextStart - lengths[i]);
    result[i] = { ...cues[i], a, b: a + lengths[i] };
    nextStart = a;
  }
  return result;
}
