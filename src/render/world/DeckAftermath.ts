/** Room-space details baked into the deck paint at preparation. All strokes
 * share the deck's hull and collision clip, and follow a fixed sequence. */
type Pen = CanvasRenderingContext2D;

function stream(seed:number){
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
}

function frost(c:Pen,x:number,y:number,direction:number){
  const next=stream(x+13*y);
  c.save();
  c.translate(x,y);
  c.rotate(direction);
  const frost=c.createRadialGradient(0,0,4,0,0,72);
  frost.addColorStop(0,'#a5efff');
  frost.addColorStop(1,'#a5efff00');
  c.globalAlpha=.46;
  c.fillStyle=frost;
  c.fillRect(-72,-72,144,144);
  // Ice lacing runs away from the gasket, with shorter branches at the tips.
  for(let i=0;i<13;i++){
    c.rotate(.23);
    c.save();
    const length=19+next()*48;
    c.translate(0,next()*7);
    c.globalAlpha=.12+next()*.22;
    c.beginPath();c.moveTo(0,0);c.lineTo(1,-length);
    for(let d=11;d<length-5;d+=6){
      const size=(length-d)*.27;
      c.moveTo(-size,-d-size);c.lineTo(0,-d);c.lineTo(size,-d-size);
    }
    c.strokeStyle='#cdffff';c.lineWidth=1.5;c.stroke();c.restore();
  }
  c.restore();
}

function orchard(c:Pen){
  // A drift of blossom collects in the lee of the garden and on the
  // downstream side of the open vent. Darker olive leaves lie underneath.
  const next=stream(371);
  const leaf=new Path2D('M-6 0Q-1 -5 6 0Q0 5 -6 0');
  const petal=new Path2D('M-4 0Q2 -6 4 -2L3 0L4 2Q2 5 -4 0');
  for(const [x,y,rx,ry] of [[688,394,127,83],[493,400,69,62],[529,274,111,42],[803,459,57,38],[642,639,64,43],[790,614,41,20]]){
    for(let i=0;i<65;i++){
      const a=next()*Math.PI*2,r=next()**.65,scale=.48+next()*.76;
      c.save();
      c.translate(x+Math.cos(a)*r*rx,y+Math.sin(a)*r*ry);
      c.rotate(next()*Math.PI*2);
      c.scale(scale,scale);
      c.globalAlpha=.49+next()*.37;
      c.fillStyle=['#495532','#837e44','#e58b71','#ffd6ab','#d7705c'][i%5];
      c.fill(i%5<2?leaf:petal);c.restore();
    }
  }
}

function rubber(c:Pen,freight:boolean){
  // Twin sets of tread imprints curve into the tractor's loading position.
  const curve=new Path2D(freight
    ? 'M702 474H655C528 474 616 736 414 736H178'
    : 'M110 276C433 276 264 748 704 748Q970 748 1022 578');
  for(const side of [-1,1]){
    c.save();c.translate(0,side*33);
    c.strokeStyle='#212631';
    c.lineWidth=16;c.globalAlpha=.22;c.stroke(curve);
    c.lineWidth=13;c.globalAlpha=.29;c.setLineDash([3,5]);c.stroke(curve);
    c.restore();
  }
}

function tendrils(c:Pen,x:number,y:number,angle:number){
  const next=stream(131*x+y);
  // Roots lift the caulk out of deck joints. The shadow is widest where
  // each strand meets the rupture and disappears along the hairline ends.
  function root(length:number,width:number){
    c.save();
    for(let j=0;j<7;j++){
      c.rotate((next()-.5)*.8);
      const step=length/7,tip=width*(1-j/7);
      c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(step*.65,2,step+1,0);
      c.lineWidth=tip*2.7;c.globalAlpha=.26;c.strokeStyle='#15182b';c.stroke();
      c.lineWidth=tip;c.globalAlpha=.77;c.strokeStyle='#592d44';c.stroke();
      c.lineWidth=tip*.28;c.globalAlpha=.56;c.strokeStyle='#ba8278';c.stroke();
      c.translate(step,0);
      if(width>2&&(j===2||j===4)){
        c.save();c.rotate(j===2?.79:-.83);root(length*.39,width*.41);c.restore();
      }
    }
    c.restore();
  }
  c.save();c.translate(x,y);c.rotate(angle);
  for(let i=0;i<8;i++){c.rotate(.35);root(45+next()*98,3+next()*5);}
  c.restore();
}

function catwalk(c:Pen){
  // Riveted cross-members and serrated traction plates span the east
  // return. Flank paint stops at the actual corners of the two openings.
  c.save();
  c.translate(990,240);
  c.fillStyle='#32434a';c.globalAlpha=.4;c.fillRect(-83,0,166,400);
  for(let i=0;i<5;i++){
    const y=i*80;
    c.fillStyle='#94a5aa';c.globalAlpha=.74;c.fillRect(-72,y+3,144,74);
    c.fillStyle='#3e4b54';c.globalAlpha=.46;
    for(let j=0;j<10;j++){
      for(const x of [-66,24])c.fillRect(x,y+11+j*6,42,3);
    }
    for(const x of [-65,65]){
      c.fillRect(x,y+4,4,4);c.fillRect(x,y+72,4,4);
    }
  }
  c.globalAlpha=.75;c.fillStyle='#e6ac58';
  for(let n=0;n<20;n++){
    c.fillRect(-87,n*20,7,13);
    if(n>=15)c.fillRect(80,n*20,7,13);
  }
  c.restore();
}

function baggage(c:Pen){
  // Torn tickets and splayed manifests drift away from the tipped trolley.
  const next=stream(117);
  for(const [x,y,a] of [[379,651,.4],[405,672,.76],[420,652,1.9],
      [453,606,-.2],[774,419,-.45],[757,438,.41],[734,402,-.2],
      [1198,401,.32],[1219,409,-.57],[1234,425,.22],[1146,591,-.8]]){
    c.save();c.translate(x,y);c.rotate(a);
    c.globalAlpha=.6;c.fillStyle='#313030';c.fillRect(-8,-5,20,14);
    c.fillStyle='#e2d4b8';c.fillRect(-9,-7,19,14);
    c.fillStyle='#885135';c.fillRect(-9,-7,4,14);
    for(let i=0;i<3;i++){
      c.fillStyle='#514848';c.fillRect(-3,i*3-5,6+next()*6,1.5);
    }
    c.restore();
  }
}

function scanField(c:Pen,x:number,y:number,span:number){
  c.save();c.translate(x,y);
  const wash=c.createLinearGradient(-62,0,62,0);
  wash.addColorStop(0,'#83deff00');wash.addColorStop(.5,'#83deff');
  wash.addColorStop(1,'#83deff00');
  c.globalAlpha=.34;c.fillStyle=wash;c.fillRect(-62,-span,124,span*2);
  c.fillStyle='#b7efff';
  for(const offset of [-9,9])c.fillRect(offset,-span,2,span*2);
  for(let i=-span;i<=span;i+=10)c.fillRect(-6,i,12,2);
  c.restore();
}

export function paintDeckAftermath(c:Pen,id:string){
  c.save();c.setLineDash([]);
  switch(id){
    case 'awakening-bay':
      frost(c,182,444,.02);frost(c,530,539,4.76);frost(c,690,539,3.8);
      frost(c,591,346,1.56);frost(c,1108,666,.1);break;
    case 'passenger-vault':
      frost(c,436,335,1.6);frost(c,506,552,4.6);frost(c,740,346,1.56);
      frost(c,355,838,1.65);frost(c,391,838,1.36);frost(c,864,838,1.74);break;
    case 'service-shaft-landing': catwalk(c);break;
    case 'residential-gallery': baggage(c);break;
    case 'crew-checkpoint':
      scanField(c,208,440,72);scanField(c,668,440,72);break;
    case 'diagnostic-gallery': scanField(c,856,480,124);break;
    case 'communal-atrium': orchard(c);break;
    case 'freight-hold': case 'breached-loading-bay': rubber(c,id==='freight-hold');break;
    case 'infested-workshop':
      tendrils(c,568,337,.2);tendrils(c,889,582,1.45);tendrils(c,643,807,3.4);break;
    case 'swarm-junction':
      tendrils(c,338,333,.1);tendrils(c,814,322,.54);
      tendrils(c,846,866,2.7);tendrils(c,327,869,3.44);tendrils(c,386,552,-1.7);
      tendrils(c,771,652,.4);break;
  }
  c.restore();
}
