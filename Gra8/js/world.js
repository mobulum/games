// Gra8 - Strefa Zero 3D: Taktyczna wyspa militarna 3D, teren, POI, kolizje i modele postaci
window.BR = window.BR || {};

window.BR.World = (function () {
  const CFG = window.BR.CONFIG;
  let scene = null;
  let worldGroup = null;
  let terrainMesh = null;
  let oceanMesh = null;
  let colliders = [];
  let walkableSurfaces = [];
  let harvestables = [];
  let solidMeshes = [];
  let chestSpawns = [];
  let particles = [];
  let fireworkTimer = 1.5;
  let seed = 1337;

  function mulberry32(a) {
    return function () {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getTerrainHeight(x, z) {
    const dist = Math.hypot(x, z);
    let h =
      Math.sin(x * 0.022) * Math.cos(z * 0.021) * 5.2 +
      Math.sin((x + z) * 0.045) * 1.9 +
      Math.cos((x - z) * 0.032) * 1.4 +
      3.4;

    const dRadar = Math.hypot(x - 88, z - 88);
    if (dRadar < 45) {
      const f = Math.max(0, 1 - dRadar / 45);
      h = h * (1 - f * 0.7) + 10.5 * (f * 0.7);
    }

    for (let i = 0; i < CFG.POIS.length; i++) {
      const p = CFG.POIS[i];
      if (p.id === 'radar') continue;
      const dp = Math.hypot(x - p.x, z - p.z);
      if (dp < p.radius) {
        const target = p.id === 'most' ? 2.2 : 3.2;
        const blend = Math.pow(1 - dp / p.radius, 1.5);
        h = h * (1 - blend * 0.82) + target * (blend * 0.82);
      }
    }

    const riverCenter = Math.sin(z * 0.017) * 32;
    const distRiver = Math.abs(x - riverCenter);
    if (distRiver < 13 && dist < CFG.ISLAND_RADIUS - 15) {
      const rf = 1 - distRiver / 13;
      h -= rf * rf * 4.4;
    }

    if (dist > CFG.ISLAND_RADIUS - 42) {
      const edge = (dist - (CFG.ISLAND_RADIUS - 42)) / 48;
      h -= edge * edge * 10.5;
    }
    return Math.max(-4.5, h);
  }

  function isInWater(x, z) {
    return getTerrainHeight(x, z) < CFG.WATER_LEVEL + 0.35;
  }

  function addBox(parent, w, h, d, x, y, z, color, opts = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (opts.rotY) mesh.rotation.y = opts.rotY;
    mesh.castShadow = !!opts.shadow;
    mesh.receiveShadow = true;
    parent.add(mesh);

    if (opts.solid !== false) {
      solidMeshes.push(mesh);
      if (!opts.rotY) {
        colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2, mesh });
      } else {
        const r = Math.hypot(w, d) * 0.45;
        colliders.push({ minX: x - r, maxX: x + r, minY: y - h / 2, maxY: y + h / 2, minZ: z - r, maxZ: z + r, mesh });
      }
    }
    if (opts.walkableTop) {
      walkableSurfaces.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: y + h / 2 });
    }
    return mesh;
  }

  function buildMilitaryStructure(parent, cx, cz, w, h, d, wallColor, roofColor, doorSide = 'south') {
    const baseY = getTerrainHeight(cx, cz);
    const t = 0.55;
    const doorW = 3.2;

    addBox(parent, w, 0.4, d, cx, baseY + 0.1, cz, 0x475569, { walkableTop: true, solid: false });
    walkableSurfaces.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, y: baseY + 0.3 });
    addBox(parent, w + 0.6, 0.45, d + 0.6, cx, baseY + h, cz, roofColor, { walkableTop: true, shadow: true });

    if (doorSide === 'north') {
      const seg = (w - doorW) / 2;
      addBox(parent, seg, h, t, cx - (doorW + seg) / 2, baseY + h / 2, cz - d / 2, wallColor, { shadow: true });
      addBox(parent, seg, h, t, cx + (doorW + seg) / 2, baseY + h / 2, cz - d / 2, wallColor, { shadow: true });
    } else {
      addBox(parent, w, h, t, cx, baseY + h / 2, cz - d / 2, wallColor, { shadow: true });
    }
    if (doorSide === 'south') {
      const seg = (w - doorW) / 2;
      addBox(parent, seg, h, t, cx - (doorW + seg) / 2, baseY + h / 2, cz + d / 2, wallColor, { shadow: true });
      addBox(parent, seg, h, t, cx + (doorW + seg) / 2, baseY + h / 2, cz + d / 2, wallColor, { shadow: true });
    } else {
      addBox(parent, w, h, t, cx, baseY + h / 2, cz + d / 2, wallColor, { shadow: true });
    }
    if (doorSide === 'west') {
      const seg = (d - doorW) / 2;
      addBox(parent, t, h, seg, cx - w / 2, baseY + h / 2, cz - (doorW + seg) / 2, wallColor, { shadow: true });
      addBox(parent, t, h, seg, cx - w / 2, baseY + h / 2, cz + (doorW + seg) / 2, wallColor, { shadow: true });
    } else {
      addBox(parent, t, h, d, cx - w / 2, baseY + h / 2, cz, wallColor, { shadow: true });
    }
    if (doorSide === 'east') {
      const seg = (d - doorW) / 2;
      addBox(parent, t, h, seg, cx + w / 2, baseY + h / 2, cz - (doorW + seg) / 2, wallColor, { shadow: true });
      addBox(parent, t, h, seg, cx + w / 2, baseY + h / 2, cz + (doorW + seg) / 2, wallColor, { shadow: true });
    } else {
      addBox(parent, t, h, d, cx + w / 2, baseY + h / 2, cz, wallColor, { shadow: true });
    }
    chestSpawns.push({ x: cx, y: baseY + 0.35, z: cz });
  }

  function buildBridge(parent, zPos) {
    const rx = Math.sin(zPos * 0.017) * 32;
    const y = 2.0;
    addBox(parent, 28, 0.55, 7, rx, y, zPos, 0x78553a, { walkableTop: true, solid: false });
    walkableSurfaces.push({ minX: rx - 14.5, maxX: rx + 14.5, minZ: zPos - 3.6, maxZ: zPos + 3.6, y: y + 0.28 });
    addBox(parent, 28, 1.0, 0.35, rx, y + 0.7, zPos - 3.3, 0x5c4028);
    addBox(parent, 28, 1.0, 0.35, rx, y + 0.7, zPos + 3.3, 0x5c4028);
  }

  function buildPOIs(parent) {
    buildMilitaryStructure(parent, -92, -88, 14, 5.2, 18, 0x4b5563, 0x374151, 'east');
    buildMilitaryStructure(parent, -72, -74, 12, 4.4, 12, 0x57534e, 0x44403c, 'south');
    const twY = getTerrainHeight(-84, -64);
    addBox(parent, 4.8, 7.5, 4.8, -84, twY + 3.75, -64, 0x52525b, { walkableTop: true, shadow: true });
    addBox(parent, 5.6, 1.1, 0.4, -84, twY + 8.0, -61.5, 0x3f3f46);
    chestSpawns.push({ x: -84, y: twY + 7.55, z: -64 });

    buildMilitaryStructure(parent, 92, -74, 16, 5.0, 12, 0x64748b, 0x334155, 'south');
    buildMilitaryStructure(parent, 102, -52, 13, 4.5, 11, 0x475569, 0x1e293b, 'west');
    const c1Y = getTerrainHeight(82, -56);
    addBox(parent, 8, 3.2, 3.4, 82, c1Y + 1.6, -56, 0xb91c1c, { walkableTop: true, shadow: true });
    const c2Y = getTerrainHeight(82, -48);
    addBox(parent, 8, 3.2, 3.4, 82, c2Y + 1.6, -48, 0x1d4ed8, { walkableTop: true, shadow: true });
    chestSpawns.push({ x: 82, y: c1Y + 3.25, z: -56 });

    buildMilitaryStructure(parent, -85, 82, 10, 4.2, 10, 0x854d0e, 0x422006, 'east');
    buildMilitaryStructure(parent, -65, 92, 11, 4.2, 10, 0x78350f, 0x451a03, 'north');
    buildMilitaryStructure(parent, -72, 70, 9, 4.0, 9, 0x713f12, 0x3f2305, 'south');

    buildMilitaryStructure(parent, 86, 92, 14, 4.8, 12, 0x64748b, 0x1e293b, 'north');
    const rY = getTerrainHeight(94, 78);
    addBox(parent, 3.5, 9, 3.5, 94, rY + 4.5, 78, 0x475569, { shadow: true });
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 0.8, 2.2, 10), new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }));
    dish.position.set(94, rY + 10.2, 78);
    dish.rotation.z = 0.45;
    parent.add(dish);
    chestSpawns.push({ x: 94, y: rY + 0.35, z: 73 });

    buildBridge(parent, 2);
    buildBridge(parent, -95);
    buildBridge(parent, 98);
    const mY = getTerrainHeight(16, 12);
    addBox(parent, 7, 3.5, 0.8, 16, mY + 1.75, 12, 0x6b7280, { shadow: true });
    addBox(parent, 0.8, 3.5, 7, 19.5, mY + 1.75, 15.5, 0x6b7280, { shadow: true });
    chestSpawns.push({ x: 16, y: mY + 0.35, z: 15 });
    const m2Y = getTerrainHeight(-14, -10);
    addBox(parent, 6.5, 3.2, 0.8, -14, m2Y + 1.6, -10, 0x6b7280, { shadow: true });
    chestSpawns.push({ x: -14, y: m2Y + 0.35, z: -7 });
  }

  function createTree(x, y, z, rand) {
    const group = new THREE.Group();
    const scale = 0.85 + rand() * 0.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * scale, 0.55 * scale, 4.2 * scale, 6), new THREE.MeshLambertMaterial({ color: 0x5c3d28 }));
    trunk.position.y = 2.1 * scale;
    trunk.castShadow = true;
    group.add(trunk);
    const leavesMat = new THREE.MeshLambertMaterial({ color: rand() > 0.5 ? 0x1e5631 : 0x2d6a4f });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.7 * scale, 4.8 * scale, 7), leavesMat);
    c1.position.y = 5.2 * scale;
    c1.castShadow = true;
    group.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(2.0 * scale, 3.8 * scale, 7), leavesMat);
    c2.position.y = 7.6 * scale;
    group.add(c2);
    group.position.set(x, y, z);
    return { group, radius: 1.15 * scale, hp: 140 };
  }

  function createRock(x, y, z, rand) {
    const scale = 0.9 + rand() * 0.9;
    const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 * scale, 0), new THREE.MeshLambertMaterial({ color: 0x6c757d }));
    mesh.scale.set(1.1, 0.78, 1.0);
    mesh.position.set(x, y + 0.95 * scale, z);
    mesh.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { group: mesh, radius: 1.75 * scale, hp: 180 };
  }

  function createMetalProp(x, y, z, rand) {
    const group = new THREE.Group();
    if (rand() > 0.4) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 2.3), new THREE.MeshLambertMaterial({ color: 0x3b526b }));
      box.position.y = 0.85;
      box.castShadow = true;
      group.add(box);
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 2.4), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
      band.position.y = 0.9;
      group.add(band);
    } else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.0, 8), new THREE.MeshLambertMaterial({ color: 0x475569 }));
      barrel.position.y = 1.0;
      barrel.castShadow = true;
      group.add(barrel);
    }
    group.position.set(x, y, z);
    group.rotation.y = rand() * Math.PI;
    return { group, radius: 1.45, hp: 170 };
  }

  function isInsideAnyPOI(x, z, pad = 18) {
    for (let i = 0; i < CFG.POIS.length; i++) {
      const p = CFG.POIS[i];
      if (Math.hypot(x - p.x, z - p.z) < p.radius - pad) return true;
    }
    return false;
  }

  function spawnHarvestables(parent, rand) {
    let idCounter = 1;
    for (let i = 0; i < 115; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 16 + Math.sqrt(rand()) * (CFG.ISLAND_RADIUS - 34);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = getTerrainHeight(x, z);
      if (y < CFG.WATER_LEVEL + 1.0 || isInsideAnyPOI(x, z, 12)) continue;
      const t = createTree(x, y, z, rand);
      parent.add(t.group);
      const item = { id: 'h_' + (idCounter++), type: 'wood', hp: t.hp, maxHp: t.hp, x, y, z, radius: t.radius, mesh: t.group, alive: true, shakeT: 0 };
      t.group.traverse(c => { if (c.isMesh) c.userData.harvestable = item; });
      harvestables.push(item);
      solidMeshes.push(t.group);
    }
    for (let i = 0; i < 50; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 18 + Math.sqrt(rand()) * (CFG.ISLAND_RADIUS - 36);
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = getTerrainHeight(x, z);
      if (y < CFG.WATER_LEVEL + 0.8 || isInsideAnyPOI(x, z, 15)) continue;
      const r = createRock(x, y, z, rand);
      parent.add(r.group);
      const item = { id: 'h_' + (idCounter++), type: 'stone', hp: r.hp, maxHp: r.hp, x, y, z, radius: r.radius, mesh: r.group, alive: true, shakeT: 0 };
      r.group.userData.harvestable = item;
      harvestables.push(item);
      solidMeshes.push(r.group);
    }
    for (let i = 0; i < 45; i++) {
      let x, z;
      if (i < 25) {
        const poi = CFG.POIS[i % CFG.POIS.length];
        x = poi.x + (rand() - 0.5) * 44;
        z = poi.z + (rand() - 0.5) * 44;
      } else {
        const ang = rand() * Math.PI * 2;
        const dist = 20 + Math.sqrt(rand()) * (CFG.ISLAND_RADIUS - 42);
        x = Math.cos(ang) * dist;
        z = Math.sin(ang) * dist;
      }
      const y = getTerrainHeight(x, z);
      if (y < CFG.WATER_LEVEL + 1.0) continue;
      const m = createMetalProp(x, y, z, rand);
      parent.add(m.group);
      const item = { id: 'h_' + (idCounter++), type: 'metal', hp: m.hp, maxHp: m.hp, x, y, z, radius: m.radius, mesh: m.group, alive: true, shakeT: 0 };
      m.group.traverse(c => { if (c.isMesh) c.userData.harvestable = item; });
      harvestables.push(item);
      solidMeshes.push(m.group);
    }
  }

  function buildTerrain(parent) {
    const segs = 96;
    const geo = new THREE.PlaneGeometry(CFG.MAP_SIZE, CFG.MAP_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const cSand = new THREE.Color(0xcab585);
    const cGrass = new THREE.Color(0x4a7c44);
    const cDarkGrass = new THREE.Color(0x365e33);
    const cRock = new THREE.Color(0x6e737b);
    const cMud = new THREE.Color(0x52634f);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getTerrainHeight(x, z);
      pos.setY(i, h);
      let col;
      if (h < CFG.WATER_LEVEL + 0.9) col = cSand;
      else if (h < 2.2) col = cMud;
      else if (h > 8.2) col = cRock;
      else col = ((Math.sin(x * 0.08) + Math.cos(z * 0.08)) > 0) ? cGrass : cDarkGrass;
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    terrainMesh.receiveShadow = true;
    parent.add(terrainMesh);
    solidMeshes.push(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(CFG.MAP_SIZE * 2.2, CFG.MAP_SIZE * 2.2);
    waterGeo.rotateX(-Math.PI / 2);
    oceanMesh = new THREE.Mesh(waterGeo, new THREE.MeshLambertMaterial({ color: 0x0e6ba8, transparent: true, opacity: 0.84 }));
    oceanMesh.position.y = CFG.WATER_LEVEL;
    parent.add(oceanMesh);

    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.75 });
    for (let i = 0; i < 18; i++) {
      const cg = new THREE.Group();
      const ang = (i / 18) * Math.PI * 2;
      const dist = 60 + (i % 4) * 55;
      for (let k = 0; k < 3; k++) {
        const puff = new THREE.Mesh(new THREE.BoxGeometry(14 + k * 4, 4.5, 10 + (k % 2) * 4), cloudMat);
        puff.position.set((k - 1) * 7, (k % 2) * 1.6, (k - 1) * 2);
        cg.add(puff);
      }
      cg.position.set(Math.cos(ang) * dist, 96 + (i % 3) * 10, Math.sin(ang) * dist);
      parent.add(cg);
    }
  }

  function createCharacterMesh(opDef, camoDef) {
    const c = (opDef && opDef.colors) || CFG.OPERATORS[0].colors;
    const style = (opDef && opDef.style) || 'helmet';
    const root = new THREE.Group();

    const armorMat = new THREE.MeshLambertMaterial({ color: c.armor });
    const pantsMat = new THREE.MeshLambertMaterial({ color: c.pants });
    const helmetMat = new THREE.MeshLambertMaterial({ color: c.helmet });
    const visorMat = new THREE.MeshBasicMaterial({ color: c.visor });
    const accentMat = new THREE.MeshLambertMaterial({ color: c.accent });
    const skinMat = new THREE.MeshLambertMaterial({ color: c.skin });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.34), pantsMat);
    leftLeg.position.set(-0.2, 0.41, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.34), pantsMat);
    rightLeg.position.set(0.2, 0.41, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);

    const torsoW = (style === 'heavy' || style === 'juggernaut') ? 0.94 : 0.78;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.84, 0.46), armorMat);
    torso.position.set(0, 1.24, 0);
    torso.castShadow = true;
    root.add(torso);

    if (style === 'juggernaut') {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.50), accentMat);
      pL.position.set(-(torsoW / 2 + 0.14), 1.60, 0);
      root.add(pL);
      const pR = pL.clone();
      pR.position.x = torsoW / 2 + 0.14;
      root.add(pR);
    }

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(torsoW * 0.72, 0.32, 0.50), accentMat);
    chestPlate.position.set(0, 1.32, 0.02);
    root.add(chestPlate);

    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.28), pantsMat);
    pack.position.set(0, 1.26, -0.34);
    root.add(pack);

    const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.74, 0.28), armorMat);
    leftArm.position.set(-(torsoW / 2 + 0.14), 1.24, 0.05);
    root.add(leftArm);

    const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.74, 0.28), armorMat);
    rightArm.position.set(torsoW / 2 + 0.14, 1.24, 0.12);
    root.add(rightArm);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
    head.position.set(0, 1.92, 0);
    head.castShadow = true;
    head.userData.isHead = true;
    root.add(head);

    const helmet = new THREE.Mesh(new THREE.BoxGeometry(style === 'hood' ? 0.58 : 0.54, 0.34, style === 'hood' ? 0.58 : 0.54), helmetMat);
    helmet.position.set(0, 2.08, -0.02);
    helmet.userData.isHead = true;
    root.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.08), visorMat);
    visor.position.set(0, 1.94, 0.24);
    visor.userData.isHead = true;
    root.add(visor);

    if (style === 'exo') {
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.56), accentMat);
      crest.position.set(0, 2.28, 0);
      root.add(crest);
    } else if (style === 'cyber') {
      const antL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.06), visorMat);
      antL.position.set(-0.24, 2.34, -0.05);
      root.add(antL);
      const antR = antL.clone();
      antR.position.x = 0.24;
      root.add(antR);
    }

    const bodyCol = camoDef ? camoDef.bodyHex : 0x262932;
    const accCol = camoDef ? camoDef.accentHex : 0x475569;
    const gunGroup = new THREE.Group();
    const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.92), new THREE.MeshLambertMaterial({ color: bodyCol }));
    gunBody.position.set(0, 0, 0.35);
    gunGroup.add(gunBody);
    const gunAccent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.42), new THREE.MeshLambertMaterial({ color: accCol }));
    gunAccent.position.set(0, 0.04, 0.25);
    gunGroup.add(gunAccent);
    gunGroup.position.set(0.44, 1.24, 0.28);
    root.add(gunGroup);

    const paraGroup = new THREE.Group();
    paraGroup.visible = false;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 2.1), new THREE.MeshLambertMaterial({ color: 0x4d7c0f }));
    canopy.position.set(0, 4.4, 0);
    paraGroup.add(canopy);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 2.15), new THREE.MeshLambertMaterial({ color: 0xd9f99d }));
    stripe.position.set(0, 4.42, 0);
    paraGroup.add(stripe);
    const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    [[-1.4, -0.5], [1.4, -0.5], [-1.4, 0.5], [1.4, 0.5]].forEach(([cx, cz]) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 4), cordMat);
      cord.position.set(cx * 0.55, 3.1, cz * 0.45);
      cord.rotation.z = cx > 0 ? 0.35 : -0.35;
      paraGroup.add(cord);
    });
    root.add(paraGroup);

    return { root, leftLeg, rightLeg, leftArm, rightArm, torso, head, gunGroup, gunBody, gunAccent, paraGroup, paraCanopy: canopy, paraStripe: stripe };
  }

  function spawnParticles(pos, color, count = 8, speed = 7) {
    if (!scene) return;
    const mat = new THREE.MeshBasicMaterial({ color });
    const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      scene.add(m);
      particles.push({ mesh: m, vx: (Math.random() - 0.5) * speed * 2, vy: Math.random() * speed + 2, vz: (Math.random() - 0.5) * speed * 2, life: 0.45 + Math.random() * 0.35 });
    }
  }

  return {
    init(threeScene, mapSeed = 1337) {
      scene = threeScene;
      seed = mapSeed;
      this.clear();
      worldGroup = new THREE.Group();
      scene.add(worldGroup);
      const rand = mulberry32(seed);
      buildTerrain(worldGroup);
      buildPOIs(worldGroup);
      spawnHarvestables(worldGroup, rand);
      for (let i = 0; i < 32; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = 25 + Math.sqrt(rand()) * (CFG.ISLAND_RADIUS - 42);
        const x = Math.cos(ang) * dist;
        const z = Math.sin(ang) * dist;
        const y = getTerrainHeight(x, z);
        if (y > CFG.WATER_LEVEL + 1.0) chestSpawns.push({ x, y: y + 0.1, z });
      }
    },
    clear() {
      if (worldGroup && scene) scene.remove(worldGroup);
      particles.forEach(p => scene && scene.remove(p.mesh));
      worldGroup = null; terrainMesh = null; oceanMesh = null;
      colliders = []; walkableSurfaces = []; harvestables = []; solidMeshes = []; chestSpawns = []; particles = [];
    },
    getTerrainHeight, isInWater, createCharacterMesh, spawnParticles,
    getChestSpawns() { return chestSpawns; },
    getHarvestables() { return harvestables; },
    getSolidMeshes() { return solidMeshes; },
    getSurfaceHeight(x, z, currentFootY) {
      let bestY = getTerrainHeight(x, z);
      for (let i = 0; i < walkableSurfaces.length; i++) {
        const s = walkableSurfaces[i];
        if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
          if (s.y <= currentFootY + 1.3 && s.y > bestY) bestY = s.y;
        }
      }
      if (window.BR.Building) {
        const bY = window.BR.Building.getSupportHeight(x, z, currentFootY);
        if (bY > bestY) bestY = bY;
      }
      return bestY;
    },
    resolveHorizontalCollision(x, y, z, radius = 0.55) {
      let nx = x, nz = z;
      const footY = y + 0.35, headY = y + 1.85;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (headY < c.minY || footY > c.maxY - 0.15) continue;
        const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
        const dx = nx - closestX, dz = nz - closestZ;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          if (dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            nx += (dx / d) * (radius - d);
            nz += (dz / d) * (radius - d);
          } else {
            const ox = Math.min(Math.abs(nx - c.minX), Math.abs(c.maxX - nx));
            const oz = Math.min(Math.abs(nz - c.minZ), Math.abs(c.maxZ - nz));
            if (ox < oz) nx = (nx < (c.minX + c.maxX) / 2) ? c.minX - radius : c.maxX + radius;
            else nz = (nz < (c.minZ + c.maxZ) / 2) ? c.minZ - radius : c.maxZ + radius;
          }
        }
      }
      for (let i = 0; i < harvestables.length; i++) {
        const h = harvestables[i];
        if (!h.alive || footY > h.y + 3.2) continue;
        const dx = nx - h.x, dz = nz - h.z;
        const minD = radius + h.radius * 0.72;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.00001) {
          const d = Math.sqrt(dSq);
          nx += (dx / d) * (minD - d);
          nz += (dz / d) * (minD - d);
        }
      }
      if (window.BR.Building) {
        const res = window.BR.Building.resolveCollision(nx, y, nz, radius);
        nx = res.x; nz = res.z;
      }
      const lim = CFG.HALF_MAP - 6;
      return { x: Math.max(-lim, Math.min(lim, nx)), z: Math.max(-lim, Math.min(lim, nz)) };
    },
    damageHarvestable(item, dmg, harvestMult = 1.0) {
      if (!item || !item.alive) return null;
      item.hp -= dmg;
      item.shakeT = 0.22;
      const matCfg = CFG.MATERIALS[item.type] || CFG.MATERIALS.wood;
      spawnParticles(new THREE.Vector3(item.x, item.y + 1.5, item.z), matCfg.color, 6, 6);
      const gain = Math.round((item.hp <= 0 ? 22 : 10) * harvestMult);
      if (item.hp <= 0) {
        item.alive = false;
        if (worldGroup) worldGroup.remove(item.mesh);
        const idx = solidMeshes.indexOf(item.mesh);
        if (idx >= 0) solidMeshes.splice(idx, 1);
        spawnParticles(new THREE.Vector3(item.x, item.y + 1.8, item.z), matCfg.color, 14, 9);
      }
      return { type: item.type, amount: gain, destroyed: !item.alive };
    },
    update(dt) {
      for (let i = 0; i < harvestables.length; i++) {
        const h = harvestables[i];
        if (h.alive && h.shakeT > 0) {
          h.shakeT = Math.max(0, h.shakeT - dt);
          const s = 1 + Math.sin(h.shakeT * 42) * 0.08 * (h.shakeT / 0.22);
          h.mesh.scale.set(s, 1 / Math.sqrt(s), s);
        }
      }
      // Fajerwerki 3D na niebie podczas aktywnego Eventu Nowego Roku (31.12 - 31.01)
      if (window.BR.Progression && window.BR.Progression.getNewYearEventStatus().isLive) {
        fireworkTimer -= dt;
        if (fireworkTimer <= 0) {
          fireworkTimer = 2.4 + Math.random() * 2.8;
          const ang = Math.random() * Math.PI * 2;
          const dist = 35 + Math.random() * 125;
          const fwPos = new THREE.Vector3(Math.cos(ang) * dist, 52 + Math.random() * 28, Math.sin(ang) * dist);
          const fwColors = [0xfacc15, 0xf43f5e, 0x38bdf8, 0xc084fc, 0x4ade80];
          const c1 = fwColors[Math.floor(Math.random() * fwColors.length)];
          const c2 = fwColors[Math.floor(Math.random() * fwColors.length)];
          spawnParticles(fwPos, c1, 12, 16);
          spawnParticles(fwPos, c2, 10, 11);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { if (scene) scene.remove(p.mesh); particles.splice(i, 1); continue; }
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += 5 * dt;
        p.mesh.rotation.y += 4 * dt;
        p.mesh.scale.setScalar(Math.max(0.1, p.life * 1.4));
      }
    }
  };
})();
