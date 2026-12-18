// Editorial 9:16 Cinema Story Poster Generator using the real 3D scene snapshot
// Zero clip-art, zero KPI boxes, zero emoji spam, zero AI-slop phrasing.

const STAGE_NAMES = ['باغ زمرد', 'مه نیلی', 'شب اخگر'];
const FOE_NAMES = ['سروان خار', 'ساحر مه', 'ولدمورت'];

const fmtFa = (n) => Math.round(n).toLocaleString('fa-IR');

export function buildVerdict({ won, journey, timeSec, hp }) {
  if (won) {
    if (journey === 2 && hp === 100) return `ولدمورت را بدون خط خوردن در ${fmtFa(timeSec)} ثانیه زد`;
    if (journey === 2) return `ولدمورت در ${fmtFa(timeSec)} ثانیه شکست خورد`;
    return `${STAGE_NAMES[journey]} در ${fmtFa(timeSec)} ثانیه تمام شد`;
  }
  if (journey === 2 && timeSec <= 25) return `ولدمورت توی ${fmtFa(timeSec)} ثانیه کارش را ساخت`;
  if (journey === 2) return 'در دوئل ولدمورت دوام نیاورد';
  return `در ${STAGE_NAMES[journey]} شکست خورد`;
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapCentered(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
  return y + lines.length * lineH;
}

export async function renderShareCard(data) {
  const { won, journey, timeSec, reflected, hp, playerName, snapshotUrl } = data;
  const verdict = buildVerdict(data);

  try { await document.fonts?.ready; } catch {}

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Matte film-black base
  ctx.fillStyle = '#090a0c';
  ctx.fillRect(0, 0, W, H);

  // Top 58%: real 3D frame captured directly from the player's actual WebGL scene
  const shot = await loadImage(snapshotUrl);
  const imgH = 1140;
  if (shot && shot.width > 0 && shot.height > 0) {
    const scale = Math.max(W / shot.width, imgH / shot.height);
    const dw = shot.width * scale;
    const dh = shot.height * scale;
    const dx = (W - dw) / 2;
    const dy = (imgH - dh) / 2;
    ctx.drawImage(shot, dx, dy, dw, dh);
  } else {
    const fallback = ctx.createRadialGradient(W / 2, 460, 40, W / 2, 460, 620);
    fallback.addColorStop(0, won ? '#2c2214' : '#2a1212');
    fallback.addColorStop(1, '#090a0c');
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, W, imgH);
  }

  // Smooth cinema fade from the 3D scene into deep matte charcoal
  const fade = ctx.createLinearGradient(0, 420, 0, imgH + 40);
  fade.addColorStop(0, 'rgba(9, 10, 12, 0.08)');
  fade.addColorStop(0.55, 'rgba(9, 10, 12, 0.52)');
  fade.addColorStop(0.88, 'rgba(9, 10, 12, 0.96)');
  fade.addColorStop(1, '#090a0c');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, imgH + 60);

  // Subtle top vignette
  const topFade = ctx.createLinearGradient(0, 0, 0, 260);
  topFade.addColorStop(0, 'rgba(9, 10, 12, 0.72)');
  topFade.addColorStop(1, 'rgba(9, 10, 12, 0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, W, 260);

  // Quiet single hairline frame
  ctx.strokeStyle = 'rgba(236, 229, 214, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 56, W - 96, H - 112);

  // Top stage caption
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(236, 229, 214, 0.72)';
  ctx.font = '500 30px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText(`مرحلهٔ ${fmtFa(journey + 1)}: ${STAGE_NAMES[journey]}  |  ${FOE_NAMES[journey]}`, W / 2, 134);

  // Main Poster Title
  ctx.fillStyle = '#ece5d6';
  ctx.font = '700 94px "Aref Ruqaa", Vazirmatn, serif';
  ctx.fillText('رازِ جام آتش', W / 2, 1140);

  // Optional player name
  let cursorY = 1230;
  if (playerName) {
    ctx.fillStyle = '#b89352';
    ctx.font = '600 38px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(playerName, W / 2, cursorY);
    cursorY += 74;
  }

  // Verdict line
  ctx.fillStyle = won ? '#ece5d6' : '#dfa7a0';
  ctx.font = '700 46px Vazirmatn, Tahoma, sans-serif';
  cursorY = wrapCentered(ctx, verdict, W / 2, cursorY, W - 200, 68) + 34;

  // Hairline divider
  ctx.strokeStyle = 'rgba(236, 229, 214, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(140, cursorY);
  ctx.lineTo(W - 140, cursorY);
  ctx.stroke();

  // Clean 3-column typographic stats (zero boxes, pure print editorial style)
  const cols = [
    { label: 'زمان', val: `${fmtFa(timeSec)} ثانیه` },
    { label: 'برگشت ورد', val: `${fmtFa(reflected)} بار` },
    { label: 'جان', val: `${fmtFa(hp)}٪` },
  ];
  const statY = cursorY + 84;
  const xs = [W - 240, W / 2, 240];
  cols.forEach((c, i) => {
    ctx.fillStyle = '#989388';
    ctx.font = '500 26px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(c.label, xs[i], statY);

    ctx.fillStyle = '#ece5d6';
    ctx.font = '700 44px Vazirmatn, Tahoma, sans-serif';
    ctx.fillText(c.val, xs[i], statY + 62);
  });

  // Lower hairline
  const footLineY = statY + 118;
  ctx.strokeStyle = 'rgba(236, 229, 214, 0.16)';
  ctx.beginPath();
  ctx.moveTo(140, footLineY);
  ctx.lineTo(W - 140, footLineY);
  ctx.stroke();

  // Understated URL & brand signature
  ctx.direction = 'ltr';
  ctx.fillStyle = '#b89352';
  ctx.font = '600 32px Vazirmatn, Segoe UI, sans-serif';
  ctx.fillText('chi.faragomancb.ir/maze', W / 2, H - 150);

  ctx.direction = 'rtl';
  ctx.fillStyle = 'rgba(236, 229, 214, 0.45)';
  ctx.font = '500 24px Vazirmatn, Tahoma, sans-serif';
  ctx.fillText('فراگُمان', W / 2, H - 102);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    canvas,
  };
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
  const url = buildChallengeUrl(data);
  if (data.won && data.journey === 2) {
    const refPart = data.reflected > 0 ? ` (${fmtFa(data.reflected)} بار وردش رو برگردوندم)` : '';
    return `ولدمورت رو توی ${fmtFa(data.timeSec)} ثانیه زدم${refPart}.\nببین سریع‌تر می‌تونی بزنی:\n${url}`;
  }
  if (data.won) {
    return `${STAGE_NAMES[data.journey]} رو توی ${fmtFa(data.timeSec)} ثانیه رد کردم.\nتو هم امتحان کن:\n${url}`;
  }
  return `توی مرحلهٔ ${FOE_NAMES[data.journey]} گیر کردم (${fmtFa(data.timeSec)} ثانیه).\nببین تو می‌تونی ردش کنی:\n${url}`;
}

export async function triggerNativeShare(canvas, text, filename = 'goblet-maze-poster.png') {
  try {
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (blob && navigator.canShare) {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'رازِ جام آتش', text });
        return 'native_share';
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') return 'cancelled';
  }
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return 'download';
}
