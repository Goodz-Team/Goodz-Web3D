/**
 * 探测图片 URL 是否可用。
 *
 * 使用 `<img crossOrigin="anonymous">` 实际加载，避免 `fetch HEAD` 在跨域 CDN 上因
 * CORS 预检失败而误报不可用。 Babylon.js 纹理加载同样走图片路径，因此该探测结果
 * 更能反映真实可用性。
 */
export function probeImageUrl(url: string | undefined, timeoutMs = 8000): Promise<boolean> {
  if (!url) {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";

    const timer = window.setTimeout(() => {
      cleanup();
      image.src = "";
      resolve(false);
    }, timeoutMs);

    function cleanup() {
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
    }

    image.onload = () => {
      cleanup();
      resolve(true);
    };

    image.onerror = () => {
      cleanup();
      resolve(false);
    };

    image.src = url;
  });
}
