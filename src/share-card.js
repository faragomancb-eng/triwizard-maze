// 9:16 Instagram Story & Telegram Share Card Generator (100% local Canvas, zero CDN/CORS)

const STAGE_NAMES = ['باغِ زمرد', 'مهِ نیلی', 'شبِ اخگر'];
const FOE_NAMES = ['سروانِ خار', 'ساحرِ مه', 'لرد ولدمورت'];

const fmtFa = (n) => Math.round(n).toLocaleString('fa-IR');

export function computeRank({ won, journey, timeSec, reflected, perfectParries, hp }) {
  if (won) {
    if (journey === 2 && hp === 100) return { title: 'برگزیدهٔ بی‌زخمِ جام', badge: 'افسانه‌ای' };
    if (perfectParries >= 2 || reflected >= 4) return { title: 'اربابِ سپرِ پروتگو', badge: 'استاد دوئل' };
    if (journey === 2 && timeSec <= 65) return { title: 'فاتحِ شبِ اخگر', badge: 'قهرمان' };
    if (journey === 2) return { title: 'قهرمانِ جامِ آتش', badge: 'پیروز' };
    return { title: `پیروزِ ${STAGE_NAMES[journey]}`, badge: 'موفق' };
  }
  if (journey === 2 && timeSec <= 25) return { title: `ولدمورت در ${fmtFa(timeSec)} ثانیه خلع سلاحش کرد!`, badge: 'نیاز به انتقام' };
  if (journey === 2) return { title: 'تا یک‌قدمیِ شکست ولدمورت رفت', badge: 'نبرد ناتمام' };
  return { title: `هزارتوی ${STAGE_NAMES[journey]} او را بلعید`, badge: 'تلاش دوباره' };
}

function drawGobletEmblem(ctx, cx, cy, scale = 1, won = true) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Radial glow
  const glow = ctx.createRadialGradient(0, -10, 8, 0, -10, 150);
  glow.addColorStop(0, won ? 'rgba(255, 198, 92, 0.42)' : 'rgba(225, 68, 52, 0.34)');
  glow.addColorStop(0.5, won ? 'rgba(245, 138, 42, 0.14)' : 'rgba(180, 32, 32, 0.12)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -10, 150, 0, Math.PI * 2);
  ctx.fill();

  // Outer runic rings
  ctx.strokeStyle = won ? 'rgba(242, 201, 107, 0.48)' : 'rgba(235, 118, 104, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Minimalist Cup / Lightning Crest
  ctx.strokeStyle = won ? '#f6d48a' : '#f28b7d';
  ctx.fillStyle = won ? 'rgba(242, 201, 107, 0.16)' : 'rgba(242, 107, 92, 0.14)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';

  if (won) {
    ctx.beginPath();
    ctx.moveTo(-42, -32);
    ctx.quadraticCurveTo(-40, 18, -10, 26);
    ctx.lineTo(-10, 48);
    ctx.lineTo(-32, 60);
    ctx.lineTo(32, 60);
    ctx.lineTo(10, 48);
    ctx.lineTo(10, 26);
    ctx.quadraticCurveTo(40, 18, 42, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flame above goblet
    const fl = ctx.createLinearGradient(0, -90, 0, -28);
    fl.addColorStop(0, '#fff5cc');
    fl.addColorStop(0.55, '#ffaa3b');
    fl.addColorStop(1, '#ff5917');
    ctx.fillStyle = fl;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.quadraticCurveTo(28, -56, 14, -34);
    ctx.quadraticCurveTo(0, -44, -14, -34);
    ctx.quadraticCurveTo(-28, -56, 0, -86);
    ctx.fill();
  } else {
    // Lightning / broken wand emblem
    ctx.beginPath();
    ctx.moveTo(14, -64);
    ctx.lineTo(-28, 4);
    ctx.lineTo(2, 4);
    ctx.lineTo(-16, 66);
    ctx.lineTo(30, -8);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function renderShareCard(data) {
  const { won, journey, timeSec, reflected, perfectParries, hp, playerName } = data;
  const rank = computeRank(data);

  try {
    await document.fonts?.ready;
  } catch {}

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep obsidian editorial background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (won) {
    bg.addColorStop(0, '#070b12');
    bg.addColorStop(0.5, '#0c1420');
    bg.addColorStop(1, '#140f0a');
  } else {
    bg.addColorStop(0, '#0a070c');
    bg.addColorStop(0.55, '#170c12');
    bg.addColorStop(1, '#080b10');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle starfield
  for (let i = 0; i < 95; i++) {
    const sx = ((i * 397) % W);
    const sy = ((i * 613) % (H * 0.72));
    const sr = (i % 3 === 0 ? 2.2 : 1.2);
    ctx.fillStyle = `rgba(246, 224, 175, ${0.12 + (i % 5) * 0.08})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Atmospheric top & bottom radial aura
  const topAura = ctx.createRadialGradient(W / 2, 440, 20, W / 2, 440, 520);
  topAura.addColorStop(0, won ? 'rgba(229, 175, 104, 0.22)' : 'rgba(224, 78, 66, 0.2)');
  topAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topAura;
  ctx.fillRect(0, 0, W, 980);

  // Refined double editorial border
  const accent = won ? '#e5af68' : '#e06c5a';
  ctx.strokeStyle = won ? 'rgba(229, 175, 104, 0.42)' : 'rgba(224, 108, 90, 0.38)';
  ctx.lineWidth = 3;
  roundRect(ctx, 56, 72, W - 112, H - 144, 34);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 74, 90, W - 148, H - 180, 26);
  ctx.stroke();

  // Header masthead
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(233, 220, 192, 0.72)';
  ctx.font = '600 32px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('فوق‌العادهٔ جادویی — جام سه‌جادوگر', W / 2, 176);

  // Divider line
  ctx.strokeStyle = 'rgba(229, 175, 104, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 212);
  ctx.lineTo(W - 220, 212);
  ctx.stroke();

  // Main title
  ctx.fillStyle = '#f8e2b0';
  ctx.font = '700 84px "Aref Ruqaa", Vazirmatn, serif';
  ctx.fillText('رازِ جامِ آتش', W / 2, 326);

  // Emblem
  drawGobletEmblem(ctx, W / 2, 545, 1.25, won);

  // Badge pill
  const badgeY = 740;
  ctx.fillStyle = won ? 'rgba(229, 175, 104, 0.16)' : 'rgba(224, 108, 90, 0.18)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, W / 2 - 170, badgeY - 40, 340, 68, 34);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 32px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(rank.badge, W / 2, badgeY + 5);

  // Player name (if given)
  if (playerName) {
    ctx.fillStyle = '#f4f3ef';
    ctx.font = '700 44px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(playerName, W / 2, 854);
  }

  // Rank Headline (with simple line wrap for long Persian titles)
  ctx.fillStyle = '#fff5dc';
  ctx.font = '800 54px Vazirmatn, Tahoma, sans-serif';
  const headlineY = playerName ? 948 : 898;
  wrapCenteredText(ctx, rank.title, W / 2, headlineY, W - 210, 74);

  // Subtitle (Stage & Foe)
  ctx.fillStyle = '#aeb6c2';
  ctx.font = '500 34px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(`مرحلهٔ ${fmtFa(journey + 1)} (${STAGE_NAMES[journey]}) — برابرِ ${FOE_NAMES[journey]}`, W / 2, headlineY + 122);

  // Stats 2x2 cards
  const stats = [
    { label: 'زمان ثبت‌شده', val: `${fmtFa(timeSec)} ثانیه` },
    { label: 'بازتاب با پروتگو', val: `${fmtFa(reflected)} بار` },
    { label: 'جان باقی‌مانده', val: `${fmtFa(hp)}٪` },
    { label: 'بازتاب بی‌نقص', val: `${fmtFa(perfectParries)} بار` },
  ];

  const cardW = 415;
  const cardH = 175;
  const gap = 36;
  const startX = (W - (cardW * 2 + gap)) / 2;
  const startY = 1135;

  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = startX + col * (cardW + gap);
    const cy = startY + row * (cardH + gap);

    ctx.fillStyle = 'rgba(18, 24, 34, 0.85)';
    ctx.strokeStyle = 'rgba(229, 175, 104, 0.24)';
    ctx.lineWidth = 2;
    roundRect(ctx, cx, cy, cardW, cardH, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#9aa5b5';
    ctx.font = '500 28px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(st.label, cx + cardW / 2, cy + 62);

    ctx.fillStyle = accent;
    ctx.font = '800 48px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(st.val, cx + cardW / 2, cy + 132);
  });

  // Challenge CTA box
  const ctaY = 1565;
  ctx.fillStyle = 'rgba(229, 175, 104, 0.1)';
  ctx.strokeStyle = 'rgba(229, 175, 104, 0.34)';
  ctx.lineWidth = 2;
  roundRect(ctx, 130, ctaY, W - 260, 152, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f6dfaa';
  ctx.font = '700 38px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(won ? 'می‌تونی این رکورد رو بزنی؟' : 'جرات داری خودت امتحان کنی؟', W / 2, ctaY + 64);

  ctx.direction = 'ltr';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px Vazirmatn, Segoe UI, sans-serif';
  ctx.fillText('chi.faragomancb.ir/maze', W / 2, ctaY + 122);

  // Brand footer
  ctx.direction = 'rtl';
  ctx.fillStyle = 'rgba(200, 206, 216, 0.65)';
  ctx.font = '500 26px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('ساخته‌شده برای مخاطبان مجلهٔ ادبیات گمانه‌زن فراگُمان', W / 2, H - 115);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    rank,
    canvas,
  };
}

function wrapCenteredText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

export function buildChallengeUrl({ journey, timeSec, playerName }) {
  const base = `${location.origin}${location.pathname}`;
  const params = new URLSearchParams();
  params.set('s', String(journey + 1));
  params.set('t', String(Math.max(1, Math.round(timeSec))));
  if (playerName) params.set('by', playerName.slice(0, 20));
  return `${base}?${params.toString()}`;
}

export function buildShareText(data) {
  const rank = computeRank(data);
  const url = buildChallengeUrl(data);
  const status = data.won
    ? `🏆 ${rank.title}\n⏱ ${fmtFa(data.timeSec)} ثانیه | 🛡️ ${fmtFa(data.reflected)} بازتاب پروتگو`
    : `⚡ ${rank.title}\nمرحلهٔ ${fmtFa(data.journey + 1)} (${STAGE_NAMES[data.journey]})`;
  return `رازِ جامِ آتش — بازی سه‌بعدی هری پاتر\n${status}\nمی‌تونی بهتر از من بازی کنی؟ 👇\n${url}`;
}

export async function triggerNativeShare(canvas, text, filename = 'triwizard-story-card.png') {
  try {
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (blob && navigator.canShare) {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'رازِ جامِ آتش', text });
        return 'native_share';
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') return 'cancelled';
  }
  // Fallback: direct PNG download via data URL (CSP-safe)
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return 'download';
}
