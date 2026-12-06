import { coverCrop } from './ar-state';
export async function capturePreview(
  svg: SVGSVGElement,
  video: HTMLVideoElement | null,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1500;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Este navegador no permite guardar la captura.');
  ctx.fillStyle = '#fff0c5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (video) {
    const crop = coverCrop(
      video.videoWidth,
      video.videoHeight,
      canvas.width,
      canvas.height,
    );
    ctx.drawImage(
      video,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', '800');
  clone.setAttribute('height', '1000');
  clone.removeAttribute('class');
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(clone)], {
      type: 'image/svg+xml;charset=utf-8',
    }),
  );
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(Error('No pudimos preparar la imagen. Intenta otra vez.'));
      image.src = url;
    });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#499b15';
    ctx.fillRect(0, canvas.height - 62, canvas.width, 62);
    ctx.fillStyle = '#202418';
    ctx.font = '24px Arial,sans-serif';
    ctx.fillText(
      'ARRECHO · Vista ilustrativa, a tu manera',
      30,
      canvas.height - 23,
    );
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(Error('No pudimos guardar la captura.')),
        'image/png',
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function downloadCapture(blob: Blob, id: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = `arrecho-${id}.png`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
