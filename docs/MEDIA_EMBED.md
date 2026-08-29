# 外部網站媒體嵌入

本文件說明如何將 FlowOps 的 16:9、36 秒、無音訊 H.264 功能導覽影片嵌入其他網站。影片容器連結至線上系統，並使用靜態封面作為載入及無動態效果偏好時的替代內容。

```html
<a
  class="project-cover"
  href="https://seanhong1215.github.io/warehouse-management-system/"
  aria-label="開啟 FlowOps 倉儲管理系統"
>
  <video
    autoplay
    muted
    loop
    playsinline
    preload="metadata"
    poster="https://seanhong1215.github.io/warehouse-management-system/media/warehouse-demo-poster.webp"
  >
    <source
      src="https://seanhong1215.github.io/warehouse-management-system/media/warehouse-demo.mp4"
      type="video/mp4"
    />
  </video>
</a>
```

```css
.project-cover {
  display: block;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  border-radius: 20px;
  background: #0c1827;
}

.project-cover video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

@media (prefers-reduced-motion: reduce) {
  .project-cover video { display: none; }
  .project-cover {
    background: #0c1827 url('/warehouse-demo-poster.webp') center / cover no-repeat;
  }
}
```

部分行動瀏覽器可能限制自動播放。整合端應保留 `poster`，並視需要提供具備無障礙名稱的播放控制項。

