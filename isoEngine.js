const IsoEngine = (() => {
  const TILE_W = 64;
  const TILE_H = 32;

  function gridToWorld(gx, gy) {
    return {
      x: (gx - gy) * (TILE_W / 2),
      y: (gx + gy) * (TILE_H / 2)
    };
  }

  function worldToGrid(wx, wy) {
    const gx = (wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2;
    const gy = (wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2;
    return {
      gx: Math.floor(gx),
      gy: Math.floor(gy)
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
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

  function drawDiamond(ctx, gx, gy, size, fill, stroke = null, lineWidth = 1) {
    const top = gridToWorld(gx, gy);
    const right = gridToWorld(gx + size, gy);
    const bottom = gridToWorld(gx + size, gy + size);
    const left = gridToWorld(gx, gy + size);

    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawIsoBox(ctx, gx, gy, size, height, topCol, leftCol, rightCol, pad = 0.08) {
    const p = pad;
    const s = size - p * 2;
    const x0 = gx + p;
    const y0 = gy + p;

    const top = gridToWorld(x0, y0);
    const right = gridToWorld(x0 + s, y0);
    const bottom = gridToWorld(x0 + s, y0 + s);
    const left = gridToWorld(x0, y0 + s);

    // Cara izquierda
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y - height);
    ctx.lineTo(left.x, left.y - height);
    ctx.closePath();
    ctx.fillStyle = leftCol;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cara derecha
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y - height);
    ctx.lineTo(bottom.x, bottom.y - height);
    ctx.closePath();
    ctx.fillStyle = rightCol;
    ctx.fill();
    ctx.stroke();

    // Techo
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - height);
    ctx.lineTo(right.x, right.y - height);
    ctx.lineTo(bottom.x, bottom.y - height);
    ctx.lineTo(left.x, left.y - height);
    ctx.closePath();
    ctx.fillStyle = topCol;
    ctx.fill();
    ctx.stroke();

    return {
      x: (top.x + bottom.x) / 2,
      y: (top.y + bottom.y) / 2 - height
    };
  }

  function drawTerrain(ctx, island, timeSec, showGrid) {
    const N = island.gridSize;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const cell = island.map[y][x];
        const checker = (x + y) % 2 === 0;

        if (cell === 0) {
          const wave = Math.sin(timeSec * 1.8 + x * 0.7 + y * 0.5) * 6;
          const col = checker ? '#0f4c81' : '#11548d';
          drawDiamond(ctx, x, y, 1, col, showGrid ? 'rgba(255,255,255,0.06)' : null);
          if ((x * 7 + y * 13) % 9 === 0) {
            const p = gridToWorld(x + 0.5, y + 0.5);
            ctx.strokeStyle = 'rgba(180, 232, 255, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x - 10 + wave * 0.4, p.y);
            ctx.lineTo(p.x + 10 + wave * 0.4, p.y);
            ctx.stroke();
          }
        } else if (cell === 1) {
          const col = checker ? '#1b76a8' : '#1f82b8';
          drawDiamond(ctx, x, y, 1, col, showGrid ? 'rgba(173, 232, 244, 0.30)' : 'rgba(255,255,255,0.05)');
        } else {
          const isCoastEdge =
            island.getCell(x + 1, y) < 2 ||
            island.getCell(x, y + 1) < 2 ||
            island.getCell(x - 1, y) < 2 ||
            island.getCell(x, y - 1) < 2;

          if (island.getCell(x + 1, y) < 2 || island.getCell(x, y + 1) < 2) {
            const right = gridToWorld(x + 1, y);
            const bottom = gridToWorld(x + 1, y + 1);
            const left = gridToWorld(x, y + 1);
            const depth = 9;

            if (island.getCell(x, y + 1) < 2) {
              ctx.beginPath();
              ctx.moveTo(left.x, left.y);
              ctx.lineTo(bottom.x, bottom.y);
              ctx.lineTo(bottom.x, bottom.y + depth);
              ctx.lineTo(left.x, left.y + depth);
              ctx.closePath();
              ctx.fillStyle = '#c8a96e';
              ctx.fill();
            }
            if (island.getCell(x + 1, y) < 2) {
              ctx.beginPath();
              ctx.moveTo(bottom.x, bottom.y);
              ctx.lineTo(right.x, right.y);
              ctx.lineTo(right.x, right.y + depth);
              ctx.lineTo(bottom.x, bottom.y + depth);
              ctx.closePath();
              ctx.fillStyle = '#a98952';
              ctx.fill();
            }
          }

          const grassCol = isCoastEdge
            ? (checker ? '#72b84a' : '#69ae43')
            : (checker ? '#5ca93b' : '#539e34');
          drawDiamond(ctx, x, y, 1, grassCol, showGrid ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.04)');
        }
      }
    }
  }

  function drawObstacle(ctx, obs, timeSec) {
    const c = gridToWorld(obs.x + 0.5, obs.y + 0.5);
    if (obs.kind === 'palm') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(c.x + 4, c.y + 2, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const sway = Math.sin(timeSec * 2 + obs.x) * 2;
      ctx.strokeStyle = '#7c5329';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.quadraticCurveTo(c.x + 4, c.y - 16, c.x + sway, c.y - 30);
      ctx.stroke();

      const topX = c.x + sway;
      const topY = c.y - 30;
      const angles = [-2.5, -1.7, -0.8, 0.2, 1.1, 2.2];
      angles.forEach((a) => {
        ctx.strokeStyle = '#2d8a34';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(a) * 11,
          topY + Math.sin(a) * 5 - 5,
          topX + Math.cos(a) * 18,
          topY + Math.sin(a) * 9 + 4
        );
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.ellipse(c.x + 2, c.y + 3, 15, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#7b8794';
      ctx.beginPath();
      ctx.moveTo(c.x - 13, c.y + 2);
      ctx.lineTo(c.x - 7, c.y - 11);
      ctx.lineTo(c.x + 4, c.y - 13);
      ctx.lineTo(c.x + 13, c.y - 1);
      ctx.lineTo(c.x + 5, c.y + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#9aa5b1';
      ctx.beginPath();
      ctx.moveTo(c.x - 7, c.y - 11);
      ctx.lineTo(c.x + 4, c.y - 13);
      ctx.lineTo(c.x + 1, c.y - 3);
      ctx.lineTo(c.x - 8, c.y - 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBuilding(ctx, b, def, timeSec, isSelected, isGhost = false, ghostValid = true) {
    const s = def.size;

    ctx.save();
    if (isGhost) {
      drawDiamond(
        ctx,
        b.x,
        b.y,
        s,
        ghostValid ? 'rgba(46, 204, 113, 0.35)' : 'rgba(231, 76, 60, 0.42)',
        ghostValid ? '#2ecc71' : '#ff5252',
        2.5
      );
      ctx.globalAlpha = 0.85;
    } else if (isSelected) {
      const pulse = 0.35 + Math.sin(timeSec * 6) * 0.14;
      drawDiamond(ctx, b.x, b.y, s, `rgba(255, 209, 102, ${pulse})`, '#ffd166', 2.5);
    }

    if (def.terrain === 'land') {
      drawDiamond(ctx, b.x, b.y, s, 'rgba(30, 41, 59, 0.25)', 'rgba(255,255,255,0.12)', 1);
    } else {
      drawIsoBox(ctx, b.x, b.y, s, 6, '#5c6b73', '#3d484d', '#2b3337', 0.05);
    }

    let roofCenter;
    switch (def.id) {
      case 'hq': {
        drawIsoBox(ctx, b.x, b.y, s, 26, '#e2e8f0', '#94a3b8', '#64748b', 0.12);
        roofCenter = drawIsoBox(ctx, b.x + 0.55, b.y + 0.55, s - 1.1, 48, '#3b82f6', '#1d4ed8', '#1e3a8a', 0.05);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(roofCenter.x, roofCenter.y);
        ctx.lineTo(roofCenter.x, roofCenter.y - 26);
        ctx.stroke();
        const wave = Math.sin(timeSec * 6) * 3;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(roofCenter.x, roofCenter.y - 26);
        ctx.lineTo(roofCenter.x + 18, roofCenter.y - 22 + wave);
        ctx.lineTo(roofCenter.x, roofCenter.y - 16);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'house': {
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 22, '#f8fafc', '#e2e8f0', '#cbd5e1', 0.16);
        const top = gridToWorld(b.x + 0.12, b.y + 0.12);
        const right = gridToWorld(b.x + s - 0.12, b.y + 0.12);
        const bottom = gridToWorld(b.x + s - 0.12, b.y + s - 0.12);
        const left = gridToWorld(b.x + 0.12, b.y + s - 0.12);
        const apex = { x: roofCenter.x, y: roofCenter.y - 18 };
        ctx.fillStyle = '#e76f51';
        ctx.beginPath();
        ctx.moveTo(left.x, left.y - 22);
        ctx.lineTo(bottom.x, bottom.y - 22);
        ctx.lineTo(apex.x, apex.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c8553d';
        ctx.beginPath();
        ctx.moveTo(bottom.x, bottom.y - 22);
        ctx.lineTo(right.x, right.y - 22);
        ctx.lineTo(apex.x, apex.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f4a261';
        ctx.beginPath();
        ctx.moveTo(top.x, top.y - 22);
        ctx.lineTo(right.x, right.y - 22);
        ctx.lineTo(apex.x, apex.y);
        ctx.lineTo(left.x, left.y - 22);
        ctx.closePath();
        ctx.fill();
        roofCenter = apex;
        break;
      }
      case 'sawmill': {
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 20, '#d99b52', '#a46b2c', '#7c4d1a', 0.15);
        ctx.fillStyle = '#5c3a14';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(roofCenter.x - 10 + i * 9, roofCenter.y + 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'oil_rig': {
        drawIsoBox(ctx, b.x, b.y, s, 10, '#475569', '#334155', '#1e293b', 0.14);
        const base = gridToWorld(b.x + s / 2, b.y + s / 2);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(base.x - 14, base.y - 8);
        ctx.lineTo(base.x, base.y - 50);
        ctx.lineTo(base.x + 14, base.y - 8);
        ctx.moveTo(base.x - 8, base.y - 26);
        ctx.lineTo(base.x + 8, base.y - 26);
        ctx.stroke();
        const pump = Math.sin(timeSec * 4) * 7;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(base.x - 18, base.y - 22 - pump);
        ctx.lineTo(base.x + 18, base.y - 32 + pump);
        ctx.stroke();
        roofCenter = { x: base.x, y: base.y - 50 };
        break;
      }
      case 'barracks': {
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 26, '#6b8e23', '#556b2f', '#3d4f21', 0.12);
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(roofCenter.x, roofCenter.y, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'hangar': {
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 24, '#94a3b8', '#64748b', '#475569', 0.1);
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(roofCenter.x - 18, roofCenter.y - 6);
        ctx.lineTo(roofCenter.x + 18, roofCenter.y + 6);
        ctx.stroke();
        break;
      }
      case 'shipyard': {
        roofCenter = drawIsoBox(ctx, b.x + 0.2, b.y + 0.2, s - 0.4, 22, '#0284c7', '#0369a1', '#075985', 0.08);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(roofCenter.x + 10, roofCenter.y + 4);
        ctx.lineTo(roofCenter.x + 10, roofCenter.y - 20);
        ctx.lineTo(roofCenter.x - 16, roofCenter.y - 12);
        ctx.stroke();
        break;
      }
      case 'titan_factory': {
        drawIsoBox(ctx, b.x, b.y, s, 30, '#334155', '#1e293b', '#0f172a', 0.1);
        roofCenter = drawIsoBox(ctx, b.x + 0.6, b.y + 0.6, s - 1.2, 46, '#475569', '#1e293b', '#0f172a', 0.05);
        const glow = 0.65 + Math.sin(timeSec * 5) * 0.35;
        ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
        ctx.beginPath();
        ctx.arc(roofCenter.x, roofCenter.y, 11, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'turret': {
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 16, '#94a3b8', '#64748b', '#475569', 0.22);
        const ang = Math.sin(timeSec * 1.2 + b.x) * 0.8;
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(roofCenter.x, roofCenter.y - 4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(roofCenter.x, roofCenter.y - 4);
        ctx.lineTo(roofCenter.x + Math.cos(ang) * 16, roofCenter.y - 4 + Math.sin(ang) * 8);
        ctx.stroke();
        break;
      }
      case 'park': {
        drawDiamond(ctx, b.x, b.y, s, '#74c69d', '#40916c', 1.5);
        const c = gridToWorld(b.x + 0.5, b.y + 0.5);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(c.x, c.y - 4, 4, 0, Math.PI * 2);
        ctx.fill();
        roofCenter = { x: c.x, y: c.y - 10 };
        break;
      }
      default:
        roofCenter = drawIsoBox(ctx, b.x, b.y, s, 20, '#cbd5e1', '#94a3b8', '#64748b', 0.14);
    }

    if (!isGhost) {
      if (b.level > 1) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        drawRoundedRect(ctx, roofCenter.x - 16, roofCenter.y + 10, 32, 14, 5);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Nv.${b.level}`, roofCenter.x, roofCenter.y + 20);
      }

      if (b.readyToCollect && def.produces) {
        const bob = Math.sin(timeSec * 4.5 + b.x) * 4;
        const bx = roofCenter.x;
        const by = roofCenter.y - 26 + bob;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(bx, by, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const icon = def.produces.resource === 'coins' ? '🪙' : def.produces.resource === 'wood' ? '🪵' : '🛢️';
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(icon, bx, by + 1);
      }

      if (b.queue && b.queue.length > 0) {
        const job = b.queue[0];
        const pct = Math.max(0, Math.min(1, 1 - (job.endsAt - Date.now()) / (job.durationSec * 1000)));
        const bx = roofCenter.x - 24;
        const by = roofCenter.y - 20;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bx, by, 48, 8);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx + 1, by + 1, 46 * pct, 6);
      }
    }

    ctx.restore();
  }

  function drawUnit(ctx, u, def, timeSec, isSelected, isGhost = false, ghostValid = true) {
    const c = gridToWorld(u.x + 0.5, u.y + 0.5);

    ctx.save();
    if (isGhost) {
      drawDiamond(
        ctx,
        u.x,
        u.y,
        1,
        ghostValid ? 'rgba(46, 204, 113, 0.35)' : 'rgba(231, 76, 60, 0.42)',
        ghostValid ? '#2ecc71' : '#ff5252',
        2.5
      );
      ctx.globalAlpha = 0.85;
    } else if (isSelected) {
      drawDiamond(ctx, u.x, u.y, 1, 'rgba(56, 189, 248, 0.38)', '#38bdf8', 2.5);
    }

    const bob = Math.sin(timeSec * 3.5 + u.x + u.y) * 1.8;

    switch (def.id) {
      case 'infantry': {
        const offsets = [[-8, 0], [8, 0], [0, 5]];
        offsets.forEach(([ox, oy]) => {
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath();
          ctx.ellipse(c.x + ox, c.y + oy + 2, 5, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(c.x + ox - 3, c.y + oy - 9, 6, 9);
          ctx.fillStyle = '#60a5fa';
          ctx.beginPath();
          ctx.arc(c.x + ox, c.y + oy - 11, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'tank': {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 3, 18, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(c.x - 15, c.y - 5, 30, 9);
        ctx.fillStyle = '#3f6212';
        ctx.fillRect(c.x - 13, c.y - 11, 26, 8);
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath();
        ctx.arc(c.x - 2, c.y - 13, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1a2e05';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(c.x + 2, c.y - 14);
        ctx.lineTo(c.x + 19, c.y - 18);
        ctx.stroke();
        break;
      }
      case 'artillery': {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 3, 17, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.fillRect(c.x - 14, c.y - 8, 28, 10);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(c.x - 6, c.y - 8);
        ctx.lineTo(c.x + 12, c.y - 22);
        ctx.stroke();
        break;
      }
      case 'fighter': {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 4, 15, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        const y = c.y - 24 + bob * 1.4;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(c.x + 20, y);
        ctx.lineTo(c.x - 12, y - 12);
        ctx.lineTo(c.x - 6, y);
        ctx.lineTo(c.x - 12, y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(c.x + 5, y, 6, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'bomber': {
        ctx.fillStyle = 'rgba(0,0,0,0.24)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 5, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        const y = c.y - 26 + bob;
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(c.x + 22, y);
        ctx.lineTo(c.x - 6, y - 16);
        ctx.lineTo(c.x - 16, y - 4);
        ctx.lineTo(c.x - 16, y + 4);
        ctx.lineTo(c.x - 6, y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(c.x + 8, y, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'destroyer': {
        const y = c.y + bob * 0.7;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, y + 4, 24, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(c.x - 22, y + 2);
        ctx.lineTo(c.x + 22, y - 4);
        ctx.lineTo(c.x + 14, y + 8);
        ctx.lineTo(c.x - 18, y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(c.x - 8, y - 12, 14, 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(c.x - 3, y - 17, 4, 5);
        break;
      }
      case 'submarine': {
        const y = c.y + bob * 0.5;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(c.x, y + 2, 22, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(c.x, y, 18, 6, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(c.x - 4, y - 12, 8, 10);
        break;
      }
      case 'titan': {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 4, 20, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(c.x - 10, c.y - 16, 7, 18);
        ctx.fillRect(c.x + 3, c.y - 16, 7, 18);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(c.x - 14, c.y - 36, 28, 22);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(c.x - 18, c.y - 36, 6, 12);
        ctx.fillRect(c.x + 12, c.y - 36, 6, 12);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(c.x - 7, c.y - 32, 14, 5);
        break;
      }
    }

    ctx.restore();
  }

  function render(ctx, canvas, camera, island, uiState, timeSec) {
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#0a2f57');
    grad.addColorStop(1, '#125082');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    const showGrid = Boolean(uiState.placement);
    drawTerrain(ctx, island, timeSec, showGrid);

    const renderables = [];

    island.obstacles.forEach((o) => {
      renderables.push({ type: 'obstacle', depth: o.x + o.y + 1, x: o.x, data: o });
    });

    island.buildings.forEach((b) => {
      if (uiState.placement && uiState.placement.mode === 'move-building' && uiState.placement.entity.uid === b.uid) {
        return;
      }
      const def = island.buildingDefs[b.type];
      renderables.push({ type: 'building', depth: b.x + b.y + def.size, x: b.x, data: b, def });
    });

    island.units.forEach((u) => {
      if (uiState.placement && uiState.placement.mode === 'move-unit' && uiState.placement.entity.uid === u.uid) {
        return;
      }
      const def = island.unitDefs[u.type];
      renderables.push({ type: 'unit', depth: u.x + u.y + 1, x: u.x, data: u, def });
    });

    if (uiState.placement) {
      const p = uiState.placement;
      const size = p.kind === 'building' ? island.buildingDefs[p.type].size : 1;
      renderables.push({
        type: 'ghost',
        depth: p.x + p.y + size + 0.05,
        x: p.x,
        data: p
      });
    }

    renderables.sort((a, b) => (a.depth - b.depth) || (a.x - b.x));

    for (const item of renderables) {
      if (item.type === 'obstacle') {
        const sel = uiState.selected && uiState.selected.kind === 'obstacle' && uiState.selected.uid === item.data.uid;
        if (sel) drawDiamond(ctx, item.data.x, item.data.y, 1, 'rgba(255, 209, 102, 0.35)', '#ffd166', 2);
        drawObstacle(ctx, item.data, timeSec);
      } else if (item.type === 'building') {
        const sel = uiState.selected && uiState.selected.kind === 'building' && uiState.selected.uid === item.data.uid;
        drawBuilding(ctx, item.data, item.def, timeSec, sel, false, true);
      } else if (item.type === 'unit') {
        const sel = uiState.selected && uiState.selected.kind === 'unit' && uiState.selected.uid === item.data.uid;
        drawUnit(ctx, item.data, item.def, timeSec, sel, false, true);
      } else if (item.type === 'ghost') {
        const p = item.data;
        if (p.kind === 'building') {
          const def = island.buildingDefs[p.type];
          drawBuilding(ctx, { x: p.x, y: p.y, level: 1 }, def, timeSec, false, true, p.valid);
        } else {
          const def = island.unitDefs[p.type];
          drawUnit(ctx, { x: p.x, y: p.y }, def, timeSec, false, true, p.valid);
        }
      }
    }

    for (let i = uiState.floaters.length - 1; i >= 0; i--) {
      const fl = uiState.floaters[i];
      const age = (performance.now() - fl.createdAt) / 1000;
      if (age > 1.35) {
        uiState.floaters.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 1.35);
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 4;
      ctx.strokeText(fl.text, fl.wx, fl.wy - age * 36);
      ctx.fillStyle = fl.color || '#ffd166';
      ctx.fillText(fl.text, fl.wx, fl.wy - age * 36);
      ctx.restore();
    }

    ctx.restore();
  }

  return { TILE_W, TILE_H, gridToWorld, worldToGrid, render };
})();
