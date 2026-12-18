export interface ShareCardOptions {
  quizTitle: string;
  resultHeadline: string;
  scoreDetail: string;
  accuracyPercent?: number;
  userTitle: string;
  totalPoints: number;
  gradientColors?: [string, string];
}

function wrapRtlLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        // Fit remainder safely with ellipsis if needed
        let rest = [current, ...words.slice(i + 1)].join(' ');
        while (ctx.measureText(rest).width > maxWidth && rest.length > 4) {
          rest = `${rest.slice(0, -2)}…`;
        }
        lines.push(rest);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function drawCanvasBrandEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const half = size / 2;
  ctx.save();
  const grad = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
  grad.addColorStop(0, '#fbbf24');
  grad.addColorStop(1, '#f97316');
  drawRoundedRect(ctx, cx - half, cy - half, size, size, size * 0.28);
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner geometric Arabic 8-point star inspired emblem
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, size * 0.06);
  ctx.lineJoin = 'round';
  const r1 = size * 0.27;
  ctx.strokeRect(cx - r1, cy - r1, r1 * 2, r1 * 2);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-r1, -r1, r1 * 2, r1 * 2);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

/**
 * Generates a crisp PNG result card using pure HTML5 Canvas with Arabic RTL text alignment,
 * local system Arabic font stack, bounds wrapping, and custom Canvas brand emblem.
 */
export async function generateResultShareCardBlob(options: ShareCardOptions): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas unavailable outside browser');
  }

  const width = 1080;
  const height = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذّر تهيئة لوحة الرسم لإنشاء الصورة');
  }

  const fontStack = 'Tajawal, Cairo, "Noto Sans Arabic", Tahoma, Arial, sans-serif';
  const [c1, c2] = options.gradientColors ?? ['#312e81', '#0284c7'];

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative circles
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(140, 140, 220, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(960, 1080, 280, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner Card Surface
  const cardX = 68;
  const cardY = 76;
  const cardW = width - 136;
  const cardH = height - 152;
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.shadowColor = 'rgba(15, 23, 42, 0.25)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fill();
  ctx.restore();

  // Brand Header (RTL: emblem on right, text next to it aligned right)
  drawCanvasBrandEmblem(ctx, cardX + cardW - 108, cardY + 104, 92);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 42px ${fontStack}`;
  ctx.fillText('اختبارات عربية', cardX + cardW - 178, cardY + 90);

  ctx.fillStyle = '#475569';
  ctx.font = `500 25px ${fontStack}`;
  ctx.fillText('اختبر معلوماتك، اكتشف شخصيتك، وتحدَّ أصدقاءك!', cardX + cardW - 178, cardY + 134);

  // Divider line
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 56, cardY + 190);
  ctx.lineTo(cardX + cardW - 56, cardY + 190);
  ctx.stroke();

  // Quiz Name
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4f46e5';
  ctx.font = `700 32px ${fontStack}`;
  const quizTitleLines = wrapRtlLines(ctx, options.quizTitle, cardW - 120, 2);
  let yCursor = cardY + 252;
  for (const line of quizTitleLines) {
    ctx.fillText(line, width / 2, yCursor);
    yCursor += 44;
  }

  // Main Result Box
  const heroBoxX = cardX + 56;
  const heroBoxY = yCursor + 20;
  const heroBoxW = cardW - 112;
  const heroBoxH = 290;
  const heroGrad = ctx.createLinearGradient(heroBoxX, heroBoxY, heroBoxX + heroBoxW, heroBoxY + heroBoxH);
  heroGrad.addColorStop(0, c1);
  heroGrad.addColorStop(1, c2);
  drawRoundedRect(ctx, heroBoxX, heroBoxY, heroBoxW, heroBoxH, 32);
  ctx.fillStyle = heroGrad;
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = `600 28px ${fontStack}`;
  ctx.fillText('نتيجتي في الاختبار', width / 2, heroBoxY + 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 58px ${fontStack}`;
  const headlineLines = wrapRtlLines(ctx, options.resultHeadline, heroBoxW - 64, 2);
  let hy = headlineLines.length === 1 ? heroBoxY + 150 : heroBoxY + 128;
  for (const line of headlineLines) {
    ctx.fillText(line, width / 2, hy);
    hy += 66;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `600 30px ${fontStack}`;
  ctx.fillText(options.scoreDetail, width / 2, heroBoxY + 242);

  // 3 Stats Tiles
  const tileY = heroBoxY + heroBoxH + 40;
  const gap = 22;
  const tileW = (heroBoxW - gap * 2) / 3;
  const tileH = 176;

  const tiles = [
    {
      label: options.accuracyPercent !== undefined ? 'نسبة الدقة' : 'التقييم',
      value: options.accuracyPercent !== undefined ? `${options.accuracyPercent}%` : 'مكتمل',
      color: '#059669',
    },
    {
      label: 'مجموع النقاط',
      value: `${options.totalPoints}`,
      color: '#4f46e5',
    },
    {
      label: 'لقب اللاعب',
      value: options.userTitle,
      color: '#d97706',
    },
  ];

  tiles.forEach((tile, index) => {
    // RTL order: index 0 on the right, index 2 on the left
    const tx = heroBoxX + heroBoxW - tileW - index * (tileW + gap);
    drawRoundedRect(ctx, tx, tileY, tileW, tileH, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = `600 24px ${fontStack}`;
    ctx.fillText(tile.label, tx + tileW / 2, tileY + 54);

    ctx.fillStyle = tile.color;
    ctx.font = `800 36px ${fontStack}`;
    const vLines = wrapRtlLines(ctx, tile.value, tileW - 24, 1);
    ctx.fillText(vLines[0], tx + tileW / 2, tileY + 116);
  });

  // Footer CTA inside card
  ctx.fillStyle = '#334155';
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillText('هل يمكنك تحقيق نتيجة أعلى؟ جرّب التحدي الآن!', width / 2, cardY + cardH - 72);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('فشل تحويل البطاقة إلى صورة PNG'));
        }
      },
      'image/png',
      0.95
    );
  });
}

export function triggerPngDownload(blob: Blob, filename = 'arabic-quiz-result.png'): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
