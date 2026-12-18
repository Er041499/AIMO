// A tube about a trefoil. Rings follow a local orthonormal frame along the curve.
(() => {
  const canvas = document.getElementById('trefoil');
  const ctx = canvas.getContext('2d');
  const tau = Math.PI * 2;
  const rings = 112, sides = 28;
  const {cos, sin, hypot} = Math;
  function curve(t) {
    const a = sin(t) + 2 * sin(2*t), b = cos(t) - 2 * cos(2*t);
    return [a*.972 + b*.235, b*.972 - a*.235, -sin(3*t)];
  }
  const unit = vector => vector.map(n => n / hypot(...vector));
  function ring(i) {
    const t = tau*i/rings, center = curve(t), prev = curve(t-.001);
    const [x,y,z] = unit(curve(t+.001).map((v,k) => v-prev[k]));
    const [u,v] = unit([-y,x,0]);
    return Array.from({length:sides}, (_,j) => {
      const theta = j*tau/sides, c = cos(theta), s = sin(theta);
      const normal = [u*c - z*v*s, v*c + z*u*s, (x*v-y*u)*s];
      const [a,b,d] = center.map((n,k) => n + .57*normal[k]);
      return [229 + a*50, 169 + b*40, d, normal[0]*.27 + normal[1]*.42 - normal[2]*.7];
    });
  }
  const mesh = Array.from({length:rings}, (_,i) => ring(i));
  const pieces = [];
  mesh.forEach((r,i) => r.forEach((p,j) => {
    const next = mesh[(i+1)%rings], k = (j+1)%sides;
    const pts = [p,next[j],next[k],r[k]];
    const depth = pts.reduce((sum,p) => sum+p[2],0)/4;
    pieces.push({pts,depth,j,shade:p[3]});
  }));
  pieces.sort((a,b) => a.depth-b.depth);
  function draw() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const compact = canvas.offsetWidth < 200;
    const scale = compact ? 1 : 2;
    canvas.width = scale*460;
    canvas.height = scale*320;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,460,320);
    const ink = dark ? '#a6c7ff' : '#093d92';
    function stroke(pts, color, width) {
      ctx.beginPath();
      pts.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.globalAlpha = .44;
    ctx.setLineDash([4,5]);
    ctx.lineWidth = .85;
    ctx.beginPath();
    ctx.ellipse(230,162,185,110,-.28,0,tau);
    ctx.stroke();
    ctx.setLineDash([]);
    stroke([[16,198],[433,129],[425,127]],ink,.9);
    stroke([[433,129],[426,134]],ink,.9);
    stroke([[61,70],[405,264],[401,256]],ink,.9);
    stroke([[405,264],[396,264]],ink,.9);
    stroke([[227,303],[227,15],[223,23]],ink,.9);
    stroke([[227,15],[231,23]],ink,.9);
    ctx.globalAlpha = .9;
    ctx.fillStyle = ink;
    ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText('x',435,121);ctx.fillText('y',411,273);ctx.fillText('z',237,23);
    for (const [x,y] of [[81,81],[390,166],[227,271],[54,192]]) {
      ctx.beginPath();ctx.arc(x,y,3.2,0,tau);ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const {pts,shade,depth,j} of pieces) {
      const value = Math.max(0, Math.min(1, .42 + shade*.74 - depth*.08));
      const fill = dark ? `hsl(220 52% ${42-value*23}%)` : `hsl(218 87% ${94-value*35}%)`;
      stroke([...pts,pts[0]],fill,1);
      ctx.fillStyle = fill;
      ctx.fill();
      stroke([pts[0],pts[3]],ink,compact?1.8:1.15);
      stroke([pts[1],pts[2]],ink,1.15);
      stroke(j%2===0 ? [pts[0],pts[1]] : [pts[2],pts[3]],ink,1);
    }
  }
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
})();
