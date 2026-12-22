/* The MARKCZAJ data freight: a small WebGL train running on the railway in the photo.
   All positions are real metres, seen through a camera matched to the photograph. */
const Train = (() => {
    const CARS = 26;                // hopper cars behind the locomotive
    const ARRIVE_MS = 11000;         // time to roll in and stop
    const IMG_W = 1920, IMG_H = 1280;
    const CROP = { x: 700, y: 480, w: 1120, h: 800 };   // part of the photo the train can appear in
    const CAM = { f: 2000, pitch: 0.082, h: 18.13 };
    const cp = Math.cos(CAM.pitch), sp = Math.sin(CAM.pitch);

    /* Centre line of the track, traced from the photo (pixels), near to far */
    const TRACK = [[764.5,1280],[861,1230],[955,1180],[1053,1128],[1152,1074],[1250,1016],[1350,953.5],[1449,892],
        [1525,843],[1600,784.5],[1645,751],[1680,722.5],[1700,705],[1720,683],[1736.5,659],[1745,631],[1742,617],
        [1730,598.5],[1711,582],[1690,572.5],[1668,565.5]];

    const ground = ([px, py]) => {
        const x = (px - 960) / CAM.f, y = (py - 640) / CAM.f;
        const t = CAM.h / (y * cp + sp);
        return [x * t, (cp - y * sp) * t];
    };

    /* Smooth, evenly spaced path with straight run-outs at both ends */
    const path = (() => {
        const p = TRACK.map(ground), fine = [];
        for (let i = 0; i < p.length - 1; i++) {
            const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, p.length - 1)];
            for (let j = 0; j < 24; j++) {
                const t = j / 24;
                fine.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t
                    + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
            }
        }
        let pts = fine;
        for (let n = 0; n < 30; n++) pts = pts.map((q, i) => i && i < pts.length - 1
            ? [0, 1].map(k => (pts[i - 1][k] + 2 * q[k] + pts[i + 1][k]) / 4) : q);
        const s = [0];
        for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        return { pts, s, len: s[s.length - 1] };
    })();

    function at(d) {
        const { pts, s, len } = path;
        let i;
        if (d <= 0) i = 1;
        else if (d >= len) i = pts.length - 1;
        else { let lo = 1, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (s[m] < d) lo = m + 1; else hi = m; } i = lo; }
        const t = (d - s[i - 1]) / (s[i] - s[i - 1]);
        return [0, 1].map(k => pts[i - 1][k] + (pts[i][k] - pts[i - 1][k]) * t);
    }

    function project(X, Y, Z) {
        const zc = Y * cp - (Z - CAM.h) * sp, up = Y * sp + (Z - CAM.h) * cp;
        return [960 + CAM.f * X / zc, 640 - CAM.f * up / zc];
    }

    /* ── Paint: every decal lives on one 2048 x 2048 sheet ── */
    const NAVY = '#16243c', ICE = '#e9f1f6', TEAL = '#4fb3bf';
    const UV = { white: [2000, 2000, 2010, 2010], hood: [0, 0, 2048, 440], cab: [0, 450, 500, 950], nose: [520, 450, 1020, 750],
        glass: [520, 770, 1020, 950], hop0: [0, 970, 1500, 1220], hop1: [0, 1230, 1500, 1480], hop2: [0, 1490, 1500, 1740],
        bit0: [1100, 450, 1228, 578], bit1: [1240, 450, 1368, 578], grille: [1400, 450, 1900, 700] };

    function paint() {
        const c = document.createElement('canvas'); c.width = c.height = 2048;
        const g = c.getContext('2d');
        const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
        const text = (s, x, y, size, col, spacing, bold) => {
            g.font = `400 ${size}px Jost, "Helvetica Neue", Arial, sans-serif`;
            if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = col; g.lineWidth = bold; g.lineJoin = 'round';
            g.fillText(s, x + spacing / 2, y); if (bold) g.strokeText(s, x + spacing / 2, y);
        };
        rect('#fff', 1950, 1950, 98, 98);
        // long hood
        rect(NAVY, 0, 0, 2048, 440);
        g.globalAlpha = 0.35; for (let x = 60; x < 2048; x += 128) rect('#0a1220', x, 40, 3, 330); g.globalAlpha = 1;
        rect('#0b1322', 0, 0, 2048, 34);
        rect(TEAL, 0, 372, 2048, 20); rect(ICE, 0, 400, 2048, 40);
        text('MARKCZAJ', 1024, 212, 285, ICE, 34, 16);
        // cab side
        rect(NAVY, 0, 450, 500, 500);
        rect('#0a1016', 70, 505, 160, 135); rect('#0a1016', 265, 505, 160, 135);
        rect('#5d7d92', 78, 513, 144, 60); rect('#5d7d92', 273, 513, 144, 60);
        text('2009', 250, 735, 118, ICE, 8, 7);
        rect(TEAL, 0, 862, 500, 22); rect(ICE, 0, 894, 500, 56);
        // nose
        rect(NAVY, 520, 450, 500, 300);
        text('MC', 770, 575, 190, ICE, 18, 12);
        rect(TEAL, 520, 690, 500, 18); rect(ICE, 520, 716, 500, 34);
        // windshield
        rect(NAVY, 520, 770, 500, 180); rect('#0a1016', 545, 785, 195, 145); rect('#0a1016', 800, 785, 195, 145);
        rect('#6d8ea3', 552, 792, 181, 60); rect('#6d8ea3', 807, 792, 181, 60);
        // hoppers
        [['BRONZE', '#d98a4e'], ['SILVER', '#c9d8e2'], ['GOLD', '#f0c352']].forEach(([n, col], i) => {
            const y = 970 + i * 260;
            rect('#39444f', 0, y, 1500, 250);
            for (let x = 0; x < 1500; x += 125) { rect('#4b5864', x, y, 12, 250); rect('#262e37', x + 12, y, 8, 250); }
            rect('#5a6874', 0, y, 1500, 18); rect(col, 0, y + 222, 1500, 28);
            rect('#39444f', 395, y + 22, 710, 196);
            text('DATA', 750, y + 122, 205, ICE, 40, 14);
            text(n, 1290, y + 170, 54, col, 8, 3); text('MARKCZAJ', 200, y + 170, 44, ICE, 6, 2);
        });
        // bits of data
        [['0', 1100], ['1', 1240]].forEach(([t, x]) => {
            rect('#fff', x, 450, 128, 128); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 8; g.strokeRect(x, 450, 128, 128);
            text(t, x + 64, 516, 104, '#1a2430', 0, 5);
        });
        // radiator grille
        rect('#0e1828', 1400, 450, 500, 250); for (let y = 460; y < 700; y += 16) rect('#26364f', 1400, y, 500, 6);
        return c;
    }

    /* ── Mesh building. Local axes: a = forward, b = left, z = up ── */
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
    function mesh() {
        const v = [];
        const m = {
            v,
            quad(p, col, uv = UV.white, glow = 0) {      // p: corners top-left, top-right, bottom-right, bottom-left
                const e = p[1].map((x, i) => x - p[0][i]), f = p[3].map((x, i) => x - p[0][i]);
                let n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]];
                const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
                const [u0, v0, u1, v1] = uv.map(x => x / 2048), t = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
                for (const i of [0, 1, 2, 0, 2, 3]) v.push(...p[i], ...n, ...t[i], ...col, glow);
            },
            box(a0, a1, b0, b1, z0, z1, col, o = {}) {
                const c = typeof col === 'string' ? rgb(col) : col, w = [1, 1, 1], g = o.glow || 0;
                const q = (p, k) => m.quad(p, o[k] ? (o.tint || w) : c, o[k], g);
                q([[a1, b1, z1], [a0, b1, z1], [a0, b1, z0], [a1, b1, z0]], 'left');
                q([[a0, b0, z1], [a1, b0, z1], [a1, b0, z0], [a0, b0, z0]], 'right');
                q([[a1, b0, z1], [a1, b1, z1], [a1, b1, z0], [a1, b0, z0]], 'front');
                q([[a0, b1, z1], [a0, b0, z1], [a0, b0, z0], [a0, b1, z0]], 'back');
                q([[a0, b0, z1], [a0, b1, z1], [a1, b1, z1], [a1, b0, z1]], 'top');
            },
            wheel(a, b, r, col) {
                const c = rgb(col), N = 14;
                for (let i = 0; i < N; i++) {
                    const p = i / N * 6.2832, q = (i + 1) / N * 6.2832;
                    m.quad([[a, b, r], [a + r * Math.cos(q), b, r + r * Math.sin(q)], [a + r * Math.cos(p), b, r + r * Math.sin(p)], [a, b, r]], c);
                }
            }
        };
        return m;
    }

    function trucks(m, centres, axles) {
        for (const c of centres) {
            for (const x of axles) for (const s of [-1, 1]) m.wheel(c + x, s * 1.12, 0.5, '#6b6f73');
            const e = axles[axles.length - 1] + 0.55;
            for (const s of [-1, 1]) m.box(c - e, c + e, s * 1.27 - 0.09, s * 1.27 + 0.09, 0.5, 0.88, '#2b3036');
        }
    }

    function locomotive() {
        const m = mesh(), dark = '#1b2027', navy = rgb(NAVY), roof = '#22334f', w = [1, 1, 1];
        trucks(m, [-6.9, 6.9], [-1.95, 0, 1.95]);
        m.box(-3.4, 3.4, -1.35, 1.35, 0.45, 1.25, '#20262d');                       // fuel tank
        m.box(-10.7, 10.7, -1.52, 1.52, 1.25, 1.7, '#dfe8ee');                      // frame and sill
        m.box(10.5, 10.95, -1.5, 1.5, 0.35, 1.7, dark); m.box(-10.95, -10.5, -1.5, 1.5, 0.35, 1.7, dark);
        m.box(10.95, 11.6, -0.2, 0.2, 0.85, 1.15, '#3a3f45');                       // coupler
        for (const s of [-1, 1]) {                                                  // nose, cab, windshield
            const f = (p, c, uv) => m.quad(s > 0 ? p.map(([a, z]) => [a, 1.48, z]) : [p[1], p[0], p[3], p[2]].map(([a, z]) => [a, -1.48, z]), c, uv);
            f([[9.7, 3.0], [7.9, 3.25], [7.9, 1.7], [10.2, 1.7]], navy);
            f([[7.45, 4.5], [5.2, 4.5], [5.2, 1.7], [7.9, 1.7]], w, UV.cab);
        }
        const face = (a0, z0, a1, z1, c, uv) => m.quad([[a1, -1.48, z1], [a1, 1.48, z1], [a0, 1.48, z0], [a0, -1.48, z0]], c, uv);
        face(10.2, 1.7, 10.0, 2.8, w, UV.nose); face(10.0, 2.8, 9.6, 3.05, navy); face(9.6, 3.05, 7.9, 3.25, rgb(roof));
        face(7.9, 3.25, 7.4, 4.45, w, UV.glass); face(7.4, 4.45, 7.0, 4.65, navy); face(7.0, 4.65, 5.2, 4.65, rgb(roof));
        m.box(-7.4, 5.2, -1.08, 1.08, 1.7, 4.4, NAVY, { left: UV.hood, right: UV.hood });   // long hood
        m.box(-10.3, -7.4, -1.08, 1.08, 1.7, 3.6, NAVY);
        m.box(-10.2, -6.6, -1.58, 1.58, 3.65, 4.68, NAVY, { left: UV.grille, right: UV.grille }); // flared radiator
        for (const s of [-1, 1]) m.quad(s > 0
            ? [[-6.6, 1.58, 3.65], [-10.2, 1.58, 3.65], [-10.2, 1.08, 3.25], [-6.6, 1.08, 3.25]]
            : [[-10.2, -1.58, 3.65], [-6.6, -1.58, 3.65], [-6.6, -1.08, 3.25], [-10.2, -1.08, 3.25]], rgb('#0e1828'));
        m.box(-0.6, 0.9, -0.4, 0.4, 4.4, 4.75, '#30363d');                          // exhaust stack
        m.box(2.2, 4.4, -0.85, 0.85, 4.4, 4.58, '#33445c'); m.box(-5, -3, -0.8, 0.8, 4.4, 4.55, '#33445c');
        for (const s of [-1, 1]) {                                                  // handrails
            m.box(-10.2, 5.1, s * 1.49 - 0.025, s * 1.49 + 0.025, 2.72, 2.78, ICE);
            for (let a = -10.2; a < 5.2; a += 1.7) m.box(a - 0.025, a + 0.025, s * 1.49 - 0.025, s * 1.49 + 0.025, 1.7, 2.75, ICE);
            m.box(10.96, 11.0, s * 1.05 - 0.17, s * 1.05 + 0.17, 1.72, 2.0, [1.4, 1.35, 1.15], { glow: 1 });  // ditch lights
        }
        m.box(7.1, 7.5, -0.34, 0.34, 4.46, 4.7, [1.5, 1.45, 1.25], { glow: 1 });     // headlight
        return m.v;
    }

    function hopper(kind) {
        const m = mesh(), uv = UV['hop' + kind];
        const tint = [[1.0, 0.56, 0.27], [0.8, 0.92, 1.0], [1.0, 0.79, 0.28]][kind];
        let seed = 7 + kind * 31;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        trucks(m, [-5.4, 5.4], [-0.9, 0.9]);
        m.box(-7.3, 7.3, -0.5, 0.5, 0.95, 1.35, '#20262d');
        for (const c of [-2.7, 0, 2.7]) m.box(c - 0.9, c + 0.9, -1.1, 1.1, 0.6, 1.4, '#2a323a');
        m.box(-7.1, 7.1, -1.55, 1.55, 1.35, 3.85, '#39444f', { left: uv, right: uv });
        m.box(-7.7, 7.7, -0.15, 0.15, 0.85, 1.1, '#3a3f45');
        for (let i = 0; i < 230; i++) {                                             // a full, heaped load of bits
            const a = (rnd() * 2 - 1) * 6.75, b = (rnd() * 2 - 1) * 1.32, r = 0.2 + rnd() * 0.14;
            const heap = 0.95 * (1 - (b / 1.5) ** 2) * Math.min(1, (7.2 - Math.abs(a)) / 1.6);
            const z = 3.72 + heap * (0.75 + rnd() * 0.35), k = 0.62 + rnd() * 0.55, f = rnd() < 0.5 ? UV.bit0 : UV.bit1;
            m.box(a - r, a + r, b - r, b + r, z - r, z + r, tint.map(x => x * k),
                { left: f, front: f, top: f, tint: tint.map(x => x * k), glow: 0.6 });
        }
        return m.v;
    }

    function shadow() {
        const m = mesh();
        m.quad([[7.9, -2.3, 0.03], [7.9, 1.9, 0.03], [-7.9, 1.9, 0.03], [-7.9, -2.3, 0.03]], [0.02, 0.03, 0.04], UV.white, 1);
        return m.v;
    }

    /* ── WebGL ── */
    let gl, loc, cv, fg, photo, host, tex, parts, box, begun = null;

    function compile() {
        const vs = `attribute vec3 p,n;attribute vec2 t;attribute vec4 c;uniform vec4 pose;uniform vec4 crop;
            varying vec2 vt;varying vec4 vc;varying float vl;
            void main(){
                vec2 F=pose.zw,L=vec2(-F.y,F.x);
                vec3 w=vec3(pose.xy+F*p.x+L*p.y,p.z+.25), k=vec3(F*n.x+L*n.y,n.z);
                float z=w.y*${cp}-(w.z-${CAM.h.toFixed(3)})*${sp}, u=w.y*${sp}+(w.z-${CAM.h.toFixed(3)})*${cp};
                float ix=(960.-crop.x)*z+${CAM.f.toFixed(1)}*w.x, iy=(640.-crop.y)*z-${CAM.f.toFixed(1)}*u;
                gl_Position=vec4(2.*ix/crop.z-z, z-2.*iy/crop.w, z*(620./600.)-2.*20.*620./600., z);
                vt=t;vc=c;vl=.42+.75*max(dot(k,normalize(vec3(.62,-.42,.66))),0.);
            }`;
        const fs = `precision mediump float;uniform sampler2D s;uniform float a;varying vec2 vt;varying vec4 vc;varying float vl;
            void main(){vec3 x=texture2D(s,vt).rgb*vc.rgb*mix(vl,1.,vc.a);
                x=.88*mix(vec3(dot(x,vec3(.21,.72,.07))),x,.9);gl_FragColor=vec4(x*a,a);}`;
        const pr = gl.createProgram();
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
            const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
            gl.attachShader(pr, sh);
        }
        gl.linkProgram(pr); gl.useProgram(pr);
        loc = { pose: gl.getUniformLocation(pr, 'pose'), crop: gl.getUniformLocation(pr, 'crop'), a: gl.getUniformLocation(pr, 'a') };
        ['p', 'n', 't', 'c'].forEach(k => { loc[k] = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(loc[k]); });
    }

    const upload = data => {
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        return { b, n: data.length / 12 };
    };

    function repaint() {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, paint());
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const an = gl.getExtension('EXT_texture_filter_anisotropic');
        if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }

    function draw(part, d, half, alpha) {
        const f = at(d - half), r = at(d + half), l = Math.hypot(f[0] - r[0], f[1] - r[1]);
        gl.uniform4f(loc.pose, (f[0] + r[0]) / 2, (f[1] + r[1]) / 2, (f[0] - r[0]) / l, (f[1] - r[1]) / l);
        gl.uniform1f(loc.a, alpha);
        gl.bindBuffer(gl.ARRAY_BUFFER, part.b);
        let o = 0;
        for (const [k, n] of [['p', 3], ['n', 3], ['t', 2], ['c', 4]]) { gl.vertexAttribPointer(loc[k], n, gl.FLOAT, false, 48, o); o += n * 4; }
        gl.drawArrays(gl.TRIANGLES, 0, part.n);
    }

    /* front = distance along the track, from the viewer, of the locomotive's nose */
    function render(front) {
        gl.viewport(0, 0, cv.width, cv.height);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4f(loc.crop, CROP.x, CROP.y, CROP.w, CROP.h);
        const list = [[parts.loco, front + 11.3, 6.9]];
        for (let i = 0; i < CARS; i++) list.push([parts.hop[i % 3], front + 30.6 + i * 15.5, 5.4]);
        const seen = list.filter(x => x[1] < path.len + 40);
        gl.depthMask(false);
        for (const [, d, h] of seen) draw(parts.shade, d, h, 0.55);
        gl.depthMask(true);
        for (const [p, d, h] of seen) draw(p, d, h, 1);
        // The far end of the line runs behind trees
        const q = cv.width / CROP.w, hide = Math.round((1657 - CROP.x) * q), low = Math.round((640 - CROP.y) * q);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - low, hide, low);
        gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
        overlay(front, q);
    }

    /* Branches in the photo that hang in front of the track, plus the glow of the lamps */
    const BRANCHES = [
        [[1450, 812], [1473, 857], [1491, 882]], [[1480, 787], [1497, 823], [1508, 860], [1521, 882]],
        [[1562, 738], [1570, 757], [1587, 790], [1600, 823], [1613, 863], [1622, 900]],
        [[1613, 863], [1640, 823], [1657, 793], [1668, 772], [1672, 748]], [[1616, 850], [1621, 815], [1634, 785]]
    ];

    function overlay(front, q) {
        const g = fg.getContext('2d');
        g.setTransform(q, 0, 0, q, -CROP.x * q, -CROP.y * q);
        g.clearRect(CROP.x, CROP.y, CROP.w, CROP.h);
        g.drawImage(cv, CROP.x, CROP.y, CROP.w, CROP.h);
        const f = at(front + 4.4), r = at(front + 18.2), l = Math.hypot(f[0] - r[0], f[1] - r[1]);
        const F = [(f[0] - r[0]) / l, (f[1] - r[1]) / l], c = [(f[0] + r[0]) / 2, (f[1] + r[1]) / 2];
        g.globalCompositeOperation = 'lighter';
        for (const [a, b, z, size] of [[7.6, 0, 4.85, 4.2], [11, 1.05, 2.1, 2], [11, -1.05, 2.1, 2]]) {
            const X = c[0] + F[0] * a - F[1] * b, Y = c[1] + F[1] * a + F[0] * b, [x, y] = project(X, Y, z);
            if (x < 1660 && y < 640) continue;
            const R = size * CAM.f / Y, w = g.createRadialGradient(x, y, 0, x, y, R);
            w.addColorStop(0, 'rgba(255,244,214,.95)'); w.addColorStop(0.08, 'rgba(255,238,200,.5)');
            w.addColorStop(0.35, 'rgba(255,226,170,.13)'); w.addColorStop(1, 'rgba(255,220,160,0)');
            g.fillStyle = w; g.fillRect(x - R, y - R, 2 * R, 2 * R);
        }
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = '#141714'; g.lineCap = g.lineJoin = 'round';
        for (const b of BRANCHES) for (let i = 1; i < b.length; i++) {
            g.lineWidth = 1.6 + (b[i][1] - 740) / 60;
            g.beginPath(); g.moveTo(...b[i - 1]); g.lineTo(...b[i]); g.stroke();
        }
    }

    /* Stop with the locomotive fully in view, whatever the window shape */
    function parkAt() {
        const bottom = Math.min(1165, (box.H - box.y) / box.k - 26), left = Math.max(860, -box.x / box.k + 34);
        let d = 0;
        for (; d < path.len; d += 0.5) {
            const [X, Y] = at(d), [x, y] = project(X, Y, 0);
            if (y < bottom && x > left) break;
        }
        return d;
    }

    function layout() {
        const { width: W, height: H } = host.getBoundingClientRect();
        if (!W || !H) return;
        const k = Math.max(W / IMG_W, H / IMG_H), px = W < H ? 0.68 : 0.5;
        box = { k, H, x: (W - IMG_W * k) * px, y: (H - IMG_H * k) * 0.45 };
        // Photo and train are placed from the same numbers, so they can never drift apart
        const place = (el, x, y, w, h) => {
            el.style.cssText = `right:auto;bottom:auto;left:${box.x + x * k}px;top:${box.y + y * k}px;width:${w * k}px;height:${h * k}px`;
        };
        place(photo, 0, 0, IMG_W, IMG_H);
        photo.style.backgroundSize = '100% 100%';
        place(fg, CROP.x, CROP.y, CROP.w, CROP.h);
        const q = Math.min(k * Math.min(devicePixelRatio || 1, 2), 2), w = Math.round(CROP.w * q), h = Math.round(CROP.h * q);
        if (fg.width !== w || fg.height !== h) { cv.width = fg.width = w; cv.height = fg.height = h; }
        if (begun !== null && performance.now() - begun > ARRIVE_MS) render(parkAt());
    }

    function frame(now) {
        const t = Math.max(0, Math.min((now - begun) / ARRIVE_MS, 1)), park = parkAt();
        render(park + (path.len + 6 - park) * Math.pow(1 - t, 2.6));
        if (t < 1) requestAnimationFrame(frame);
    }

    return {
        init(canvas, photograph) {
            // The 3D view is drawn off-page, then copied onto the one visible canvas
            fg = canvas; photo = photograph; host = fg.parentElement; cv = document.createElement('canvas');
            gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
            if (!gl) return false;
            compile();
            gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            tex = gl.createTexture(); repaint();
            parts = { loco: upload(locomotive()), hop: [0, 1, 2].map(i => upload(hopper(i))), shade: upload(shadow()) };
            layout();
            // Follow every size change, including phone toolbars sliding in and out
            if (window.ResizeObserver) new ResizeObserver(layout).observe(host);
            for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, layout);
            if (document.fonts) document.fonts.load('400 100px Jost').then(() => { repaint(); layout(); }).catch(() => {});
            return true;
        },
        start(delay, instant) {
            if (!gl) return;
            begun = performance.now() + (instant ? -ARRIVE_MS : delay);
            requestAnimationFrame(frame);
        },
        still(front) { render(front === undefined ? parkAt() : front); }
    };
})();
