'use strict';

// Coefficients are in ascending order. Keep the input exact until root approximation.
const Polynomial = (() => {
  const fail = message => { throw new Error(message); };
  const degree = a => a.length-1;
  const trim = a => {
    while (a.length && a.at(-1)===0n) a.pop();
    return a;
  };
  function gcd(a,b){
    while(b) [a,b]=[b,a%b];
    return a<0n?-a:a;
  }
  function primitive(a){
    const g=a.reduce(gcd,0n)*(a.at(-1)<0n?-1n:1n);
    return a.map(v=>v/g);
  }
  function fraction(a,d=1n){
    trim(a);
    if(!d) fail('Division by zero is undefined.');
    const g=a.reduce(gcd,d)*(d<0n?-1n:1n);
    if([d,...a].some(v=>v.toString().length>150))fail('Use smaller coefficients or powers.');
    return {a:a.map(v=>v/g),d:d/g};
  }
  function add(p,q,sign=1n){
    if(p.rad||q.rad){
      const [a,b,c,d,r]=parts(p,q);
      return attach(add(a,c,sign),add(b,d,sign),r);
    }
    return fraction(Array.from({length:Math.max(p.a.length,q.a.length)},(_,i)=>
      (p.a[i]||0n)*q.d+sign*(q.a[i]||0n)*p.d),p.d*q.d);
  }
  function multiply(p,q){
    if(p.rad||q.rad){
      // Combine pure constant radicals before approximating, e.g. √2 · √8 = 4.
      if(p.rad&&q.rad&&!p.a.length&&!q.a.length&&p.rad.r.a.length===1&&q.rad.r.a.length===1){
        const r=multiply(p.rad.r,q.rad.r);
        return multiply(multiply(p.rad.b,q.rad.b),radical(r,true));
      }
      const [a,b,c,d,r]=parts(p,q);
      return attach(add(multiply(a,c),multiply(multiply(b,d),r)),add(multiply(a,d),multiply(b,c)),r);
    }
    if(!p.a.length||!q.a.length)return fraction([]);
    if(degree(p.a)+degree(q.a)>12)fail('Use a polynomial of degree 12 or lower.');
    const a=Array(p.a.length+q.a.length-1).fill(0n);
    p.a.forEach((v,i)=>q.a.forEach((w,j)=>a[i+j]+=v*w));
    return fraction(a,p.d*q.d);
  }
  // Write each operand as a + b sqrt(r). If r contains x, its coefficients
  // can still involve a constant radical. Keep those exact through squaring.
  function parts(p,q){
    const r=q.rad?.r.a.length>1?q.rad.r:(p.rad||q.rad).r;
    function split(v){
      if(!v.rad||r.a.length>1&&v.rad.r.a.length===1)return [v,fraction([])];
      const {base,b,r:s}=v.rad;
      if(s===r||!add(s,r,-1n).a.length)return [base,b];
      if(r.a.length===1&&s.a.length===1){
        // Two equivalent radicals can differ by a rational factor.
        const scale=radical(fraction([s.a[0]*r.d],s.d*r.a[0]),true);
        if(!scale.rad)return [base,multiply(b,scale)];
      }
      fail('Use one distinct expression under the square root when it contains x.');
    }
    return [...split(p),...split(q),r];
  }
  function attach(a,b,r){
    return b.a.length||b.rad?{...a,rad:{base:a,b,r}}:a;
  }
  function radical(r,symbolic){
    if(r.rad)fail('Nested roots containing x are not supported.');
    if(r.a.length>1)return attach(fraction([]),fraction([1n]),r);
    const n=r.a[0]||0n;
    if(n<0n)fail('A real square root needs a nonnegative number.');
    if(!n)return fraction([]);
    // Preserve perfect squares and retain precision for irrational coefficients.
    const scale=10n**BigInt(Math.max(24,24+r.d.toString().length-n.toString().length));
    const target=n*scale*scale/r.d;
    let v=target;
    while(true){
      const next=(v+target/v)/2n;
      if(next>=v)break;
      v=next;
    }
    if(v*v===target && n*scale*scale===target*r.d)return fraction([v],scale);
    const product=n*r.d;
    const candidate=(v*r.d+scale/2n)/scale;
    if(candidate*candidate===product)return fraction([candidate],r.d);
    if(symbolic)return attach(fraction([]),fraction([1n]),r);
    return fraction([v],scale);
  }
  function parse(source,symbolic=false){
    if(source.length>240)fail('Use up to 240 characters.');
    const digits='⁰¹²³⁴⁵⁶⁷⁸⁹';
    const s=source.trim().replace(/^(?:[pf]\s*\(\s*x\s*\)|y)\s*=\s*/i,'').toLowerCase()
      .replace(/\\?sqrt\s*/g,'√').replace(/√\s*(x|\d+\.?\d*|\.\d+)/g,'√($1)')
      .replace(/[−–—]/g,'-').replace(/[×·⋅]/g,'*').replace(/÷/g,'/').replace(/\*\*/g,'^')
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,t=>'^'+[...t].map(c=>digits.indexOf(c)).join(''));
    const tokens=s.match(/\d+(?:\.\d*)?|\.\d+|[^\s]/g)||[];
    // Constraints belong to the original expression. Even powers, zero
    // coefficients and cancellation can remove the radical from its expansion.
    const domains=[];
    if(!tokens.length)fail('Enter a polynomial in x.');
    let pos=0;
    const take=t=>tokens[pos]===t && (++pos>0);
    function atom(){
      let p,radicand;
      if(take('√')){
        if(!take('('))fail('Use sqrt(x + 1) or √(x + 1).');
        radicand=sum();
        p=radical(radicand,symbolic);
        if(radicand.a.length>1)domains.push(radicand);
        if(!take(')'))fail('Close the square root with a parenthesis.');
      }else if(take('(')){
        p=sum();
        if(!take(')'))fail('Check your closing parentheses.');
      }else if(take('x'))p=fraction([0n,1n]);
      else {
        const token=tokens[pos++];
        if(!/^[\d.]+$/.test(token)||token==='.')fail('Expected a number, x or a parenthesized expression.');
        const [whole,decimal='']=token.split('.');
        p=fraction([BigInt(whole+decimal)],10n**BigInt(decimal.length));
      }
      if(take('^')){
        const brace=take('{'),paren=!brace&&take('(');
        const power=tokens[pos++];
        if(!/^\d+$/.test(power)||Number(power)>12)fail('Use a whole-number exponent from 0 to 12.');
        if((brace&&!take('}'))||(paren&&!take(')')))fail('Close the exponent.');
        const paired=radicand&&!p.rad;
        const base=paired?radicand:p;
        const single=p;
        p=fraction([1n]);
        for(let i=0;i<(paired?Math.floor(power/2):Number(power));i++) p=multiply(p,base);
        if(paired&&power%2)p=multiply(p,single);
      }
      return p;
    }
    function signed(){
      let sign=1n;
      while(tokens[pos]==='+'||tokens[pos]==='-')if(tokens[pos++]==='-')sign=-sign;
      const p=atom();
      return sign<0n?multiply(fraction([-1n]),p):p;
    }
    function product(){
      let p=signed();
      while(true){
        if(take('/')){
          const q=signed();
          if(q.rad||q.a.length>1)fail('Only division by a nonzero constant is supported.');
          p=multiply(p,fraction([q.d],q.a[0]||0n));
        }else if(take('*')||tokens[pos]==='('||tokens[pos]==='x'||tokens[pos]==='√')p=multiply(p,signed());
        else return p;
      }
    }
    function sum(){
      let p=product();
      while(tokens[pos]==='+'||tokens[pos]==='-'){
        const sign=tokens[pos++]==='+'?1n:-1n;
        p=add(p,product(),sign);
      }
      return p;
    }
    let p=sum();
    if(take('='))p=add(p,sum(),-1n);
    if(pos!==tokens.length)fail('Check the expression. Use x, numbers, parentheses and + − × / ^.');
    return {...p,domains};
  }

  function squareDifference({base,b,r}){
    return add(multiply(base,base),multiply(multiply(b,b),r),-1n);
  }
  // For one irrational constant, reuse a + b√r arithmetic before rounding.
  // This keeps √2 · √2 exact and avoids splitting a true double root into a
  // near-real conjugate pair. Other expressions use the numeric parser.
  function coefficients(source){
    if(/√|sqrt/i.test(source)){
      try{
        const p=parse(source,true);
        if(!p.rad)return p;
        const {a,d,rad:{base,b,r}}=p;
        if(r.a.length>1){
          if(!base.rad&&!b.rad)return p;
          const squared=squareDifference(p.rad);
          // Use the original numerical expression for plotting and sign tests.
          return {...parse(source),squared:squared.rad?undefined:squared.a};
        }
        if(Math.max(a.length,b.a.length)===3){
          const term=i=>attach(fraction([a[i]||0n],d),fraction([b.a[i]||0n],b.d),r);
          const [C,B,A]=[0,1,2].map(term);
          const delta=add(multiply(B,B),multiply(fraction([4n]),multiply(A,C)),-1n);
          if(!delta.rad&&!delta.a.length)return {...parse(source),double:true};
        }
      } catch { /* The exact representation can hold only one radical. */ }
    }
    return parse(source);
  }

  // The polynomial GCD with the derivative separates repeated factors exactly.
  function polyGcd(a,b){
    while(b.length){
      while(a.length>=b.length){
        const shift=a.length-b.length,lead=a.at(-1);
        a=primitive(trim(a.map((v,i)=>v*b.at(-1)-lead*(b[i-shift]||0n))));
      }
      [a,b]=[b,a];
    }
    return primitive(a);
  }
  function quotient(a,b){
    const q=Array(a.length-b.length+1).fill(0n),r=a.slice();
    for(let i=q.length-1;i>=0;i--){
      q[i]=r[i+degree(b)]/b.at(-1);
      b.forEach((v,j)=>r[i+j]-=v*q[i]);
    }
    return q;
  }
  function factors(a){
    let g=polyGcd(a,a.slice(1).map((v,i)=>v*BigInt(i+1)));
    let w=quotient(a,g);
    const parts=[];
    for(let m=1;w.length>1;m++){
      const h=polyGcd(w,g);
      const f=quotient(w,h);
      if(f.length>1)parts.push({f,m});
      w=h;g=quotient(g,h);
    }
    return parts;
  }
  const times=([x,y],[u,v])=>[x*u-y*v,x*v+y*u];
  const plus=([x,y],[u,v])=>[x+u,y+v];
  function divide([x,y],[u,v]){
    const scale=Math.max(Math.abs(u),Math.abs(v));
    u/=scale;v/=scale;
    return [(x*u+y*v)/(u*u+v*v)/scale,(y*u-x*v)/(u*u+v*v)/scale];
  }
  function approximate(a){
    const n=degree(a);
    if(a[0]===0n)return [[0,0],...approximate(a.slice(1))];
    if(n===0)return [];
    if(n===1)return [[-Number(a[0])/Number(a[1]),0]];
    if(n===2){
      const [c,b,d]=a,delta=b*b-4n*c*d;
      if(delta<0n){
        const x=-Number(b)/Number(2n*d),y=Math.sqrt(Number(-delta))/Number(2n*d);
        return [[x,-y],[x,y]];
      }
      const q=-.5*(Number(b)+(b<0n?-1:1)*Math.sqrt(Number(delta)));
      return [[q/Number(d),0],[Number(c)/q,0]];
    }
    // Factor out common classroom integer roots before numerical iteration.
    for(let k=1n;k<=100n;k++){
      if(a[0]%k!==0n)continue;
      for(const x of [k,-k]){
        if(a.reduceRight((v,c)=>v*x+c,0n)===0n){
          return [[Number(x),0],...approximate(quotient(a,[-x,1n]))];
        }
      }
    }
    const coeff=a.map(Number);
    // Seed the simultaneous Aberth iterations at coefficient-based radii.
    const hull=[],roots=[];
    const slope=(i,j)=>(Math.log(Math.abs(coeff[j]))-Math.log(Math.abs(coeff[i])))/(j-i);
    for(let i=0;i<=n;i++)if(coeff[i]){
      while(hull.length>1&&slope(hull.at(-2),hull.at(-1))<=slope(hull.at(-1),i))hull.pop();
      hull.push(i);
    }
    for(let i=1;i<hull.length;i++){
      const count=hull[i]-hull[i-1],r=Math.exp(-slope(hull[i-1],hull[i]));
      for(let j=0;j<count;j++){
        const t=2*Math.PI*(j+.29)/count;
        roots.push([r*Math.cos(t),r*Math.sin(t)]);
      }
    }
    for(let k=0;k<160;k++){
      let done=true;
      for(let i=0;i<n;i++){
        const z=roots[i];
        let p=[coeff[n],0],d=[0,0],repel=[0,0];
        for(let j=n-1;j>=0;j--){
          d=plus(times(d,z),p);
          p=plus(times(p,z),[coeff[j],0]);
        }
        if(p[0]===0&&p[1]===0)continue;
        for(let j=0;j<n;j++)if(i!==j)repel=plus(repel,divide([1,0],[z[0]-roots[j][0],z[1]-roots[j][1]]));
        const [u,v]=times(p,repel);
        const step=divide(p,[d[0]-u,d[1]-v]);
        roots[i]=[z[0]-step[0],z[1]-step[1]];
        if(!(Math.hypot(...step)<=1e-12*Math.hypot(...z)))done=false;
      }
      if(done)return roots.map(([x,y])=>[Math.abs(x)<1e-14*Math.abs(y)?0:x,Math.abs(y)<1e-14*Math.abs(x)?0:y]);
    }
    fail('These roots are too close or too large to resolve reliably. Try smaller coefficients.');
  }
  // Treat evaluation error relative to the size of all terms as zero at
  // numerical roots, including endpoints of a square root's real domain.
  function sign(p,x){
    let v=0,bound=0;
    for(let j=p.a.length-1;j>=0;j--){
      v=v*x+Number(p.a[j]);
      bound=bound*Math.abs(x)+Math.abs(Number(p.a[j]));
    }
    return Math.abs(v)<=1e-12*bound?0:Math.sign(v);
  }
  function at(p,x){
    return p.a.reduceRight((y,c)=>y*x+Number(c)/Number(p.d),0);
  }
  function solve(source){
    const {a,d,rad,domains,double,squared}=coefficients(source);
    const coeff=a.map(v=>Number(v)/Number(d));
    const allowed=x=>domains.every(p=>sign(p,x)>=0);
    let equation=a, evaluate;
    if(rad){
      equation=squared||squareDifference(rad).a;
      if(!equation.length)fail('Squaring gives an identity. Check the domain and signs separately.');
    }
    if(domains.length){
      evaluate=x=>{
        if(!allowed(x))return NaN;
        const left=at({a,d},x);
        return rad ? left + at(rad.b,x)*Math.sqrt(Math.max(0,at(rad.r,x))) : left;
      };
    }
    const roots=[];
    if(double&&coeff.length===3)roots.push({x:-coeff[1]/(2*coeff[2]),y:0,m:2});
    else if(equation.length>1)for(const {f,m} of factors(primitive(equation))){
      for(const [x,y] of approximate(f)){
        if(domains.length&&(y||!allowed(x)))continue;
        // Reject extra candidates introduced by squaring.
        if(rad&&sign({a},x)*sign(rad.b,x)>0)continue;
        roots.push({x,y,m:rad?1:m});
      }
    }
    roots.sort((a,b)=>a.x-b.x||a.y-b.y);
    return {coeff,roots,evaluate,identity:!equation.length};
  }
  return {solve};
})();
