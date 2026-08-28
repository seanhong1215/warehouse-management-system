# 個人網站 Cover 嵌入

FlowOps Cover 使用 16:9、36 秒、無音訊 H.264 MP4。影片點擊後應導向 Live Demo。

```html
<a
  class="project-cover"
  href="https://seanhong1215.github.io/warehouse-management-system/"
  aria-label="開啟 FlowOps 倉儲管理系統 Demo"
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

若行動瀏覽器拒絕 autoplay，瀏覽器會顯示 poster；個人網站可再疊加明確的播放按鈕。

