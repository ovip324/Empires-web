class IsometricCamera {
  constructor(canvas, onTap) {
    this.canvas = canvas;
    this.onTap = onTap;

    this.x = 0;
    this.y = 380;
    this.zoom = 1.0;
    this.minZoom = 0.48;
    this.maxZoom = 1.85;

    this.vx = 0;
    this.vy = 0;

    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.movedDist = 0;
    this.downTime = 0;

    this.activePointers = new Map();
    this.pinchStartDist = 0;
    this.pinchStartZoom = 1;

    this.bindEvents();
  }

  centerOn(wx, wy, zoom = null) {
    this.x = wx;
    this.y = wy;
    if (zoom !== null) this.zoom = this.clampZoom(zoom);
    this.vx = 0;
    this.vy = 0;
  }

  clampZoom(z) {
    return Math.max(this.minZoom, Math.min(this.maxZoom, z));
  }

  clampPosition() {
    const maxX = 880;
    const minY = -60;
    const maxY = 880;
    this.x = Math.max(-maxX, Math.min(maxX, this.x));
    this.y = Math.max(minY, Math.min(maxY, this.y));
  }

  zoomAt(factor, screenX, screenY) {
    const before = this.screenToWorld(screenX, screenY);
    this.zoom = this.clampZoom(this.zoom * factor);
    const after = this.screenToWorld(screenX, screenY);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.clampPosition();
  }

  screenToWorld(sx, sy) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      x: (sx - cx) / this.zoom + this.x,
      y: (sy - cy) / this.zoom + this.y
    };
  }

  worldToScreen(wx, wy) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      x: (wx - this.x) * this.zoom + cx,
      y: (wy - this.y) * this.zoom + cy
    };
  }

  update() {
    if (!this.isDragging && this.activePointers.size === 0) {
      if (Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1) {
        this.x -= this.vx / this.zoom;
        this.y -= this.vy / this.zoom;
        this.vx *= 0.88;
        this.vy *= 0.88;
        this.clampPosition();
      } else {
        this.vx = 0;
        this.vy = 0;
      }
    }
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.movedDist = 0;
        this.downTime = performance.now();
        this.vx = 0;
        this.vy = 0;
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        const pts = Array.from(this.activePointers.values());
        this.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchStartZoom = this.zoom;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 1 && this.isDragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.movedDist += Math.hypot(dx, dy);

        this.x -= dx / this.zoom;
        this.y -= dy / this.zoom;
        this.clampPosition();

        this.vx = dx;
        this.vy = dy;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const rect = this.canvas.getBoundingClientRect();
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        if (this.pinchStartDist > 10) {
          const targetZoom = this.clampZoom(this.pinchStartZoom * (dist / this.pinchStartDist));
          const factor = targetZoom / this.zoom;
          this.zoomAt(factor, midX, midY);
        }
      }
    });

    const handleUp = (e) => {
      const wasSingle = this.activePointers.size === 1;
      this.activePointers.delete(e.pointerId);

      if (wasSingle && this.isDragging) {
        const elapsed = performance.now() - this.downTime;
        if (this.movedDist < 12 && elapsed < 360) {
          this.vx = 0;
          this.vy = 0;
          const rect = this.canvas.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          if (this.onTap) this.onTap(sx, sy);
        }
      }

      if (this.activePointers.size === 0) {
        this.isDragging = false;
      } else if (this.activePointers.size === 1) {
        const remaining = Array.from(this.activePointers.values())[0];
        this.lastX = remaining.x;
        this.lastY = remaining.y;
        this.isDragging = true;
      }
    };

    this.canvas.addEventListener('pointerup', handleUp);
    this.canvas.addEventListener('pointercancel', handleUp);

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoomAt(factor, sx, sy);
    }, { passive: false });
  }
}
